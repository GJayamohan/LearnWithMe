"use client";
// Charts (Recharts). Data always comes from the API, i.e. from database records.
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const colorFor = (percent: number) => (percent < 50 ? "#dc2626" : percent < 70 ? "#d97706" : "#059669");

/** Horizontal bars: one per topic, coloured by score, with the 50% line marked. */
export function TopicChart({ data }: { data: { topic: string; percent: number; courseCode?: string }[] }) {
  const rows = data.map((d) => ({ ...d, label: d.courseCode ? `${d.courseCode} · ${d.topic}` : d.topic }));
  return (
    <div style={{ height: Math.max(160, rows.length * 38 + 40) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 28, bottom: 4, left: 4 }}>
          <CartesianGrid horizontal={false} stroke="#e2e8f0" />
          <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="label" width={170} tick={{ fontSize: 12, fill: "#334155" }} axisLine={false} tickLine={false} />
          <Tooltip formatter={(v) => [`${v}%`, "Score"]} cursor={{ fill: "#f1f5f9" }} />
          <ReferenceLine x={50} stroke="#94a3b8" strokeDasharray="4 4" />
          <Bar dataKey="percent" radius={[0, 4, 4, 0]} barSize={16} isAnimationActive={false}>
            {rows.map((r, i) => (
              <Cell key={i} fill={colorFor(r.percent)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Score trend over time. */
export function TrendChart({ data }: { data: { label: string; percent: number }[] }) {
  return (
    <div style={{ height: 220 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 4, left: -12 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} interval={0} />
          <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
          <Tooltip formatter={(v) => [`${v}%`, "Score"]} />
          <ReferenceLine y={50} stroke="#94a3b8" strokeDasharray="4 4" />
          <Line type="monotone" dataKey="percent" stroke="#4f46e5" strokeWidth={2} dot={{ r: 4, fill: "#4f46e5" }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Vertical bars for comparing assessments. */
export function AssessmentChart({ data }: { data: { label: string; percent: number }[] }) {
  return (
    <div style={{ height: 240 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 4, left: -12 }}>
          <CartesianGrid vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} interval={0} />
          <YAxis domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
          <Tooltip formatter={(v) => [`${v}%`, "Average score"]} cursor={{ fill: "#f1f5f9" }} />
          <Bar dataKey="percent" fill="#4f46e5" radius={[4, 4, 0, 0]} barSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
