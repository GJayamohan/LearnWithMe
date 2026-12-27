/* eslint-disable @typescript-eslint/no-explicit-any */
// Google Gemini integration. The API key stays on the server; the browser
// never sees it. Several models are tried in order so a busy model or an
// exhausted quota on one model does not break the feature.
import { HttpError } from "./api";

const MODELS = (
  process.env.GEMINI_MODELS ??
  "gemini-3.1-flash-lite,gemini-flash-lite-latest,gemini-flash-latest,gemini-3.5-flash-lite"
)
  .split(",")
  .map((m) => m.trim())
  .filter(Boolean);

export type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

type Content = { role: "user" | "model"; parts: Part[] };

/**
 * Call Gemini and return the reply text. Models are tried in order: each gets
 * up to 14 seconds and the whole call gives up after 50 seconds, so it always
 * finishes inside the serverless time limit. `accept` can reject a reply
 * (for example malformed JSON) so the next model is tried.
 */
async function callGemini<T>(
  contents: Content[],
  system: string,
  generationConfig: object,
  accept: (text: string) => T,
): Promise<T> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new HttpError(503, "AI is not configured on this server.");

  const giveUpAt = Date.now() + 50_000;
  for (const model of MODELS) {
    const budget = Math.min(14_000, giveUpAt - Date.now());
    if (budget < 3_000) break;
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents,
            generationConfig,
          }),
          signal: AbortSignal.timeout(budget),
        },
      );
      if (!res.ok) {
        // 429 = quota used up, 503 = model busy, 404 = model retired: try the next model
        console.warn(`Gemini ${model} failed with ${res.status}`);
        continue;
      }
      const data: any = await res.json();
      const text = (data.candidates?.[0]?.content?.parts ?? [])
        .filter((p: any) => !p.thought && typeof p.text === "string")
        .map((p: any) => p.text)
        .join("");
      return accept(text);
    } catch (e) {
      // timeout or unusable reply: try the next model
      console.warn(`Gemini ${model} error: ${(e as Error).name}`);
    }
  }
  throw new HttpError(503, "The AI service is busy right now. Please try again in a minute.");
}

/** Ask Gemini for JSON that follows `schema`. */
export function generateJson<T>(parts: Part[], schema: object, system: string): Promise<T> {
  return callGemini(
    [{ role: "user", parts }],
    system,
    { responseMimeType: "application/json", responseSchema: schema, temperature: 0.7 },
    (text) => JSON.parse(text) as T,
  );
}

/** Chat: send the conversation so far and get the assistant's next message. */
export function generateChatReply(
  history: { role: "user" | "assistant"; text: string }[],
  system: string,
): Promise<string> {
  return callGemini(
    history.map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.text }] })),
    system,
    { temperature: 0.6, maxOutputTokens: 700 },
    (text) => {
      if (!text.trim()) throw new Error("empty reply");
      return text.trim();
    },
  );
}

export type GeneratedQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

const QUESTION_SCHEMA = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: {
      question: { type: "STRING" },
      options: { type: "ARRAY", items: { type: "STRING" } },
      correctIndex: { type: "INTEGER" },
      explanation: { type: "STRING" },
    },
    required: ["question", "options", "correctIndex", "explanation"],
  },
};

/** Generate MCQs for a topic, optionally grounded in a learning material. */
export async function generateQuestions(input: {
  course: string;
  topic: string;
  difficulty: string;
  count: number;
  existing: string[]; // question texts already in the bank, to avoid repeats
  material?: { title: string; text?: string; file?: { mime: string; base64: string } };
}): Promise<GeneratedQuestion[]> {
  const parts: Part[] = [];
  let prompt =
    `Course: ${input.course}\nTopic: ${input.topic}\nDifficulty: ${input.difficulty}\n` +
    `Write ${input.count} multiple-choice questions.`;
  if (input.material) {
    prompt += `\nBase every question strictly on the learning material titled "${input.material.title}" provided below.`;
    if (input.material.file) {
      parts.push({ inlineData: { mimeType: input.material.file.mime, data: input.material.file.base64 } });
    } else if (input.material.text) {
      prompt += `\n\n--- LEARNING MATERIAL ---\n${input.material.text.slice(0, 30_000)}\n--- END ---`;
    }
  }
  if (input.existing.length) {
    prompt += `\n\nDo not repeat these existing questions:\n- ${input.existing.slice(0, 30).join("\n- ")}`;
  }
  parts.push({ text: prompt });

  const raw = await generateJson<GeneratedQuestion[]>(
    parts,
    QUESTION_SCHEMA,
    "You are an experienced university instructor writing exam questions. " +
      "Each question must have exactly 4 distinct options, exactly one correct answer, " +
      "correctIndex as the 0-based index of the correct option, and a one or two sentence explanation. " +
      "Easy = recall, medium = application, hard = analysis. Vary which option is correct. " +
      "Do not use 'all of the above' or 'none of the above'.",
  );

  // Never trust model output blindly: keep only well-formed questions.
  return (Array.isArray(raw) ? raw : [])
    .filter(
      (q) =>
        q &&
        typeof q.question === "string" &&
        q.question.trim() &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        q.options.every((o) => typeof o === "string" && o.trim()) &&
        new Set(q.options.map((o) => o.trim().toLowerCase())).size === 4 &&
        Number.isInteger(q.correctIndex) &&
        q.correctIndex >= 0 &&
        q.correctIndex <= 3,
    )
    .slice(0, input.count)
    .map((q) => ({
      question: q.question.trim(),
      options: q.options.map((o) => o.trim()),
      correctIndex: q.correctIndex,
      explanation: String(q.explanation ?? "").trim(),
    }));
}

/** Short personalised study tips for weak topics. Returns topicId -> tip. */
export async function generateStudyTips(
  topics: { topicId: number; course: string; topic: string; percent: number; missed: string[] }[],
): Promise<Record<number, string>> {
  const prompt =
    "A student scored below 50% in the topics below. For each topic write a friendly, specific " +
    "study tip of 2-3 sentences: what to revise first and one practical way to practise. " +
    "Do not reveal answers to the missed questions.\n\n" +
    topics
      .map(
        (t) =>
          `topicId ${t.topicId}: "${t.topic}" in course "${t.course}" - scored ${t.percent}%.` +
          (t.missed.length ? ` Questions missed: ${t.missed.slice(0, 5).join(" | ")}` : ""),
      )
      .join("\n");

  const raw = await generateJson<{ topicId: number; tip: string }[]>(
    [{ text: prompt }],
    {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { topicId: { type: "INTEGER" }, tip: { type: "STRING" } },
        required: ["topicId", "tip"],
      },
    },
    "You are a supportive academic mentor. Be concrete and encouraging.",
  );
  const out: Record<number, string> = {};
  for (const r of Array.isArray(raw) ? raw : []) {
    if (r && typeof r.tip === "string" && r.tip.trim()) out[r.topicId] = r.tip.trim();
  }
  return out;
}
