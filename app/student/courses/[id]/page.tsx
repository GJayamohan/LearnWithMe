"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import AssessmentList from "@/components/AssessmentList";
import { Badge, Button, Card, CardHeader, Empty, Input, Loader, Modal, PageHeader, Tabs, useFetch } from "@/components/ui";

export default function StudentCourse() {
  const { id } = useParams<{ id: string }>();
  const state = useFetch<any>(`/api/student/courses/${id}`);
  const [tab, setTab] = useState("materials");
  const [q, setQ] = useState("");
  const [viewing, setViewing] = useState<any>(null);

  // /student/courses/1?material=5 opens that note directly (used by recommendations)
  useEffect(() => {
    const wanted = Number(new URLSearchParams(window.location.search).get("material"));
    if (wanted && state.data) setViewing(state.data.materials.find((m: any) => m.id === wanted && m.kind === "text") ?? null);
  }, [state.data]);

  return (
    <Loader state={state}>
      {(d) => {
        const materials = d.materials.filter((m: any) => (m.title + (m.topic ?? "")).toLowerCase().includes(q.toLowerCase()));
        return (
          <>
            <PageHeader
              title={`${d.course.code} · ${d.course.title}`}
              sub={<><Link href="/student/courses" className="text-indigo-700 hover:underline">My courses</Link> / {d.course.instructor ?? "No instructor"} · {d.course.description}</>}
            />
            <Tabs value={tab} onChange={setTab} tabs={[{ id: "materials", label: `Learning materials (${d.materials.length})` }, { id: "assessments", label: `Assessments (${d.assessments.length})` }]} />
            {tab === "materials" ? (
              <>
                <Input className="mb-3 max-w-md" placeholder="Search materials by title or topic" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search materials" />
                <Card>
                  {materials.length === 0 ? (
                    <Empty title="No learning materials found" />
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {materials.map((m: any) => (
                        <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-900">{m.title}</p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                              {m.kind === "text" ? <Badge color="blue">Notes</Badge> : m.kind === "link" ? <Badge color="violet">Link</Badge> : <Badge color="green">File</Badge>}
                              {m.topic ?? "General"}
                            </p>
                          </div>
                          {m.kind === "text" && <Button size="sm" variant="secondary" onClick={() => setViewing(m)}>Read</Button>}
                          {m.kind === "link" && <a href={m.url} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary">Open link</Button></a>}
                          {m.kind === "file" && <a href={`/api/materials/${m.id}/file`} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary">Open file</Button></a>}
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </>
            ) : (
              <Card>
                <CardHeader title="Assessments" sub="Scores appear after your instructor releases the results." />
                <AssessmentList items={d.assessments} showCourse={false} />
              </Card>
            )}
            {viewing && (
              <Modal title={viewing.title} onClose={() => setViewing(null)} wide>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{viewing.content}</p>
              </Modal>
            )}
          </>
        );
      }}
    </Loader>
  );
}
