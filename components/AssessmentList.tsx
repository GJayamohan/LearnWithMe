"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// List of assessments for a student, with the right action for each state.
import Link from "next/link";
import { Badge, Button, Empty, Percent } from "./ui";

export default function AssessmentList({ items, showCourse = true }: { items: any[]; showCourse?: boolean }) {
  if (items.length === 0) return <Empty title="No assessments yet" hint="Published assessments for your courses will appear here." />;
  return (
    <>
      <ul className="divide-y divide-slate-100">
        {items.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-900">{a.title}</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {showCourse && `${a.courseCode} · `}{a.questions} questions · {a.durationMinutes} min · pass mark {a.passPercent}%{a.proctored && " · proctored"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {a.attemptStatus === "submitted" ? (
                <>
                  {a.resultsReleased ? (
                    <>
                      <Percent value={a.percent} />
                      {a.passed ? <Badge color="green">Pass</Badge> : <Badge color="red">Fail</Badge>}
                    </>
                  ) : (
                    <Badge color="amber">Submitted · results pending</Badge>
                  )}
                  <Link href={`/student/results/${a.attemptId}`}><Button size="sm" variant="secondary">{a.resultsReleased ? "View result" : "Details"}</Button></Link>
                </>
              ) : a.attemptStatus === "in_progress" ? (
                <>
                  <Badge color="amber">In progress</Badge>
                  <Link href={`/student/attempt/${a.attemptId}`}><Button size="sm">Resume</Button></Link>
                </>
              ) : a.assessmentStatus === "closed" ? (
                <Badge>Closed</Badge>
              ) : (
                <Link href={`/student/start/${a.id}`}><Button size="sm">Start</Button></Link>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
