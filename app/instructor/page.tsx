"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { AssessmentChart, TopicChart } from "@/components/Charts";
import { Badge, Button, Card, CardHeader, Empty, formatDate, Loader, Notice, PageHeader, Percent, Stat, StatusBadge, Table, Td, useFetch } from "@/components/ui";

export default function InstructorDashboard() {
  const state = useFetch("/api/instructor/dashboard");
  return (
    <>
      <PageHeader title="Instructor dashboard" sub="Performance across your courses, calculated from submitted assessments." />
      <Loader state={state}>
        {(d) => (
          <div className="space-y-5">
            {d.totals.pendingReview > 0 && (
              <Notice color="amber">
                {d.totals.pendingReview} AI-generated question{d.totals.pendingReview > 1 ? "s are" : " is"} waiting for your review.{" "}
                <Link href="/instructor/questions?status=draft" className="font-medium underline">Review now</Link>
              </Notice>
            )}
            {d.totals.flaggedAttempts > 0 && (
              <Notice color="amber">
                Proctoring recorded integrity flags in {d.totals.flaggedAttempts} attempt{d.totals.flaggedAttempts > 1 ? "s" : ""} in your courses.{" "}
                <Link href="/instructor/integrity" className="font-medium underline">Review them</Link>
              </Notice>
            )}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Stat label="Courses" value={d.totals.courses} icon="book" tone="sky" />
              <Stat label="Students" value={d.totals.students} icon="users" tone="indigo" />
              <Stat label="Assessments" value={d.totals.assessments} icon="clipboard" tone="amber" />
              <Stat label="Submissions" value={d.totals.submissions} icon="inbox" tone="emerald" />
              <Stat label="Average score" value={d.totals.avgPercent === null ? "-" : `${d.totals.avgPercent}%`} icon="target" tone="violet" />
              <Stat label="Pass rate" value={d.totals.passRate === null ? "-" : `${d.totals.passRate}%`} icon="check" tone="rose" />
            </div>

            <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
              <Card>
                <CardHeader title="Topic-wise performance" sub="Share of questions answered correctly. Dashed line = 50%" />
                <div className="p-4">{d.topics.length ? <TopicChart data={d.topics} /> : <Empty title="No submissions yet" />}</div>
              </Card>
              <Card>
                <CardHeader title="Average score by assessment" />
                <div className="p-4">
                  {d.assessments.some((a: any) => a.submissions > 0) ? (
                    <AssessmentChart
                      data={d.assessments.filter((a: any) => a.submissions > 0).reverse().map((a: any, i: number) => ({ label: `${a.courseCode} #${i + 1}`, percent: a.avgPercent }))}
                    />
                  ) : (
                    <Empty title="No submissions yet" />
                  )}
                </div>
              </Card>
            </div>

            <Card>
              <CardHeader title="Assessments" action={<Link href="/instructor/assessments"><Button size="sm" variant="secondary">Manage</Button></Link>} />
              <Table head={["Assessment", "Course", "Status", "Results", "Submissions", "Average", "Pass rate"]}>
                {d.assessments.map((a: any) => (
                  <tr key={a.id}>
                    <Td><Link href={`/instructor/assessments/${a.id}`} className="font-medium text-indigo-700 hover:underline">{a.title}</Link></Td>
                    <Td>{a.courseCode}</Td>
                    <Td><StatusBadge status={a.status} /></Td>
                    <Td>{a.resultsReleased ? <Badge color="green">Released</Badge> : <Badge>Hidden</Badge>}</Td>
                    <Td className="tabular-nums">{a.submissions}</Td>
                    <Td><Percent value={a.avgPercent} /></Td>
                    <Td><Percent value={a.passRate} /></Td>
                  </tr>
                ))}
              </Table>
            </Card>

            <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
              <Card>
                <CardHeader title="Students needing support" sub="Average score below 50%" />
                {d.atRisk.length === 0 ? (
                  <Empty title="No students are below 50%" />
                ) : (
                  <Table head={["Student", "Roll no", "Attempts", "Average"]}>
                    {d.atRisk.map((s: any) => (
                      <tr key={s.id}>
                        <Td className="font-medium text-slate-900">{s.name}</Td>
                        <Td>{s.rollNo ?? "-"}</Td>
                        <Td className="tabular-nums">{s.attempts}</Td>
                        <Td><Percent value={s.avgPercent} /></Td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Card>
              <Card>
                <CardHeader title="Recent submissions" />
                {d.recent.length === 0 ? (
                  <Empty title="No submissions yet" />
                ) : (
                  <Table head={["Student", "Assessment", "Score", "Submitted"]}>
                    {d.recent.map((r: any) => (
                      <tr key={r.id}>
                        <Td className="font-medium text-slate-900">{r.student}</Td>
                        <Td>{r.assessment}</Td>
                        <Td><Percent value={r.percent} /></Td>
                        <Td>{formatDate(r.submittedAt)}</Td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Card>
            </div>
          </div>
        )}
      </Loader>
    </>
  );
}
