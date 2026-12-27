"use client";
import { useEffect, useState } from "react";
import {
  api, Badge, Button, Card, Empty, ErrorBox, Field, Input, Loader, Modal, PageHeader, Percent, Select, Spinner, Table, Td, Textarea, useDebounced, useFetch,
} from "@/components/ui";

type Course = { id: number; code: string; title: string; description: string; instructorId: number | null; instructorName: string | null; students: number; assessments: number; materials: number; questions: number; avgPercent: number | null };
type Data = { courses: Course[]; instructors: { id: number; name: string }[] };

export default function CoursesPage() {
  const [q, setQ] = useState("");
  const [instructorId, setInstructorId] = useState("");
  const search = useDebounced(q);
  const state = useFetch<Data>(`/api/admin/courses?q=${encodeURIComponent(search)}&instructorId=${instructorId}`);
  const [editing, setEditing] = useState<Partial<Course> | null>(null);
  const [enrolling, setEnrolling] = useState<Course | null>(null);
  const [error, setError] = useState("");

  async function remove(c: Course) {
    if (!confirm(`Delete ${c.code}? Its materials, questions, assessments and results will be removed.`)) return;
    try {
      await api(`/api/admin/courses/${c.id}`, { method: "DELETE" });
      state.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <>
      <PageHeader title="Courses" sub="Create courses, assign instructors and enrol students." action={<Button onClick={() => setEditing({})}>Add course</Button>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_240px]">
        <Input placeholder="Search by course code or title" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search courses" />
        <Select value={instructorId} onChange={(e) => setInstructorId(e.target.value)} aria-label="Filter by instructor">
          <option value="">All instructors</option>
          {state.data?.instructors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </Select>
      </div>
      <div className="mb-3"><ErrorBox message={error} /></div>
      <Card>
        <Loader state={state}>
          {(d) =>
            d.courses.length === 0 ? (
              <Empty title="No courses found" hint="Add a course to get started." />
            ) : (
              <Table head={["Code", "Title", "Instructor", "Students", "Materials", "Questions", "Assessments", "Avg score", ""]}>
                {d.courses.map((c) => (
                  <tr key={c.id}>
                    <Td className="font-medium text-slate-900">{c.code}</Td>
                    <Td>{c.title}</Td>
                    <Td>{c.instructorName ?? <Badge color="amber">Unassigned</Badge>}</Td>
                    <Td className="tabular-nums">{c.students}</Td>
                    <Td className="tabular-nums">{c.materials}</Td>
                    <Td className="tabular-nums">{c.questions}</Td>
                    <Td className="tabular-nums">{c.assessments}</Td>
                    <Td><Percent value={c.avgPercent} /></Td>
                    <Td>
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" onClick={() => setEnrolling(c)}>Enrol students</Button>
                        <Button size="sm" variant="secondary" onClick={() => setEditing(c)}>Edit</Button>
                        <Button size="sm" variant="danger" onClick={() => remove(c)}>Delete</Button>
                      </div>
                    </Td>
                  </tr>
                ))}
              </Table>
            )
          }
        </Loader>
      </Card>
      {editing && state.data && (
        <CourseForm course={editing} instructors={state.data.instructors} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); state.reload(); }} />
      )}
      {enrolling && <EnrolModal course={enrolling} onClose={() => setEnrolling(null)} onSaved={() => { setEnrolling(null); state.reload(); }} />}
    </>
  );
}

function CourseForm({ course, instructors, onClose, onSaved }: { course: Partial<Course>; instructors: Data["instructors"]; onClose: () => void; onSaved: () => void }) {
  const isNew = !course.id;
  const [form, setForm] = useState({ code: course.code ?? "", title: course.title ?? "", description: course.description ?? "", instructorId: course.instructorId ? String(course.instructorId) : "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (isNew) await api("/api/admin/courses", { json: form });
      else await api(`/api/admin/courses/${course.id}`, { method: "PATCH", json: form });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  return (
    <Modal title={isNew ? "Add course" : `Edit ${course.code}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
          <Field label="Code"><Input required value={form.code} onChange={(e) => set("code", e.target.value)} placeholder="CS101" /></Field>
          <Field label="Title"><Input required value={form.title} onChange={(e) => set("title", e.target.value)} /></Field>
        </div>
        <Field label="Description"><Textarea rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="Instructor">
          <Select value={form.instructorId} onChange={(e) => set("instructorId", e.target.value)}>
            <option value="">Unassigned</option>
            {instructors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </Select>
        </Field>
        <ErrorBox message={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? "Saving..." : isNew ? "Add course" : "Save changes"}</Button>
        </div>
      </form>
    </Modal>
  );
}

function EnrolModal({ course, onClose, onSaved }: { course: Course; onClose: () => void; onSaved: () => void }) {
  const state = useFetch<{ students: { id: number; name: string; email: string; rollNo: string | null; enrolled: boolean }[] }>(`/api/admin/courses/${course.id}/enrollments`);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [q, setQ] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (state.data) setSelected(new Set(state.data.students.filter((s) => s.enrolled).map((s) => s.id)));
  }, [state.data]);

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  async function save() {
    setBusy(true);
    setError("");
    try {
      await api(`/api/admin/courses/${course.id}/enrollments`, { method: "PUT", json: { studentIds: [...selected] } });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const list = state.data?.students.filter((s) => (s.name + s.email + (s.rollNo ?? "")).toLowerCase().includes(q.toLowerCase())) ?? [];
  return (
    <Modal title={`Enrol students in ${course.code}`} onClose={onClose}>
      {!state.data ? (
        <Spinner />
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-500">Students can only see courses they are enrolled in. {selected.size} selected.</p>
          <Input placeholder="Search students" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search students" />
          <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
            {list.map((s) => (
              <label key={s.id} className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-slate-50">
                <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={selected.has(s.id)} onChange={() => toggle(s.id)} />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-slate-900">{s.name}</span>
                  <span className="block truncate text-xs text-slate-500">{s.rollNo ?? "No roll no"} · {s.email}</span>
                </span>
              </label>
            ))}
            {list.length === 0 && <Empty title="No students found" />}
          </div>
          <ErrorBox message={error} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button onClick={save} disabled={busy}>{busy ? "Saving..." : "Save enrolments"}</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
