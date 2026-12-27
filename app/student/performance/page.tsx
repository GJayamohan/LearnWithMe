"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { TopicChart, TrendChart } from "@/components/Charts";
import { Badge, Card, CardHeader, Empty, formatDate, Loader, PageHeader, Percent, Select, Table, Td, useFetch } from "@/components/ui";
import { useState } from "react";

export default function PerformancePage() {
  const state = useFetch<any>("/api/student/performance");
  const [course, setCourse] = useState("");
  return (
    <>
      <PageHeader title="My performance" sub="Calculated from your submitted assessments whose results have been released." />
      <Loader state={state}>
        {(d) => {
          const courses: string[] = [...new Set<string>(d.history.map((h: any) => h.courseCode))];
          const topics = d.topics.filter((t: any) => !course || t.courseCode === course);
          const history = d.history.filter((h: any) => !course || h.courseCode === course);
          const released = history.filter((h: any) => h.resultsReleased).slice().reverse();
          return (
            <div className="space-y-5">
              <Select className="max-w-xs" value={course} onChange={(e) => setCourse(e.target.value)} aria-label="Filter by course">
                <option value="">All courses</option>
                {courses.map((c) => <option key={c}>{c}</option>)}
              </Select>
              <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
                <Card>
                  <CardHeader title="Topic-wise performance" sub="Dashed line = 50%. Topics below it get recommendations." />
                  <div className="p-4">{topics.length ? <TopicChart data={topics} /> : <Empty title="No released results yet" />}</div>
                </Card>
                <Card>
                  <CardHeader title="Score trend" sub="Oldest to newest" />
                  <div className="p-4">
                    {released.length ? <TrendChart data={released.map((h: any, i: number) => ({ label: `${h.courseCode} #${i + 1}`, percent: h.percent }))} /> : <Empty title="No released results yet" />}
                  </div>
                </Card>
              </div>
              <Card>
                <CardHeader title="Topic breakdown" />
                {topics.length === 0 ? (
                  <Empty title="No released results yet" />
                ) : (
                  <Table head={["Course", "Topic", "Questions", "Correct", "Wrong", "Score", "Level", ""]}>
                    {topics.map((t: any) => (
                      <tr key={t.topicId}>
                        <Td>{t.courseCode}</Td>
                        <Td className="font-medium text-slate-900">{t.topic}</Td>
                        <Td className="tabular-nums">{t.total}</Td>
                        <Td className="tabular-nums">{t.correct}</Td>
                        <Td className="tabular-nums">{t.total - t.correct}</Td>
                        <Td><Percent value={t.percent} /></Td>
                        <Td>{t.percent < 50 ? <Badge color="red">Needs work</Badge> : t.percent < 70 ? <Badge color="amber">Average</Badge> : <Badge color="green">Strong</Badge>}</Td>
                        <Td>{t.percent < 50 && <Link href="/student/recommendations" className="text-xs font-medium text-indigo-700 hover:underline">See recommendation</Link>}</Td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Card>
              <Card>
                <CardHeader title="Assessment history" />
                {history.length === 0 ? (
                  <Empty title="Nothing submitted yet" />
                ) : (
                  <Table head={["Assessment", "Course", "Questions", "Pass mark", "Submitted", "Score", "Result", ""]}>
                    {history.map((h: any) => (
                      <tr key={h.id}>
                        <Td className="font-medium text-slate-900">{h.title}</Td>
                        <Td>{h.courseCode}</Td>
                        <Td className="tabular-nums">{h.questions}</Td>
                        <Td className="tabular-nums">{h.passPercent}%</Td>
                        <Td className="whitespace-nowrap">{formatDate(h.submittedAt)}</Td>
                        <Td>{h.resultsReleased ? <><span className="tabular-nums">{h.score} / {h.total}</span> · <Percent value={h.percent} /></> : <span className="text-slate-500">Hidden</span>}</Td>
                        <Td>{h.resultsReleased ? (h.passed ? <Badge color="green">Pass</Badge> : <Badge color="red">Fail</Badge>) : <Badge color="amber">Results pending</Badge>}</Td>
                        <Td><Link href={`/student/results/${h.attemptId}`} className="text-xs font-medium text-indigo-700 hover:underline">Open</Link></Td>
                      </tr>
                    ))}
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
