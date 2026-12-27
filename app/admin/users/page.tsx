"use client";
import { useState } from "react";
import {
  api, Badge, Button, Card, Empty, ErrorBox, Field, formatDate, Input, Loader, Modal, PageHeader, Percent, Select, Table, Td, useDebounced, useFetch,
} from "@/components/ui";

type User = { id: number; name: string; email: string; role: string; rollNo: string | null; active: boolean; enrolledCourses: number; taughtCourses: number; attempts: number; avgPercent: number | null; createdAt: string };

export default function UsersPage() {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const search = useDebounced(q);
  const state = useFetch<{ users: User[] }>(`/api/admin/users?q=${encodeURIComponent(search)}&role=${role}`);
  const [editing, setEditing] = useState<Partial<User> | null>(null);
  const [error, setError] = useState("");

  async function remove(u: User) {
    if (!confirm(`Delete ${u.name}? Their enrolments and results will be removed too.`)) return;
    setError("");
    try {
      await api(`/api/admin/users/${u.id}`, { method: "DELETE" });
      state.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function toggle(u: User) {
    setError("");
    try {
      await api(`/api/admin/users/${u.id}`, { method: "PATCH", json: { active: !u.active } });
      state.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <>
      <PageHeader
        title="Users"
        sub="Manage students, instructors and admins."
        action={<Button onClick={() => setEditing({ role: role || "student" })}>Add user</Button>}
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_200px]">
        <Input placeholder="Search by name, email or roll number" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" />
        <Select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role">
          <option value="">All roles</option>
          <option value="student">Students</option>
          <option value="instructor">Instructors</option>
          <option value="admin">Admins</option>
        </Select>
      </div>
      <div className="mb-3"><ErrorBox message={error} /></div>
      <Card>
        <Loader state={state}>
          {(d) =>
            d.users.length === 0 ? (
              <Empty title="No users match your search" />
            ) : (
              <Table head={["Name", "Email", "Role", "Roll no", "Courses", "Tests taken", "Avg score", "Joined", "Status", ""]}>
                {d.users.map((u) => (
                  <tr key={u.id}>
                    <Td className="font-medium text-slate-900">{u.name}</Td>
                    <Td>{u.email}</Td>
                    <Td><Badge color={u.role === "admin" ? "violet" : u.role === "instructor" ? "blue" : "gray"}><span className="capitalize">{u.role}</span></Badge></Td>
                    <Td>{u.rollNo ?? "-"}</Td>
                    <Td className="tabular-nums">{u.role === "student" ? u.enrolledCourses : u.role === "instructor" ? u.taughtCourses : "-"}</Td>
                    <Td className="tabular-nums">{u.role === "student" ? u.attempts : "-"}</Td>
                    <Td>{u.role === "student" ? <Percent value={u.avgPercent} /> : "-"}</Td>
                    <Td className="whitespace-nowrap">{formatDate(u.createdAt)}</Td>
                    <Td>{u.active ? <Badge color="green">Active</Badge> : <Badge color="red">Deactivated</Badge>}</Td>
                    <Td>
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="secondary" onClick={() => setEditing(u)}>Edit</Button>
                        <Button size="sm" variant="secondary" onClick={() => toggle(u)}>{u.active ? "Deactivate" : "Activate"}</Button>
                        <Button size="sm" variant="danger" onClick={() => remove(u)}>Delete</Button>
                      </div>
                    </Td>
                  </tr>
                ))}
              </Table>
            )
          }
        </Loader>
      </Card>
      {editing && (
        <UserForm
          user={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            state.reload();
          }}
        />
      )}
    </>
  );
}

function UserForm({ user, onClose, onSaved }: { user: Partial<User>; onClose: () => void; onSaved: () => void }) {
  const isNew = !user.id;
  const [form, setForm] = useState({ name: user.name ?? "", email: user.email ?? "", role: user.role ?? "student", rollNo: user.rollNo ?? "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (isNew) await api("/api/admin/users", { json: form });
      else await api(`/api/admin/users/${user.id}`, { method: "PATCH", json: { ...form, password: form.password || undefined } });
      onSaved();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal title={isNew ? "Add user" : `Edit ${user.name}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Full name"><Input required value={form.name} onChange={(e) => set("name", e.target.value)} /></Field>
        <Field label="Email"><Input required type="email" value={form.email} onChange={(e) => set("email", e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Role" hint={isNew ? undefined : "The role cannot be changed after creation."}>
            <Select value={form.role} disabled={!isNew} onChange={(e) => set("role", e.target.value)}>
              <option value="student">Student</option>
              <option value="instructor">Instructor</option>
              <option value="admin">Admin</option>
            </Select>
          </Field>
          {form.role === "student" && (
            <Field label="Roll number"><Input value={form.rollNo} onChange={(e) => set("rollNo", e.target.value)} /></Field>
          )}
        </div>
        <Field label={isNew ? "Password" : "New password"} hint={isNew ? "At least 6 characters." : "Leave blank to keep the current password."}>
          <Input type="password" autoComplete="new-password" required={isNew} minLength={6} value={form.password} onChange={(e) => set("password", e.target.value)} />
        </Field>
        <ErrorBox message={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? "Saving..." : isNew ? "Add user" : "Save changes"}</Button>
        </div>
      </form>
    </Modal>
  );
}
