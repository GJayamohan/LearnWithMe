"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  api, Badge, Button, Card, Empty, ErrorBox, Field, formatDate, Input, Loader, Modal, PageHeader, Percent, Select, StatusBadge, Table, Td, Textarea, useDebounced, useFetch,
} from "@/components/ui";

export default function AssessmentsPage() {
  const router = useRouter();
  const courses = useFetch<{ courses: any[] }>("/api/instructor/courses");
  const [q, setQ] = useState("");
  const [courseId, setCourseId] = useState("");
  const [status, setStatus] = useState("");
  const search = useDebounced(q);
  const state = useFetch<{ assessments: any[] }>(`/api/instructor/assessments?q=${encodeURIComponent(search)}&courseId=${courseId}&status=${status}`);
  const [creating, setCreating] = useState(false);

  return (
    <>
      <PageHeader title="Assessments" sub="Create MCQ tests, set the duration and passing marks, publish them and release results." action={<Button onClick={() => setCreating(true)}>Create assessment</Button>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_180px_180px]">
        <Input placeholder="Search by title" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search assessments" />
        <Select value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="Course">
          <option value="">All courses</option>
          {courses.data?.courses.map((c) => <option key={c.id} value={c.id}>{c.code}</option>)}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">Any status</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="closed">Closed</option>
        </Select>
      </div>
      <Card>
        <Loader state={state}>
          {(d) =>
            d.assessments.length === 0 ? (
              <Empty title="No assessments found" hint="Create one, add approved questions and publish it." />
            ) : (
              <Table head={["Assessment", "Course", "Questions", "Duration", "Pass mark", "Status", "Results", "Proctored", "Flags", "Submissions", "Average", "Pass rate", "Created"]}>
                {d.assessments.map((a) => (
                  <tr key={a.id}>
                    <Td><Link href={`/instructor/assessments/${a.id}`} className="font-medium text-indigo-700 hover:underline">{a.title}</Link></Td>
                    <Td>{a.courseCode}</Td>
                    <Td className="tabular-nums">{a.questions}</Td>
                    <Td className="tabular-nums">{a.durationMinutes} min</Td>
                    <Td className="tabular-nums">{a.passPercent}%</Td>
                    <Td><StatusBadge status={a.status} /></Td>
                    <Td>{a.resultsReleased ? <Badge color="green">Released</Badge> : <Badge>Hidden</Badge>}</Td>
                    <Td>{a.proctored ? <Badge color="violet">On</Badge> : <Badge>Off</Badge>}</Td>
                    <Td>{a.flags > 0 ? <Badge color="red">{a.flags}</Badge> : <span className="text-slate-400">0</span>}</Td>
                    <Td className="whitespace-nowrap tabular-nums">{a.submissions} of {a.enrolled}</Td>
                    <Td><Percent value={a.avgPercent} /></Td>
                    <Td><Percent value={a.passRate} /></Td>
                    <Td className="whitespace-nowrap">{formatDate(a.createdAt)}</Td>
                  </tr>
                ))}
              </Table>
            )
          }
        </Loader>
      </Card>
      {creating && <CreateModal courses={courses.data?.courses ?? []} onClose={() => setCreating(false)} onCreated={(id) => router.push(`/instructor/assessments/${id}`)} />}
    </>
  );
}

function CreateModal({ courses, onClose, onCreated }: { courses: any[]; onClose: () => void; onCreated: (id: number) => void }) {
  const [form, setForm] = useState({ courseId: String(courses[0]?.id ?? ""), title: "", description: "", durationMinutes: "15", passPercent: "50" });
  const [proctored, setProctored] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api("/api/instructor/assessments", { json: { ...form, durationMinutes: Number(form.durationMinutes), passPercent: Number(form.passPercent), proctored } });
      onCreated(r.id);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <Modal title="Create assessment" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Course">
          <Select required value={form.courseId} onChange={(e) => set("courseId", e.target.value)}>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}
          </Select>
        </Field>
        <Field label="Title"><Input required value={form.title} onChange={(e) => set("title", e.target.value)} /></Field>
        <Field label="Description"><Textarea rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Duration (minutes)"><Input required type="number" min={1} max={300} value={form.durationMinutes} onChange={(e) => set("durationMinutes", e.target.value)} /></Field>
          <Field label="Passing marks (%)"><Input required type="number" min={1} max={100} value={form.passPercent} onChange={(e) => set("passPercent", e.target.value)} /></Field>
        </div>
        <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-3">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-indigo-600" checked={proctored} onChange={(e) => setProctored(e.target.checked)} />
          <span>
            <span className="block text-sm font-medium text-slate-900">Proctored assessment</span>
            <span className="block text-xs text-slate-500">Students must keep their camera, microphone and screen share on. Suspicious actions are flagged.</span>
          </span>
        </label>
        <ErrorBox message={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? "Creating..." : "Create and add questions"}</Button>
        </div>
      </form>
    </Modal>
  );
}
