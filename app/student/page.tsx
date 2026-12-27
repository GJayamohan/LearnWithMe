"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import AssessmentList from "@/components/AssessmentList";
import { TopicChart } from "@/components/Charts";
import { Button, Card, CardHeader, Empty, Loader, Notice, PageHeader, Stat, useFetch } from "@/components/ui";

export default function StudentDashboard() {
  const state = useFetch("/api/student/dashboard");
  return (
    <>
      <PageHeader title="My dashboard" sub="Your courses, assessments and progress." />
      <Loader state={state}>
        {(d) => {
          const todo = d.assessments.filter((a: any) => a.attemptStatus !== "submitted" && a.assessmentStatus === "published");
          const done = d.assessments.filter((a: any) => a.attemptStatus === "submitted").slice(0, 5);
          return (
            <div className="space-y-5">
              {d.recommendations.length > 0 && (
                <Notice color="amber">
                  You scored below 50% in {d.recommendations.length} topic{d.recommendations.length > 1 ? "s" : ""}: {d.recommendations.map((r: any) => r.topic).join(", ")}.{" "}
                  <Link href="/student/recommendations" className="font-medium underline">See what to revise</Link>
                </Notice>
              )}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="Enrolled courses" value={d.totals.courses} icon="book" tone="sky" />
                <Stat label="Assessments to take" value={d.totals.available} icon="clock" tone="amber" />
                <Stat label="Completed" value={d.totals.completed} icon="check" tone="emerald" />
                <Stat label="Average score" value={d.totals.avgPercent === null ? "-" : `${d.totals.avgPercent}%`} sub={d.totals.released ? `${d.totals.passed} of ${d.totals.released} passed` : "No released results yet"} icon="target" tone="violet" />
              </div>
              <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
                <Card>
                  <CardHeader title="Assessments to take" />
                  {todo.length ? <AssessmentList items={todo} /> : <Empty title="You are all caught up" hint="No open assessments right now." />}
                </Card>
                <Card>
                  <CardHeader title="Topic-wise performance" sub="From released results. Dashed line = 50%" action={<Link href="/student/performance"><Button size="sm" variant="secondary">Details</Button></Link>} />
                  <div className="p-4">{d.topics.length ? <TopicChart data={d.topics} /> : <Empty title="No released results yet" />}</div>
                </Card>
              </div>
              <Card>
                <CardHeader title="Recent submissions" />
                {done.length ? <AssessmentList items={done} /> : <Empty title="Nothing submitted yet" />}
              </Card>
            </div>
          );
        }}
      </Loader>
    </>
  );
}
