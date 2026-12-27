"use client";
// App frame shared by all three roles: sidebar navigation, top bar, logout,
// and the floating AI assistant.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import ChatWidget from "./ChatWidget";
import { api } from "./ui";

type Role = "admin" | "instructor" | "student";

// icon = SVG path data (24x24, stroke)
const ICONS: Record<string, string> = {
  home: "M3 11.5 12 4l9 7.5M5 10v9a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1v-9",
  users: "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM21 19v-1a4 4 0 0 0-3-3.87M15.5 3.13a3.5 3.5 0 0 1 0 6.75",
  book: "M4 19V5a2 2 0 0 1 2-2h13v14H6a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h13M9 8h6M9 12h4",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
  clipboard: "M9 4h6a1 1 0 0 1 1 1v1H8V5a1 1 0 0 1 1-1zM8 5H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M9 12l2 2 4-4",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.500 1-2A6 6 0 0 0 12 3z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0",
  shield: "M12 3l7 3v6c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6zM9 12l2 2 4-4",
  logout: "M15 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3M10 16l4-4-4-4M14 12H4",
};

const NAV: Record<Role, { href: string; label: string; icon: string }[]> = {
  admin: [
    { href: "/admin", label: "Dashboard", icon: "home" },
    { href: "/admin/users", label: "Users", icon: "users" },
    { href: "/admin/courses", label: "Courses", icon: "book" },
    { href: "/admin/integrity", label: "Integrity", icon: "shield" },
    { href: "/admin/profile", label: "My profile", icon: "user" },
  ],
  instructor: [
    { href: "/instructor", label: "Dashboard", icon: "home" },
    { href: "/instructor/courses", label: "Courses & materials", icon: "book" },
    { href: "/instructor/questions", label: "Question bank & AI", icon: "spark" },
    { href: "/instructor/assessments", label: "Assessments", icon: "clipboard" },
    { href: "/instructor/reports", label: "Reports", icon: "chart" },
    { href: "/instructor/integrity", label: "Integrity", icon: "shield" },
    { href: "/instructor/profile", label: "My profile", icon: "user" },
  ],
  student: [
    { href: "/student", label: "Dashboard", icon: "home" },
    { href: "/student/courses", label: "My courses", icon: "book" },
    { href: "/student/assessments", label: "Assessments", icon: "clipboard" },
    { href: "/student/performance", label: "Performance", icon: "chart" },
    { href: "/student/recommendations", label: "Recommendations", icon: "bulb" },
    { href: "/student/profile", label: "My profile", icon: "user" },
  ],
};

function NavIcon({ name }: { name: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

export function Logo({ light }: { light?: boolean }) {
  return (
    <span className={"flex items-center gap-2.5 font-semibold tracking-tight " + (light ? "text-white" : "text-slate-900")}>
      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-900/30">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19V5a2 2 0 0 1 2-2h13v14H6a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h13" /><path d="M9 8h6M9 12h4" /></svg>
      </span>
      Learn with me
    </span>
  );
}

function initials(name: string) {
  return name.replace(/^(Dr\.|Prof\.)\s*/i, "").split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

export default function Shell({ role, children }: { role: Role; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);

  useEffect(() => {
    api("/api/auth/me").then((d) => setUser(d.user)).catch(() => {});
  }, []);
  useEffect(() => setOpen(false), [pathname]); // close the mobile menu after navigating

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.location.href = "/login";
  }

  const isActive = (href: string) => (href === `/${role}` ? pathname === href : pathname.startsWith(href));
  const current = NAV[role].filter((n) => isActive(n.href)).pop();
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  // no assistant while a test is running
  const showChat = !pathname.startsWith("/student/attempt") && !pathname.startsWith("/student/start");

  const nav = (
    <nav className="flex flex-col gap-1 p-3">
      <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Menu</p>
      {NAV[role].map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(item.href) ? "page" : undefined}
          className={
            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors " +
            (isActive(item.href)
              ? "bg-indigo-600 text-white shadow-sm shadow-indigo-950/40"
              : "text-slate-300 hover:bg-white/5 hover:text-white")
          }
        >
          <NavIcon name={item.icon} />
          {item.label}
        </Link>
      ))}
    </nav>
  );

  const avatar = (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-semibold text-white">
      {user ? initials(user.name) : ""}
    </span>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* sidebar (desktop) */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-slate-900 lg:flex">
        <div className="px-5 py-5"><Logo light /></div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        <div className="m-3 rounded-2xl bg-white/5 p-3">
          <div className="flex items-center gap-3">
            {avatar}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{user?.name ?? " "}</p>
              <p className="truncate text-xs capitalize text-slate-400">{role}</p>
            </div>
          </div>
          <button onClick={logout} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/15">
            <NavIcon name="logout" /> Log out
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* top bar (desktop) */}
        <header className="sticky top-0 z-20 hidden items-center justify-between border-b border-slate-200/80 bg-white/80 px-8 py-3 backdrop-blur lg:flex">
          <div>
            <p className="text-sm font-semibold text-slate-900">{current?.label ?? "Learn with me"}</p>
            <p className="text-xs text-slate-500">{today}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium capitalize text-indigo-700">{role}</span>
            <Link href={`/${role}/profile`} className="flex items-center gap-2 rounded-full py-0.5 pl-0.5 pr-3 hover:bg-slate-100" aria-label="My profile">
              {avatar}
              <span className="max-w-[160px] truncate text-sm font-medium text-slate-700">{user?.name}</span>
            </Link>
          </div>
        </header>

        {/* top bar (mobile) */}
        <header className="sticky top-0 z-30 flex items-center justify-between bg-slate-900 px-4 py-3 lg:hidden">
          <Logo light />
          <button onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open} className="rounded-md p-1.5 text-slate-200 hover:bg-white/10">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
        </header>
        {open && (
          <div className="sticky top-[56px] z-20 bg-slate-900 shadow-lg lg:hidden">
            {nav}
            <div className="flex items-center justify-between border-t border-white/10 px-5 py-3">
              <span className="truncate text-sm text-slate-200">{user?.name} <span className="capitalize text-slate-400">({role})</span></span>
              <button onClick={logout} className="text-sm font-medium text-indigo-300">Log out</button>
            </div>
          </div>
        )}

        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      {showChat && <ChatWidget role={role} name={user?.name ?? ""} />}
    </div>
  );
}
