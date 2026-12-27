"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// Question bank: search/filter, add questions by hand, generate with AI,
// and review (edit / approve / reject) AI drafts.
import { useEffect, useState } from "react";
import {
  api, Button, Card, Empty, ErrorBox, Field, Input, Loader, Modal, Notice, PageHeader, Select, StatusBadge, Textarea, useDebounced, useFetch,
} from "@/components/ui";

type Question = {
  id: number; courseId: number; courseCode: string; topicId: number; topic: string; text: string; options: string[];
  correctIndex: number; explanation: string; difficulty: string; source: string; status: string; inUse: boolean;
};

export default function QuestionsPage() {
  const courses = useFetch<{ courses: any[] }>("/api/instructor/courses");
  const [f, setF] = useState({ courseId: "", topicId: "", difficulty: "", status: "", source: "", q: "" });
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v, ...(k === "courseId" ? { topicId: "" } : {}) }));
  const search = useDebounced(f.q);

  // allow links such as /instructor/questions?status=draft
  useEffect(() => {
    const status = new URLSearchParams(window.location.search).get("status");
    if (status) setF((p) => ({ ...p, status }));
  }, []);

  const courseDetail = useFetch<any>(f.courseId ? `/api/instructor/courses/${f.courseId}` : null);
  const params = new URLSearchParams({ ...f, q: search }).toString();
  const state = useFetch<{ questions: Question[] }>(`/api/instructor/questions?${params}`);

  const [generating, setGenerating] = useState(false);
  const [editing, setEditing] = useState<Partial<Question> | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function act(fn: () => Promise<unknown>) {
    setError("");
    try {
      await fn();
      state.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const setStatus = (q: Question, status: string) => act(() => api(`/api/instructor/questions/${q.id}`, { method: "PATCH", json: { status } }));

  const drafts = state.data?.questions.filter((q) => q.status === "draft").length ?? 0;

  return (
    <>
      <PageHeader
        title="Question bank & AI"
        sub="AI-generated questions are saved as drafts. Only questions you approve can be used in assessments."
        action={
          <>
            <Button onClick={() => setGenerating(true)}>Generate with AI</Button>
            <Button variant="secondary" onClick={() => setEditing({ courseId: Number(f.courseId) || undefined })}>Add question</Button>
          </>
        }
      />

      <div className="mb-4 space-y-3">
        <Input placeholder="Search question text" value={f.q} onChange={(e) => set("q", e.target.value)} aria-label="Search questions" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <Select value={f.courseId} onChange={(e) => set("courseId", e.target.value)} aria-label="Course">
            <option value="">All courses</option>
            {courses.data?.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
          </Select>
          <Select value={f.topicId} onChange={(e) => set("topicId", e.target.value)} disabled={!f.courseId} aria-label="Topic">
            <option value="">{f.courseId ? "All topics" : "All topics (pick a course)"}</option>
            {courseDetail.data?.topics.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
          <Select value={f.difficulty} onChange={(e) => set("difficulty", e.target.value)} aria-label="Difficulty">
            <option value="">Any difficulty</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </Select>
          <Select value={f.status} onChange={(e) => set("status", e.target.value)} aria-label="Status">
            <option value="">Any status</option>
            <option value="draft">Draft (needs review)</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </Select>
          <Select value={f.source} onChange={(e) => set("source", e.target.value)} aria-label="Source">
            <option value="">Any source</option>
            <option value="ai">AI generated</option>
            <option value="manual">Manual</option>
          </Select>
        </div>
      </div>

      <div className="mb-3 space-y-2">
        {notice && <Notice color="green">{notice}</Notice>}
        <ErrorBox message={error} />
        {drafts > 0 && !notice && <Notice color="amber">{drafts} draft question{drafts > 1 ? "s" : ""} in this list need your review before they can be used.</Notice>}
      </div>

      <Loader state={state}>
        {(d) =>
          d.questions.length === 0 ? (
            <Card><Empty title="No questions match these filters" hint="Generate questions with AI or add one by hand." /></Card>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">{d.questions.length} question{d.questions.length > 1 ? "s" : ""}</p>
              {d.questions.map((q) => (
                <Card key={q.id} className={q.status === "draft" ? "border-amber-300" : ""}>
                  <div className="p-4 sm:p-5">
                    <div className="mb-2 flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={q.status} />
                      <StatusBadge status={q.source} />
                      <StatusBadge status={q.difficulty} />
                      <span className="text-xs text-slate-500">{q.courseCode} · {q.topic}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-900">{q.text}</p>
                    <ol className="mt-3 grid gap-1.5 sm:grid-cols-2">
                      {q.options.map((o, i) => (
                        <li
                          key={i}
                          className={
                            "flex items-start gap-2 rounded-lg border px-3 py-1.5 text-sm " +
                            (i === q.correctIndex ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-slate-200 text-slate-700")
                          }
                        >
                          <span className="font-semibold">{"ABCD"[i]}.</span>
                          <span className="min-w-0 break-words">{o}</span>
                          {i === q.correctIndex && <span className="ml-auto shrink-0 text-xs font-medium">Correct</span>}
                        </li>
                      ))}
                    </ol>
                    {q.explanation && <p className="mt-2 text-xs text-slate-500"><span className="font-medium text-slate-600">Explanation:</span> {q.explanation}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {q.inUse ? (
                        <span className="text-xs text-slate-500">Used in a published assessment, so it is locked.</span>
                      ) : (
                        <>
                          {q.status !== "approved" && <Button size="sm" variant="success" onClick={() => setStatus(q, "approved")}>Approve</Button>}
                          {q.status === "draft" && <Button size="sm" variant="danger" onClick={() => setStatus(q, "rejected")}>Reject</Button>}
                          <Button size="sm" variant="secondary" onClick={() => setEditing(q)}>Edit</Button>
                          <Button size="sm" variant="ghost" onClick={() => confirm("Delete this question?") && act(() => api(`/api/instructor/questions/${q.id}`, { method: "DELETE" }))}>Delete</Button>
                        </>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )
        }
      </Loader>

      {generating && (
        <GenerateModal
          courses={courses.data?.courses ?? []}
          defaultCourseId={f.courseId}
          onClose={() => setGenerating(false)}
          onDone={(n, courseId) => {
            setGenerating(false);
            setNotice(`${n} question${n > 1 ? "s" : ""} generated by AI and saved as drafts. Review, edit and approve them below.`);
            setF({ courseId, topicId: "", difficulty: "", status: "draft", source: "", q: "" });
            state.reload();
          }}
        />
      )}
      {editing && (
        <QuestionForm
          question={editing}
          courses={courses.data?.courses ?? []}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            state.reload();
          }}
        />
      )}
    </>
  );
}

function GenerateModal({ courses, defaultCourseId, onClose, onDone }: { courses: any[]; defaultCourseId: string; onClose: () => void; onDone: (n: number, courseId: string) => void }) {
  const [courseId, setCourseId] = useState(defaultCourseId || (courses[0] ? String(courses[0].id) : ""));
  const detail = useFetch<any>(courseId ? `/api/instructor/courses/${courseId}` : null);
  const [topicId, setTopicId] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState("5");
  const [materialId, setMaterialId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // materials the AI can read: notes, PDFs, text files, images
  const usable = (detail.data?.materials ?? []).filter((m: any) => m.kind === "text" || (m.kind === "file" && /\.(pdf|txt|md|png|jpe?g)$/i.test(m.fileName ?? "")));

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api("/api/instructor/questions/generate", { json: { courseId, topicId, difficulty, count: Number(count), materialId: materialId || undefined } });
      onDone(r.created, courseId);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal title="Generate questions with AI" onClose={onClose}>
      <form onSubmit={generate} className="space-y-4">
        <Field label="Course">
          <Select required value={courseId} onChange={(e) => { setCourseId(e.target.value); setTopicId(""); setMaterialId(""); }}>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}
          </Select>
        </Field>
        <Field label="Topic">
          <Select required value={topicId} onChange={(e) => setTopicId(e.target.value)}>
            <option value="">Choose a topic</option>
            {detail.data?.topics.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Difficulty">
            <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </Select>
          </Field>
          <Field label="Number of questions">
            <Select value={count} onChange={(e) => setCount(e.target.value)}>
              {[3, 5, 8, 10].map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Based on" hint="Choose a learning material to make the AI write questions from its content.">
          <Select value={materialId} onChange={(e) => setMaterialId(e.target.value)}>
            <option value="">Topic and difficulty only</option>
            {usable.map((m: any) => <option key={m.id} value={m.id}>Material: {m.title}</option>)}
          </Select>
        </Field>
        <ErrorBox message={error} />
        {busy && <Notice>The AI is writing questions. This usually takes 5 to 20 seconds.</Notice>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy || !topicId}>{busy ? "Generating..." : "Generate drafts"}</Button>
        </div>
      </form>
    </Modal>
  );
}

function QuestionForm({ question, courses, onClose, onSaved }: { question: Partial<Question>; courses: any[]; onClose: () => void; onSaved: () => void }) {
  const isNew = !question.id;
  const [courseId, setCourseId] = useState(String(question.courseId ?? courses[0]?.id ?? ""));
  const detail = useFetch<any>(courseId ? `/api/instructor/courses/${courseId}` : null);
  const [topicId, setTopicId] = useState(String(question.topicId ?? ""));
  const [text, setText] = useState(question.text ?? "");
  const [options, setOptions] = useState<string[]>(question.options ?? ["", "", "", ""]);
  const [correctIndex, setCorrectIndex] = useState(question.correctIndex ?? 0);
  const [difficulty, setDifficulty] = useState(question.difficulty ?? "medium");
  const [explanation, setExplanation] = useState(question.explanation ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(approve: boolean) {
    setBusy(true);
    setError("");
    const payload = { courseId, topicId, text, options, correctIndex, difficulty, explanation };
    try {
      if (isNew) await api("/api/instructor/questions", { json: payload });
      else await api(`/api/instructor/questions/${question.id}`, { method: "PATCH", json: { ...payload, ...(approve ? { status: "approved" } : {}) } });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal title={isNew ? "Add question" : "Edit question"} onClose={onClose} wide>
      <form onSubmit={(e) => { e.preventDefault(); save(false); }} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Course">
            <Select required disabled={!isNew} value={courseId} onChange={(e) => { setCourseId(e.target.value); setTopicId(""); }}>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
            </Select>
          </Field>
          <Field label="Topic">
            <Select required value={topicId} onChange={(e) => setTopicId(e.target.value)}>
              <option value="">Choose a topic</option>
              {detail.data?.topics.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </Field>
          <Field label="Difficulty">
            <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </Select>
          </Field>
        </div>
        <Field label="Question"><Textarea required rows={3} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-slate-700">Options (select the correct one)</legend>
          <div className="space-y-2">
            {options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <input type="radio" name="correct" className="h-4 w-4 accent-emerald-600" checked={correctIndex === i} onChange={() => setCorrectIndex(i)} aria-label={`Option ${"ABCD"[i]} is correct`} />
                <span className="w-4 text-sm font-semibold text-slate-600">{"ABCD"[i]}</span>
                <Input required value={o} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`Option ${"ABCD"[i]}`} />
              </div>
            ))}
          </div>
        </fieldset>
        <Field label="Explanation (shown to students after results are released)">
          <Textarea rows={2} value={explanation} onChange={(e) => setExplanation(e.target.value)} />
        </Field>
        <ErrorBox message={error} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant={!isNew && question.status !== "approved" ? "secondary" : "primary"} disabled={busy}>{isNew ? "Add question" : "Save"}</Button>
          {!isNew && question.status !== "approved" && (
            <Button type="button" variant="success" disabled={busy} onClick={() => save(true)}>Save and approve</Button>
          )}
        </div>
      </form>
    </Modal>
  );
}
