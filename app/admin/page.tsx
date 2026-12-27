"use client";
import Link from "next/link";
import { Badge, Button, Card, Notice, CardHeader, formatDate, Loader, PageHeader, Percent, Stat, Table, Td, useFetch } from "@/components/ui";

export default function AdminDashboard() {
  const state = useFetch("/api/admin/stats");
  return (
    <>
      <PageHeader
        title="Admin dashboard"
        sub="Platform overview. All figures are calculated from database records."
        action={<a href="/api/admin/stats?format=csv"><Button variant="secondary">Download course report (CSV)</Button></a>}
      />
      <Loader state={state}>
        {(d) => (
          <div className="space-y-5">
            {d.totals.flaggedAttempts > 0 && (
              <Notice color="amber">
                Proctoring recorded integrity flags in {d.totals.flaggedAttempts} assessment attempt{d.totals.flaggedAttempts > 1 ? "s" : ""}.{" "}
                <Link href="/admin/integrity" className="font-medium underline">Review them</Link>
              </Notice>
            )}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              <Stat label="Students" value={d.totals.students} icon="users" tone="indigo" />
              <Stat label="Instructors" value={d.totals.instructors} icon="users" tone="violet" />
              <Stat label="Courses" value={d.totals.courses} icon="book" tone="sky" />
              <Stat label="Assessments" value={d.totals.assessments} icon="clipboard" tone="amber" />
              <Stat label="Submissions" value={d.totals.submissions} icon="inbox" tone="emerald" />
              <Stat label="Average score" value={d.totals.avgPercent === null ? "-" : `${d.totals.avgPercent}%`} icon="target" tone="rose" />
            </div>

            <Card>
              <CardHeader title="Courses" sub="Enrolment and results per course" action={<Link href="/admin/courses"><Button size="sm" variant="secondary">Manage courses</Button></Link>} />
              <Table head={["Course", "Instructor", "Students", "Assessments", "Submissions", "Average", "Pass rate"]}>
                {d.courses.map((c: any) => (
                  <tr key={c.id}>
                    <Td><span className="font-medium text-slate-900">{c.code}</span> <span className="text-slate-500">{c.title}</span></Td>
                    <Td>{c.instructor ?? <Badge color="amber">Unassigned</Badge>}</Td>
                    <Td className="tabular-nums">{c.students}</Td>
                    <Td className="tabular-nums">{c.assessments}</Td>
                    <Td className="tabular-nums">{c.attempts}</Td>
                    <Td><Percent value={c.avgPercent} /></Td>
                    <Td><Percent value={c.passRate} /></Td>
                  </tr>
                ))}
              </Table>
            </Card>

            <Card>
              <CardHeader title="Recently added users" action={<Link href="/admin/users"><Button size="sm" variant="secondary">Manage users</Button></Link>} />
              <Table head={["Name", "Email", "Role", "Added"]}>
                {d.recentUsers.map((u: any) => (
                  <tr key={u.id}>
                    <Td className="font-medium text-slate-900">{u.name}</Td>
                    <Td>{u.email}</Td>
                    <Td className="capitalize">{u.role}</Td>
                    <Td>{formatDate(u.createdAt)}</Td>
                  </tr>
                ))}
              </Table>
            </Card>
          </div>
        )}
      </Loader>
    </>
  );
}
