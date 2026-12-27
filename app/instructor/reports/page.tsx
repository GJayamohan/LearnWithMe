"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { TopicChart } from "@/components/Charts";
import { Button, Card, CardHeader, Empty, Input, Loader, PageHeader, Percent, Select, Table, Td, useFetch } from "@/components/ui";

export default function ReportsPage() {
  const courses = useFetch<{ courses: any[] }>("/api/instructor/courses");
  const [courseId, setCourseId] = useState("");
  const [q, setQ] = useState("");
  const [onlyWeak, setOnlyWeak] = useState(false);
  useEffect(() => {
    if (!courseId && courses.data?.courses[0]) setCourseId(String(courses.data.courses[0].id));
  }, [courses.data, courseId]);
  const state = useFetch<any>(courseId ? `/api/instructor/reports?courseId=${courseId}` : null);

  return (
    <>
      <PageHeader
        title="Reports"
        sub="Topic-wise and student-wise performance for a course."
        action={courseId ? <a href={`/api/instructor/reports?courseId=${courseId}&format=csv`}><Button variant="secondary">Download report (CSV)</Button></a> : undefined}
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-[260px_1fr_auto] sm:items-center">
        <Select value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="Course">
          {courses.data?.courses.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}
        </Select>
        <Input placeholder="Search students" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search students" />
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={onlyWeak} onChange={(e) => setOnlyWeak(e.target.checked)} />
          Only students with a topic below 50%
        </label>
      </div>
      {!courseId ? (
        <Card><Empty title="No courses assigned yet" /></Card>
      ) : (
        <Loader state={state}>
          {(d) => {
            const students = d.students.filter((s: any) => {
              const row = d.matrix[s.id] ?? {};
              const weak = Object.values(row).some((v: any) => v < 50);
              return (s.name + (s.rollNo ?? "")).toLowerCase().includes(q.toLowerCase()) && (!onlyWeak || weak);
            });
            return (
              <div className="space-y-5">
                <Card>
                  <CardHeader title="Topic-wise performance (whole class)" sub="Share of questions answered correctly in submitted assessments. Dashed line = 50%" />
                  <div className="p-4">{d.topics.length ? <TopicChart data={d.topics.map((t: any) => ({ topic: t.topic, percent: t.percent }))} /> : <Empty title="No submissions yet" />}</div>
                </Card>
                <Card>
                  <CardHeader title="Student performance by topic" sub="Red cells are below 50%: these students receive learning recommendations for that topic." />
                  {students.length === 0 ? (
                    <Empty title="No students match" />
                  ) : (
                    <Table head={["Student", "Roll no", "Tests taken", "Average", ...d.topicList.map((t: any) => t.name)]}>
                      {students.map((s: any) => (
                        <tr key={s.id}>
                          <Td className="font-medium text-slate-900">{s.name}</Td>
                          <Td>{s.rollNo ?? "-"}</Td>
                          <Td className="tabular-nums">{s.attempts}</Td>
                          <Td><Percent value={s.avgPercent} /></Td>
                          {d.topicList.map((t: any) => {
                            const v = d.matrix[s.id]?.[t.id];
                            return <Td key={t.id} className={v !== undefined && v < 50 ? "bg-red-50" : ""}><Percent value={v ?? null} /></Td>;
                          })}
                        </tr>
                      ))}
                    </Table>
                  )}
                </Card>
              </div>
            );
          }}
        </Loader>
      )}
    </>
  );
}
