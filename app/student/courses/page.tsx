"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { useState } from "react";
import { Card, Empty, Input, Loader, PageHeader, Percent, useDebounced, useFetch } from "@/components/ui";

export default function StudentCourses() {
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const state = useFetch(`/api/student/courses?q=${encodeURIComponent(search)}`);
  return (
    <>
      <PageHeader title="My courses" sub="Courses you are enrolled in." />
      <Input className="mb-4 max-w-md" placeholder="Search your courses" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search courses" />
      <Loader state={state}>
        {(d) =>
          d.courses.length === 0 ? (
            <Card><Empty title="No courses found" hint="You only see courses the admin has enrolled you in." /></Card>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {d.courses.map((c: any) => (
                <Link key={c.id} href={`/student/courses/${c.id}`} className="block overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-shadow hover:border-indigo-300 hover:shadow-md"><div className="h-1.5 bg-gradient-to-r from-indigo-500 to-violet-500" /><div className="p-5">
                  <p className="text-xs font-semibold text-indigo-700">{c.code}</p>
                  <h2 className="mt-1 text-base font-semibold text-slate-900">{c.title}</h2>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500">{c.description}</p>
                  <p className="mt-3 text-xs text-slate-500">{c.instructor ?? "No instructor"}</p>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                    {[["Topics", c.topics], ["Materials", c.materials], ["Tests", c.assessments]].map(([k, v]) => (
                      <div key={k} className="rounded-lg bg-slate-50 py-2">
                        <dd className="text-base font-semibold tabular-nums text-slate-900">{v}</dd>
                        <dt className="text-[11px] text-slate-500">{k}</dt>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-xs text-slate-500">
                      <span>{c.completed} of {c.assessments} tests completed</span>
                      <span>Average <Percent value={c.avgPercent} /></span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-indigo-500" style={{ width: `${c.assessments ? Math.round((100 * c.completed) / c.assessments) : 0}%` }} />
                    </div>
                  </div>
                </div></Link>
              ))}
            </div>
          )
        }
      </Loader>
    </>
  );
}
