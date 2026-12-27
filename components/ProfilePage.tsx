"use client";
/* eslint-disable @typescript-eslint/no-explicit-any */
// "My profile" page, shared by all three roles.
import { useState } from "react";
import { api, Button, Card, CardHeader, Empty, ErrorBox, Field, formatDate, Input, Loader, Notice, PageHeader, Table, Td, useFetch } from "./ui";

export default function ProfilePage() {
  const state = useFetch<any>("/api/auth/profile");
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => { setDone(false); setForm((f) => ({ ...f, [k]: v })); };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (form.newPassword !== form.confirm) return setError("The two new passwords do not match.");
    setBusy(true);
    try {
      await api("/api/auth/password", { json: form });
      setDone(true);
      setForm({ currentPassword: "", newPassword: "", confirm: "" });
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <>
      <PageHeader title="My profile" sub="Your account details and password." />
      <Loader state={state}>
        {(d) => {
          const u = d.user;
          const initials = u.name.replace(/^(Dr\.|Prof\.)\s*/i, "").split(/\s+/).map((p: string) => p[0]).slice(0, 2).join("").toUpperCase();
          return (
            <div className="grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
              <Card className="overflow-hidden">
                <div className="h-20 bg-gradient-to-r from-indigo-600 to-violet-600" />
                <div className="px-5 pb-5">
                  <div className="-mt-9 flex h-[72px] w-[72px] items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-br from-indigo-500 to-violet-600 text-xl font-semibold text-white">{initials}</div>
                  <h2 className="mt-3 text-lg font-semibold text-slate-900">{u.name}</h2>
                  <p className="text-sm capitalize text-slate-500">{u.role}</p>
                  <dl className="mt-4 divide-y divide-slate-100 text-sm">
                    {[
                      ["Email", u.email],
                      ...(u.role === "student" ? [["Roll number", u.rollNo ?? "-"]] : []),
                      ["Member since", formatDate(u.createdAt)],
                      ...(u.role !== "admin" ? [[u.role === "student" ? "Enrolled courses" : "Courses taught", d.courses.length]] : []),
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-4 py-2.5">
                        <dt className="text-slate-500">{k}</dt>
                        <dd className="min-w-0 truncate font-medium text-slate-900">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </Card>

              <Card>
                <CardHeader title="Change password" />
                <form onSubmit={save} className="space-y-4 p-5">
                  <Field label="Current password"><Input type="password" autoComplete="current-password" required value={form.currentPassword} onChange={(e) => set("currentPassword", e.target.value)} /></Field>
                  <Field label="New password" hint="At least 6 characters."><Input type="password" autoComplete="new-password" required minLength={6} value={form.newPassword} onChange={(e) => set("newPassword", e.target.value)} /></Field>
                  <Field label="Repeat new password"><Input type="password" autoComplete="new-password" required minLength={6} value={form.confirm} onChange={(e) => set("confirm", e.target.value)} /></Field>
                  <ErrorBox message={error} />
                  {done && <Notice color="green">Your password has been changed.</Notice>}
                  <div className="flex justify-end"><Button type="submit" disabled={busy}>{busy ? "Saving..." : "Change password"}</Button></div>
                </form>
              </Card>

              {u.role !== "admin" && (
                <Card className="lg:col-span-2">
                  <CardHeader title={u.role === "student" ? "Enrolled courses" : "Courses taught"} />
                  {d.courses.length === 0 ? (
                    <Empty title="No courses yet" />
                  ) : u.role === "student" ? (
                    <Table head={["Code", "Course", "Instructor", "Enrolled on"]}>
                      {d.courses.map((c: any) => (
                        <tr key={c.id}><Td className="font-medium text-slate-900">{c.code}</Td><Td>{c.title}</Td><Td>{c.instructor ?? "-"}</Td><Td>{formatDate(c.since)}</Td></tr>
                      ))}
                    </Table>
                  ) : (
                    <Table head={["Code", "Course", "Students"]}>
                      {d.courses.map((c: any) => (
                        <tr key={c.id}><Td className="font-medium text-slate-900">{c.code}</Td><Td>{c.title}</Td><Td className="tabular-nums">{c.students}</Td></tr>
                      ))}
                    </Table>
                  )}
                </Card>
              )}
            </div>
          );
        }}
      </Loader>
    </>
  );
}
