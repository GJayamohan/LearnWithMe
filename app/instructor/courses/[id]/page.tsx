"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import {
  api, Badge, Button, Card, CardHeader, Empty, ErrorBox, Field, formatDate, Input, Loader, Modal, PageHeader, Percent, Select, Table, Tabs, Td, Textarea, useFetch,
} from "@/components/ui";

export default function CourseDetail() {
  const { id } = useParams<{ id: string }>();
  const state = useFetch(`/api/instructor/courses/${id}`);
  const [tab, setTab] = useState("materials");
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<any>(null);
  const [topicName, setTopicName] = useState("");
  const [error, setError] = useState("");

  async function run(fn: () => Promise<unknown>) {
    setError("");
    try {
      await fn();
      state.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Loader state={state}>
      {(d) => (
        <>
          <PageHeader
            title={`${d.course.code} · ${d.course.title}`}
            sub={<><Link href="/instructor/courses" className="text-indigo-700 hover:underline">Courses</Link> / {d.course.description}</>}
            action={<Button onClick={() => setAdding(true)}>Add learning material</Button>}
          />
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "materials", label: `Materials (${d.materials.length})` },
              { id: "topics", label: `Topics (${d.topics.length})` },
              { id: "students", label: `Students (${d.students.length})` },
            ]}
          />
          <div className="mb-3"><ErrorBox message={error} /></div>

          {tab === "materials" && (
            <Card>
              {d.materials.length === 0 ? (
                <Empty title="No learning materials yet" hint="Add notes, a link or upload a PDF. Materials can also be used to generate AI questions." />
              ) : (
                <Table head={["Title", "Type", "Topic", "Added", ""]}>
                  {d.materials.map((m: any) => (
                    <tr key={m.id}>
                      <Td className="font-medium text-slate-900">{m.title}</Td>
                      <Td>{m.kind === "text" ? <Badge color="blue">Notes</Badge> : m.kind === "link" ? <Badge color="violet">Link</Badge> : <Badge color="green">File</Badge>}</Td>
                      <Td>{m.topic ?? "-"}</Td>
                      <Td>{formatDate(m.createdAt)}</Td>
                      <Td>
                        <div className="flex justify-end gap-1.5">
                          {m.kind === "text" && <Button size="sm" variant="secondary" onClick={() => setViewing(m)}>View</Button>}
                          {m.kind === "link" && <a href={m.url} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary">Open link</Button></a>}
                          {m.kind === "file" && <a href={`/api/materials/${m.id}/file`} target="_blank" rel="noreferrer"><Button size="sm" variant="secondary">Open file</Button></a>}
                          <Button size="sm" variant="danger" onClick={() => confirm(`Delete "${m.title}"?`) && run(() => api(`/api/instructor/materials/${m.id}`, { method: "DELETE" }))}>Delete</Button>
                        </div>
                      </Td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
          )}

          {tab === "topics" && (
            <Card>
              <CardHeader title="Topics" sub="Questions, performance analysis and recommendations are grouped by topic." />
              <form
                className="flex gap-2 border-b border-slate-100 p-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(async () => {
                    await api(`/api/instructor/courses/${id}/topics`, { json: { name: topicName } });
                    setTopicName("");
                  });
                }}
              >
                <Input required placeholder="New topic name" value={topicName} onChange={(e) => setTopicName(e.target.value)} aria-label="New topic name" />
                <Button type="submit">Add topic</Button>
              </form>
              {d.topics.length === 0 ? (
                <Empty title="No topics yet" />
              ) : (
                <Table head={["Topic", "Approved questions", "Materials", ""]}>
                  {d.topics.map((t: any) => (
                    <tr key={t.id}>
                      <Td className="font-medium text-slate-900">{t.name}</Td>
                      <Td className="tabular-nums">{t.questions}</Td>
                      <Td className="tabular-nums">{t.materials}</Td>
                      <Td>
                        <div className="flex justify-end">
                          <Button size="sm" variant="danger" onClick={() => confirm(`Delete topic "${t.name}"?`) && run(() => api(`/api/instructor/topics/${t.id}`, { method: "DELETE" }))}>Delete</Button>
                        </div>
                      </Td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
          )}

          {tab === "students" && (
            <Card>
              <CardHeader title="Enrolled students" sub="Enrolment is managed by the admin." />
              {d.students.length === 0 ? (
                <Empty title="No students enrolled" />
              ) : (
                <Table head={["Student", "Roll no", "Email", "Tests taken", "Passed", "Average", "Best", "Last submission"]}>
                  {d.students.map((s: any) => (
                    <tr key={s.id}>
                      <Td className="font-medium text-slate-900">{s.name}</Td>
                      <Td>{s.rollNo ?? "-"}</Td>
                      <Td>{s.email}</Td>
                      <Td className="tabular-nums">{s.attempts}</Td>
                      <Td className="tabular-nums">{s.attempts ? `${s.passed} of ${s.attempts}` : "-"}</Td>
                      <Td><Percent value={s.avgPercent} /></Td>
                      <Td><Percent value={s.bestPercent} /></Td>
                      <Td className="whitespace-nowrap">{formatDate(s.lastSubmittedAt)}</Td>
                    </tr>
                  ))}
                </Table>
              )}
            </Card>
          )}

          {adding && <MaterialForm courseId={id} topics={d.topics} onClose={() => setAdding(false)} onSaved={() => { setAdding(false); setTab("materials"); state.reload(); }} />}
          {viewing && (
            <Modal title={viewing.title} onClose={() => setViewing(null)} wide>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{viewing.content}</p>
            </Modal>
          )}
        </>
      )}
    </Loader>
  );
}

function MaterialForm({ courseId, topics, onClose, onSaved }: { courseId: string; topics: any[]; onClose: () => void; onSaved: () => void }) {
  const [kind, setKind] = useState("text");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(`/api/instructor/courses/${courseId}/materials`, { form: new FormData(e.currentTarget) });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <Modal title="Add learning material" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Title"><Input name="title" required /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type">
            <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="text">Notes (typed text)</option>
              <option value="file">File upload</option>
              <option value="link">Link</option>
            </Select>
          </Field>
          <Field label="Topic">
            <Select name="topicId" defaultValue="">
              <option value="">No specific topic</option>
              {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </Field>
        </div>
        {kind === "text" && <Field label="Content"><Textarea name="content" rows={8} required placeholder="Paste or type the notes here" /></Field>}
        {kind === "link" && <Field label="Link"><Input name="url" type="url" required placeholder="https://" /></Field>}
        {kind === "file" && (
          <Field label="File" hint="PDF, TXT, MD, PNG, JPG, DOCX or PPTX, up to 3 MB.">
            <input name="file" type="file" required accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.docx,.pptx" className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-indigo-700" />
          </Field>
        )}
        <ErrorBox message={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Add material"}</Button>
        </div>
      </form>
    </Modal>
  );
}
