"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// All assessments of the student's enrolled courses in one table.
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, Card, Empty, formatDate, Input, Loader, PageHeader, Percent, Select, Stat, Table, Td, useFetch } from "@/components/ui";

const stateOf = (a: any) =>
  a.attemptStatus === "submitted" ? (a.resultsReleased ? "graded" : "pending") : a.attemptStatus === "in_progress" ? "in_progress" : a.assessmentStatus === "closed" ? "closed" : "open";

export default function StudentAssessments() {
  const state = useFetch<any>("/api/student/dashboard");
  const [q, setQ] = useState("");
  const [course, setCourse] = useState("");
  const [status, setStatus] = useState("");

  return (
    <>
      <PageHeader title="Assessments" sub="Every assessment from your enrolled courses, with its status and your result." />
      <Loader state={state}>
        {(d) => {
          const all: any[] = d.assessments;
          const courses = [...new Set(all.map((a) => a.courseCode))];
          const rows = all.filter((a) => a.title.toLowerCase().includes(q.toLowerCase()) && (!course || a.courseCode === course) && (!status || stateOf(a) === status));
          const count = (s: string) => all.filter((a) => stateOf(a) === s).length;
          return (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="Open to take" value={count("open") + count("in_progress")} icon="clock" tone="amber" />
                <Stat label="Graded" value={count("graded")} icon="check" tone="emerald" />
                <Stat label="Awaiting results" value={count("pending")} icon="inbox" tone="sky" />
                <Stat label="Average score" value={d.totals.avgPercent === null ? "-" : `${d.totals.avgPercent}%`} icon="target" tone="violet" />
              </div>
              <div className="grid gap-3 sm:grid-cols-[1fr_180px_200px]">
                <Input placeholder="Search by title" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search assessments" />
                <Select value={course} onChange={(e) => setCourse(e.target.value)} aria-label="Course">
                  <option value="">All courses</option>
                  {courses.map((c) => <option key={c}>{c}</option>)}
                </Select>
                <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
                  <option value="">Any status</option>
                  <option value="open">Open</option>
                  <option value="in_progress">In progress</option>
                  <option value="pending">Awaiting results</option>
                  <option value="graded">Graded</option>
                  <option value="closed">Closed</option>
                </Select>
              </div>
              <Card>
                {rows.length === 0 ? (
                  <Empty title="No assessments match" />
                ) : (
                  <Table head={["Assessment", "Course", "Questions", "Duration", "Pass mark", "Proctored", "Status", "Score", "Percent", "Result", "Submitted", ""]}>
                    {rows.map((a) => {
                      const s = stateOf(a);
                      return (
                        <tr key={a.id}>
                          <Td className="font-medium text-slate-900">{a.title}</Td>
                          <Td>{a.courseCode}</Td>
                          <Td className="tabular-nums">{a.questions}</Td>
                          <Td className="whitespace-nowrap tabular-nums">{a.durationMinutes} min</Td>
                          <Td className="tabular-nums">{a.passPercent}%</Td>
                          <Td>{a.proctored ? <Badge color="violet">Yes</Badge> : "No"}</Td>
                          <Td>
                            {s === "open" && <Badge color="blue">Open</Badge>}
                            {s === "in_progress" && <Badge color="amber">In progress</Badge>}
                            {s === "pending" && <Badge color="amber">Awaiting results</Badge>}
                            {s === "graded" && <Badge color="green">Graded</Badge>}
                            {s === "closed" && <Badge>Closed</Badge>}
                          </Td>
                          <Td className="whitespace-nowrap tabular-nums">{s === "graded" ? `${a.score} / ${a.total}` : "-"}</Td>
                          <Td><Percent value={s === "graded" ? a.percent : null} /></Td>
                          <Td>{s === "graded" ? (a.passed ? <Badge color="green">Pass</Badge> : <Badge color="red">Fail</Badge>) : "-"}</Td>
                          <Td className="whitespace-nowrap">{formatDate(a.submittedAt)}</Td>
                          <Td>
                            <div className="flex justify-end">
                              {s === "open" && <Link href={`/student/start/${a.id}`}><Button size="sm">Start</Button></Link>}
                              {s === "in_progress" && <Link href={`/student/attempt/${a.attemptId}`}><Button size="sm">Resume</Button></Link>}
                              {(s === "graded" || s === "pending") && <Link href={`/student/results/${a.attemptId}`}><Button size="sm" variant="secondary">{s === "graded" ? "View result" : "Details"}</Button></Link>}
                            </div>
                          </Td>
                        </tr>
                      );
                    })}
                  </Table>
                )}
              </Card>
            </div>
          );
        }}
      </Loader>
    </>
  );
}
