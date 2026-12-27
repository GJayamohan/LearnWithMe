/* eslint-disable @typescript-eslint/no-explicit-any */
import { HttpError } from "./api";

/** Validate the editable fields of a question coming from a form. */
export function parseQuestion(b: any) {
  const text = typeof b.text === "string" ? b.text.trim() : "";
  if (!text) throw new HttpError(400, "Question text is required.");
  const options: string[] = Array.isArray(b.options) ? b.options.map((o: unknown) => String(o ?? "").trim()) : [];
  if (options.length !== 4 || options.some((o) => !o)) throw new HttpError(400, "Enter all four options.");
  if (new Set(options.map((o) => o.toLowerCase())).size !== 4) throw new HttpError(400, "The four options must be different.");
  const correctIndex = Number(b.correctIndex);
  if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
    throw new HttpError(400, "Choose the correct option.");
  }
  if (!["easy", "medium", "hard"].includes(b.difficulty)) throw new HttpError(400, "Choose a difficulty.");
  return {
    text,
    options,
    correctIndex,
    difficulty: b.difficulty as string,
    explanation: typeof b.explanation === "string" ? b.explanation.trim() : "",
  };
}

/** Validate assessment duration and passing marks. */
export function parseSettings(b: { durationMinutes?: unknown; passPercent?: unknown }) {
  const durationMinutes = Number(b.durationMinutes);
  const passPercent = Number(b.passPercent);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 300) {
    throw new HttpError(400, "Duration must be between 1 and 300 minutes.");
  }
  if (!Number.isInteger(passPercent) || passPercent < 1 || passPercent > 100) {
    throw new HttpError(400, "Passing marks must be between 1 and 100 percent.");
  }
  return { durationMinutes, passPercent };
}
