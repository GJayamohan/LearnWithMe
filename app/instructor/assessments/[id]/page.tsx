"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { IntegrityModal } from "@/components/Integrity";
import {
  api, Badge, Button, Card, CardHeader, Empty, ErrorBox, Field, formatDate, Input, Loader, Notice, PageHeader, Percent, ProgressBar, Select, Stat, StatusBadge, Table, Tabs, Td, Textarea, useFetch,
} from "@/components/ui";

export default function AssessmentDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const state = useFetch<any>(`/api/instructor/assessments/${id}`);
  const [tab, setTab] = useState("setup");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function patch(json: object, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/instructor/assessments/${id}`, { method: "PATCH", json });
      state.reload();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }
  async function remove() {
    if (!confirm("Delete this assessment and all of its results?")) return;
    await api(`/api/instructor/assessments/${id}`, { method: "DELETE" });
    router.push("/instructor/assessments");
  }

  return (
    <Loader state={state}>
      {(d) => {
        const a = d.assessment;
        return (
          <>
            <PageHeader
              title={a.title}
              sub={
                <span className="flex flex-wrap items-center gap-2">
                  <Link href="/instructor/assessments" className="text-indigo-700 hover:underline">Assessments</Link> / {d.course.code}
                  <StatusBadge status={a.status} />
                  {a.resultsReleased ? <Badge color="green">Results released</Badge> : <Badge>Results hidden</Badge>}
                  {a.proctored ? <Badge color="violet">Proctored</Badge> : <Badge>Not proctored</Badge>}
                </span>
              }
              action={
                <>
                  {a.status === "draft" && <Button disabled={busy} variant="success" onClick={() => patch({ status: "published" }, "Publish this assessment? Students will be able to take it, and its questions and timing will be locked.")}>Publish</Button>}
                  {a.status === "published" && <Button disabled={busy} variant="secondary" onClick={() => patch({ status: "closed" }, "Close this assessment? Students will no longer be able to start it.")}>Close</Button>}
                  {a.status === "closed" && <Button disabled={busy} variant="secondary" onClick={() => patch({ status: "published" })}>Reopen</Button>}
                  {a.status === "published" && a.attempts === 0 && <Button disabled={busy} variant="secondary" onClick={() => patch({ status: "draft" })}>Back to draft</Button>}
                  {a.status !== "draft" && (
                    a.resultsReleased
                      ? <Button disabled={busy} variant="secondary" onClick={() => patch({ resultsReleased: false })}>Hide results</Button>
                      : <Button disabled={busy} onClick={() => patch({ resultsReleased: true }, "Release results? Students will see their scores and the correct answers.")}>Release results</Button>
                  )}
                  <Button disabled={busy} variant="secondary" onClick={() => patch({ proctored: !a.proctored })}>{a.proctored ? "Turn proctoring off" : "Turn proctoring on"}</Button>
                  <Button variant="danger" onClick={remove}>Delete</Button>
                </>
              }
            />
            <div className="mb-3"><ErrorBox message={error} /></div>
            <Tabs value={tab} onChange={setTab} tabs={[{ id: "setup", label: "Setup & questions" }, { id: "results", label: "Results" }]} />
            {tab === "setup" ? <Setup data={d} onSaved={state.reload} /> : <Results id={id} released={a.resultsReleased} />}
          </>
        );
      }}
    </Loader>
  );
}

function Setup({ data, onSaved }: { data: any; onSaved: () => void }) {
  const a = data.assessment;
  const locked = a.status !== "draft";
  const [form, setForm] = useState({ title: a.title, description: a.description, durationMinutes: String(a.durationMinutes), passPercent: String(a.passPercent) });
  const [selected, setSelected] = useState<number[]>(data.questions.map((q: any) => q.id));
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  // only APPROVED questions of this course are offered
  const bank = useFetch<{ questions: any[] }>(locked ? null : `/api/instructor/questions?courseId=${a.courseId}&status=approved`);
  const set = (k: string, v: string) => { setSaved(false); setForm((f) => ({ ...f, [k]: v })); };

  useEffect(() => setSelected(data.questions.map((q: any) => q.id)), [data.questions]);

  const toggle = (qid: number) => { setSaved(false); setSelected((s) => (s.includes(qid) ? s.filter((x) => x !== qid) : [...s, qid])); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(`/api/instructor/assessments/${a.id}`, {
        method: "PATCH",
        json: { ...form, durationMinutes: Number(form.durationMinutes), passPercent: Number(form.passPercent), questionIds: selected },
      });
      setSaved(true);
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  const topics: string[] = [...new Set((bank.data?.questions ?? []).map((q) => q.topic))];
  const visible = (bank.data?.questions ?? []).filter((q) => (!topic || q.topic === topic) && (!difficulty || q.difficulty === difficulty));

  return (
    <form onSubmit={save} className="space-y-5">
      {locked && <Notice>This assessment is {a.status}. Questions, duration and passing marks are locked so every student gets the same test. You can still edit the title and description.</Notice>}
      <Card>
        <CardHeader title="Settings" />
        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <Field label="Title"><Input required value={form.title} onChange={(e) => set("title", e.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Duration (minutes)"><Input required type="number" min={1} max={300} disabled={locked} value={form.durationMinutes} onChange={(e) => set("durationMinutes", e.target.value)} /></Field>
            <Field label="Passing marks (%)"><Input required type="number" min={1} max={100} disabled={locked} value={form.passPercent} onChange={(e) => set("passPercent", e.target.value)} /></Field>
          </div>
          <div className="sm:col-span-2"><Field label="Description"><Textarea rows={2} value={form.description} onChange={(e) => set("description", e.target.value)} /></Field></div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title={locked ? `Questions (${data.questions.length})` : `Choose questions (${selected.length} selected)`}
          sub={locked ? undefined : "Only approved questions appear here. AI drafts must be approved in the question bank first."}
          action={!locked ? (
            <div className="flex gap-2">
              <Select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Filter by topic" className="!w-auto !py-1.5 text-xs">
                <option value="">All topics</option>
                {topics.map((t) => <option key={t}>{t}</option>)}
              </Select>
              <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Filter by difficulty" className="!w-auto !py-1.5 text-xs">
                <option value="">Any difficulty</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </Select>
            </div>
          ) : undefined}
        />
        {locked ? (
          <ol className="divide-y divide-slate-100">
            {data.questions.map((q: any, i: number) => (
              <li key={q.id} className="px-4 py-3 sm:px-5">
                <p className="text-sm text-slate-900"><span className="font-semibold">{i + 1}.</span> {q.text}</p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                  {q.topic} <StatusBadge status={q.difficulty} /> <span>Answer: {"ABCD"[q.correctIndex]}. {q.options[q.correctIndex]}</span>
                </p>
              </li>
            ))}
          </ol>
        ) : !bank.data ? (
          <Empty title="Loading questions..." />
        ) : visible.length === 0 ? (
          <Empty title="No approved questions available" hint="Add or approve questions in the question bank." />
        ) : (
          <div className="max-h-[28rem] divide-y divide-slate-100 overflow-y-auto">
            {visible.map((q) => (
              <label key={q.id} className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-slate-50 sm:px-5">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-indigo-600" checked={selected.includes(q.id)} onChange={() => toggle(q.id)} />
                <span className="min-w-0">
                  <span className="block text-sm text-slate-900">{q.text}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">{q.topic} <StatusBadge status={q.difficulty} /> <StatusBadge status={q.source} /></span>
                </span>
              </label>
            ))}
          </div>
        )}
      </Card>

      <ErrorBox message={error} />
      {saved && <Notice color="green">Saved.</Notice>}
      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save changes"}</Button>
      </div>
    </form>
  );
}

function Results({ id, released }: { id: string; released: boolean }) {
  const state = useFetch<any>(`/api/instructor/assessments/${id}/results`);
  const [viewing, setViewing] = useState<number | null>(null);
  return (
    <>
    <Loader state={state}>
      {(d) => (
        <div className="space-y-5">
          {!released && d.summary.submissions > 0 && <Notice color="amber">Results are hidden from students. They see only “submitted” until you release results.</Notice>}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            <Stat label="Submissions" value={d.summary.submissions} sub={`of ${d.rows.length} enrolled`} />
            <Stat label="Average" value={d.summary.avgPercent === null ? "-" : `${d.summary.avgPercent}%`} />
            <Stat label="Highest" value={d.summary.maxPercent === null ? "-" : `${d.summary.maxPercent}%`} />
            <Stat label="Lowest" value={d.summary.minPercent === null ? "-" : `${d.summary.minPercent}%`} />
            <Stat label="Pass rate" value={d.summary.passRate === null ? "-" : `${d.summary.passRate}%`} />
          </div>
          <Card>
            <CardHeader title="Student results" action={<a href={`/api/instructor/assessments/${id}/results?format=csv`}><Button size="sm" variant="secondary">Download CSV</Button></a>} />
            <Table head={["Student", "Roll no", "Status", "Score", "Percent", "Result", "Integrity", "Submitted"]}>
              {d.rows.map((r: any) => (
                <tr key={r.studentId}>
                  <Td className="font-medium text-slate-900">{r.name}</Td>
                  <Td>{r.rollNo ?? "-"}</Td>
                  <Td><StatusBadge status={r.status ?? "not_started"} />{r.autoSubmitted && <span className="ml-1 text-xs text-slate-500">(time ran out)</span>}</Td>
                  <Td className="tabular-nums">{r.status === "submitted" ? `${r.score} / ${r.total}` : "-"}</Td>
                  <Td><Percent value={r.status === "submitted" ? r.percent : null} /></Td>
                  <Td>{r.status === "submitted" ? (r.passed ? <Badge color="green">Pass</Badge> : <Badge color="red">Fail</Badge>) : "-"}</Td>
                  <Td>
                    {!r.attemptId ? "-" : r.flags > 0 ? (
                      <button onClick={() => setViewing(r.attemptId)} className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 hover:bg-red-100">
                        {r.flags} flag{r.flags > 1 ? "s" : ""} · view
                      </button>
                    ) : <Badge color="green">Clean</Badge>}
                  </Td>
                  <Td className="whitespace-nowrap">{formatDate(r.submittedAt, true)}</Td>
                </tr>
              ))}
            </Table>
          </Card>
          <Card>
            <CardHeader title="Question analysis" sub="Share of submitted attempts that answered each question correctly" />
            {d.questions.length === 0 ? (
              <Empty title="No questions" />
            ) : (
              <ol className="divide-y divide-slate-100">
                {d.questions.map((q: any, i: number) => {
                  const pct = q.answered ? Math.round((100 * q.correct) / q.answered) : 0;
                  return (
                    <li key={q.id} className="grid gap-2 px-4 py-3 sm:grid-cols-[1fr_180px] sm:items-center sm:px-5">
                      <div className="min-w-0">
                        <p className="text-sm text-slate-900"><span className="font-semibold">{i + 1}.</span> {q.text}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{q.topic} · {q.difficulty}</p>
                      </div>
                      <div>
                        <div className="mb-1 flex justify-between text-xs text-slate-500"><span>{q.correct} of {q.answered} correct</span><span className="font-medium text-slate-700">{q.answered ? `${pct}%` : "-"}</span></div>
                        <ProgressBar value={pct} />
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </div>
      )}
    </Loader>
    {viewing && <IntegrityModal attemptId={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
