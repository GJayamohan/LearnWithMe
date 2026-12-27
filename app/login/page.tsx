"use client";
import { useState } from "react";
import { api, Button, ErrorBox, Field, Input } from "@/components/ui";
import { Logo } from "@/components/Shell";

// Fictional demo accounts created by the seed script (see README).
const DEMO = [
  { role: "Admin", note: "Manage users and courses", email: "admin@studylab.test", password: "Admin@123" },
  { role: "Instructor", note: "Materials, AI questions, assessments", email: "instructor@studylab.test", password: "Instructor@123" },
  { role: "Student", note: "Learn, take tests, track progress", email: "student@studylab.test", password: "Student@123" },
];

const FEATURES = [
  ["AI-generated assessments", "Create MCQ questions from a topic, a difficulty level or your own learning material, then review and approve them."],
  ["Timed tests, graded instantly", "Server-side timers that survive a refresh, one submission per student and automatic grading."],
  ["Analytics and recommendations", "Topic-wise performance for every student, with personalised study recommendations below 50%."],
];

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function login(e: string, p: string) {
    setBusy(true);
    setError("");
    try {
      const { user } = await api("/api/auth/login", { json: { email: e, password: p } });
      window.location.href = `/${user.role}`; // full reload so the proxy sees the new cookie
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* brand panel */}
      <div className="relative hidden overflow-hidden bg-slate-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-indigo-600/40 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-violet-600/30 blur-3xl" />
        <div className="relative"><Logo light /></div>
        <div className="relative max-w-md">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">Teach, assess and understand how every student is learning.</h1>
          <ul className="mt-8 space-y-5">
            {FEATURES.map(([title, text]) => (
              <li key={title} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-500/30 text-indigo-200">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                </span>
                <span>
                  <span className="block text-sm font-semibold">{title}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-slate-300">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-400">Student Learning and Performance Analytics Platform</p>
      </div>

      {/* form */}
      <div className="flex items-center justify-center bg-white px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Welcome back</h2>
          <p className="mt-1 text-sm text-slate-500">Log in to continue to your dashboard.</p>
          <form
            className="mt-6 space-y-4"
            onSubmit={(ev) => {
              ev.preventDefault();
              login(email, password);
            }}
          >
            <Field label="Email">
              <Input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </Field>
            <Field label="Password">
              <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <ErrorBox message={error} />
            <Button type="submit" disabled={busy} className="w-full !py-2.5">{busy ? "Logging in..." : "Log in"}</Button>
          </form>

          <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            or use a demo account
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="space-y-2">
            {DEMO.map((d) => (
              <button
                key={d.role}
                disabled={busy}
                onClick={() => login(d.email, d.password)}
                className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/60 disabled:opacity-50"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">{d.role} <span className="font-normal text-slate-500">· {d.note}</span></span>
                  <span className="block truncate font-mono text-xs text-slate-500">{d.email} / {d.password}</span>
                </span>
                <span className="text-sm font-medium text-indigo-700 group-hover:translate-x-0.5">→</span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-400">Demo accounts are fictional test users.</p>
        </div>
      </div>
    </div>
  );
}
