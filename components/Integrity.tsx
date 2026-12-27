"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// Integrity (proctoring) views shared by the instructor and admin panels.
import { useState } from "react";
import { PROCTOR_TYPES } from "@/lib/proctorTypes";
import { Badge, Button, Card, CardHeader, Empty, formatDate, Input, Loader, Modal, PageHeader, Percent, Select, Spinner, Stat, Table, Td, useFetch } from "./ui";

const time = (v: string) => new Date(v).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Timeline of every flag recorded for one attempt, with webcam snapshots. */
export function IntegrityModal({ attemptId, onClose }: { attemptId: number; onClose: () => void }) {
  const state = useFetch<any>(`/api/proctor/attempts/${attemptId}`);
  return (
    <Modal title="Integrity report" onClose={onClose} wide>
      {state.error ? (
        <p className="text-sm text-red-700">{state.error}</p>
      ) : !state.data ? (
        <Spinner />
      ) : (
        <div>
          <div className="rounded-xl bg-slate-50 p-3 text-sm">
            <p className="font-semibold text-slate-900">{state.data.attempt.student} <span className="font-normal text-slate-500">· {state.data.attempt.rollNo ?? "no roll no"}</span></p>
            <p className="text-slate-600">{state.data.attempt.courseCode} · {state.data.attempt.assessment}</p>
            <p className="mt-1 text-xs text-slate-500">
              Started {formatDate(state.data.attempt.startedAt, true)}
              {state.data.attempt.status === "submitted" ? ` · score ${state.data.attempt.percent}%` : " · still in progress"}
              {" · "}{state.data.events.length} flag{state.data.events.length === 1 ? "" : "s"}
            </p>
          </div>
          {state.data.events.length === 0 ? (
            <Empty title="No flags were recorded for this attempt" />
          ) : (
            <ol className="mt-4 space-y-3">
              {state.data.events.map((e: any) => (
                <li key={e.id} className="flex gap-3 rounded-xl border border-slate-200 p-3">
                  {e.snapshot ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={e.snapshot} alt="Webcam picture taken at this moment" className="h-20 w-28 shrink-0 rounded-lg bg-slate-900 object-cover" />
                  ) : (
                    <div className="flex h-20 w-28 shrink-0 items-center justify-center rounded-lg bg-slate-100 px-2 text-center text-[11px] text-slate-400">No picture</div>
                  )}
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                      <Badge color="red">{PROCTOR_TYPES[e.type] ?? e.type}</Badge>
                      <span className="text-xs font-normal tabular-nums text-slate-500">{time(e.createdAt)}</span>
                    </p>
                    <p className="mt-1 text-sm text-slate-600">{e.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-4 text-xs text-slate-500">Flags show behaviour that may need a closer look. They are not proof of cheating on their own.</p>
        </div>
      )}
    </Modal>
  );
}

/** "Integrity" page: every attempt that has at least one flag. */
export default function IntegrityPage({ scope }: { scope: "instructor" | "admin" }) {
  const state = useFetch<any>("/api/proctor/flagged");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [viewing, setViewing] = useState<number | null>(null);
  return (
    <>
      <PageHeader
        title="Integrity"
        sub={scope === "admin" ? "Proctoring flags from every course on the platform." : "Proctoring flags from assessments in your courses."}
        action={<a href="/api/proctor/flagged?format=csv"><Button variant="secondary">Download report (CSV)</Button></a>}
      />
      <Loader state={state}>
        {(d) => {
          const rows = d.attempts.filter(
            (r: any) => (r.student + (r.rollNo ?? "") + r.assessment + r.courseCode).toLowerCase().includes(q.toLowerCase()) && (!type || r.types[type]),
          );
          return (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Stat label="Flagged attempts" value={d.totals.attempts} icon="clipboard" tone="rose" />
                <Stat label="Total flags" value={d.totals.flags} icon="inbox" tone="amber" />
                <Stat label="Students flagged" value={d.totals.students} icon="users" tone="violet" />
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_260px]">
                <Input placeholder="Search by student, roll number, course or assessment" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
                <Select value={type} onChange={(e) => setType(e.target.value)} aria-label="Type of flag">
                  <option value="">Any type of flag</option>
                  {Object.entries(d.labels).map(([k, v]) => <option key={k} value={k}>{v as string}</option>)}
                </Select>
              </div>
              <Card>
                <CardHeader title="Flagged attempts" sub="Sorted by number of flags. Open one to see the timeline and webcam pictures." />
                {rows.length === 0 ? (
                  <Empty title="No flagged attempts" hint="Nothing suspicious has been recorded." />
                ) : (
                  <Table head={["Student", "Roll no", "Course", "Assessment", ...(scope === "admin" ? ["Instructor"] : []), "Flags", "What happened", "Score", "Last flag", ""]}>
                    {rows.map((r: any) => (
                      <tr key={r.attemptId}>
                        <Td className="font-medium text-slate-900">{r.student}</Td>
                        <Td>{r.rollNo ?? "-"}</Td>
                        <Td>{r.courseCode}</Td>
                        <Td>{r.assessment}</Td>
                        {scope === "admin" && <Td>{r.instructor ?? "-"}</Td>}
                        <Td><Badge color={r.flags >= 3 ? "red" : "amber"}>{r.flags}</Badge></Td>
                        <Td>
                          <div className="flex max-w-[280px] flex-wrap gap-1">
                            {Object.entries(r.types).map(([t, n]) => <Badge key={t}>{d.labels[t] ?? t}{(n as number) > 1 ? ` ×${n}` : ""}</Badge>)}
                          </div>
                        </Td>
                        <Td>{r.status === "submitted" ? <Percent value={r.percent} /> : <Badge color="amber">In progress</Badge>}</Td>
                        <Td className="whitespace-nowrap">{formatDate(r.lastEventAt, true)}</Td>
                        <Td><div className="flex justify-end"><Button size="sm" variant="secondary" onClick={() => setViewing(r.attemptId)}>View</Button></div></Td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Card>
            </div>
          );
        }}
      </Loader>
      {viewing && <IntegrityModal attemptId={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
