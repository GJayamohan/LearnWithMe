"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { Badge, Card, ProgressBar } from "./ui";

/** Cards for weak topics (< 50%) with materials to revise and an AI study tip. */
export default function Recommendations({ items, tipState }: { items: any[]; tipState?: "loading" | "failed" | "" }) {
  return (
    <div className="space-y-4">
      {items.map((r) => (
        <Card key={r.topicId} className="p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-indigo-700">{r.courseCode} · {r.courseTitle}</p>
              <h3 className="text-base font-semibold text-slate-900">{r.topic}</h3>
            </div>
            <Badge color="red">{r.percent}% · below 50%</Badge>
          </div>
          <div className="mt-3"><ProgressBar value={r.percent} /></div>
          <p className="mt-3 text-sm text-slate-700">{r.message}</p>

          <div className="mt-4 rounded-lg border border-violet-200 bg-violet-50 p-3">
            <p className="text-xs font-semibold text-violet-800">AI study tip</p>
            <p className="mt-1 text-sm text-slate-800">
              {r.aiTip ?? (tipState === "loading" ? "Writing a personalised tip for you..." : tipState === "failed" ? "The AI tip is not available right now. The materials below are still the best place to start." : "")}
            </p>
          </div>

          <p className="mt-4 text-xs font-semibold text-slate-600">Recommended learning materials</p>
          {r.materials.length === 0 ? (
            <p className="mt-1 text-sm text-slate-500">No materials have been uploaded for this topic yet. Ask your instructor.</p>
          ) : (
            <ul className="mt-1.5 space-y-1.5">
              {r.materials.map((m: any) => (
                <li key={m.id}>
                  {m.kind === "link" ? (
                    <a href={m.url} target="_blank" rel="noreferrer" className="text-sm font-medium text-indigo-700 hover:underline">{m.title} (external link)</a>
                  ) : m.kind === "file" ? (
                    <a href={`/api/materials/${m.id}/file`} target="_blank" rel="noreferrer" className="text-sm font-medium text-indigo-700 hover:underline">{m.title} (file)</a>
                  ) : (
                    <Link href={`/student/courses/${r.courseId}?material=${m.id}`} className="text-sm font-medium text-indigo-700 hover:underline">{m.title} (notes)</Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      ))}
    </div>
  );
}
