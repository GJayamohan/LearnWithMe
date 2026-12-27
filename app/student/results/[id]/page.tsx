"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { useParams } from "next/navigation";
import { Badge, Button, Card, CardHeader, formatDate, Loader, Notice, PageHeader, Percent, ProgressBar, Stat, useFetch } from "@/components/ui";

export default function ResultPage() {
  const { id } = useParams<{ id: string }>();
  const state = useFetch<any>(`/api/student/attempts/${id}/result`);
  return (
    <Loader state={state}>
      {(d) => (
        <div className="mx-auto max-w-3xl">
          <PageHeader
            title={d.title}
            sub={<>{d.courseCode} · Submitted {formatDate(d.submittedAt, true)}{d.autoSubmitted && " (submitted automatically when time ran out)"}</>}
            action={<Link href={`/student/courses/${d.courseId}`}><Button variant="secondary">Back to course</Button></Link>}
          />
          {d.flags > 0 && (
            <div className="mb-4">
              <Notice color="amber">
                Proctoring recorded {d.flags} integrity flag{d.flags > 1 ? "s" : ""} during this attempt (for example leaving the test tab). Your instructor can see them.
              </Notice>
            </div>
          )}
          {!d.released ? (
            <Card className="p-6 text-center">
              <p className="text-base font-semibold text-slate-900">Your answers have been submitted</p>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
                Your score and the correct answers will appear here once your instructor releases the results.
              </p>
            </Card>
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="Score" value={`${d.score} / ${d.total}`} />
                <Stat label="Percent" value={`${d.percent}%`} />
                <Stat label="Pass mark" value={`${d.passPercent}%`} />
                <Stat label="Result" value={d.passed ? <span className="text-emerald-600">Pass</span> : <span className="text-red-600">Fail</span>} />
              </div>

              {d.topics.some((t: any) => t.percent < 50) && (
                <Notice color="amber">
                  You scored below 50% in: {d.topics.filter((t: any) => t.percent < 50).map((t: any) => t.topic).join(", ")}.{" "}
                  <Link href="/student/recommendations" className="font-medium underline">See your learning recommendations</Link>
                </Notice>
              )}

              <Card>
                <CardHeader title="Topic-wise result" />
                <ul className="divide-y divide-slate-100">
                  {d.topics.map((t: any) => (
                    <li key={t.topic} className="grid gap-2 px-4 py-3 sm:grid-cols-[1fr_220px] sm:items-center sm:px-5">
                      <p className="text-sm font-medium text-slate-900">{t.topic}</p>
                      <div>
                        <div className="mb-1 flex justify-between text-xs text-slate-500"><span>{t.correct} of {t.total} correct</span><Percent value={t.percent} /></div>
                        <ProgressBar value={t.percent} />
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card>
                <CardHeader title="Answer review" />
                <ol className="divide-y divide-slate-100">
                  {d.questions.map((q: any, i: number) => (
                    <li key={q.id} className="px-4 py-4 sm:px-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-slate-500">Question {i + 1} · {q.topic}</span>
                        {q.isCorrect ? <Badge color="green">Correct</Badge> : q.selectedIndex === null ? <Badge>Not answered</Badge> : <Badge color="red">Wrong</Badge>}
                      </div>
                      <p className="mt-1 text-sm font-medium text-slate-900">{q.text}</p>
                      <ul className="mt-2 space-y-1.5">
                        {q.options.map((o: string, j: number) => {
                          const correct = j === q.correctIndex;
                          const mine = j === q.selectedIndex;
                          return (
                            <li
                              key={j}
                              className={
                                "flex flex-wrap items-start gap-2 rounded-lg border px-3 py-1.5 text-sm " +
                                (correct ? "border-emerald-300 bg-emerald-50 text-emerald-900" : mine ? "border-red-300 bg-red-50 text-red-900" : "border-slate-200 text-slate-700")
                              }
                            >
                              <span className="font-semibold">{"ABCD"[j]}.</span>
                              <span className="min-w-0 flex-1 break-words">{o}</span>
                              {correct && <span className="text-xs font-medium">Correct answer</span>}
                              {mine && !correct && <span className="text-xs font-medium">Your answer</span>}
                              {mine && correct && <span className="text-xs font-medium">· your answer</span>}
                            </li>
                          );
                        })}
                      </ul>
                      {q.explanation && <p className="mt-2 text-xs text-slate-600"><span className="font-medium">Explanation:</span> {q.explanation}</p>}
                    </li>
                  ))}
                </ol>
              </Card>
            </div>
          )}
        </div>
      )}
    </Loader>
  );
}
