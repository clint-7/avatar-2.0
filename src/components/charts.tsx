"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const tooltipStyle = {
  backgroundColor: "#161724",
  border: "1px solid rgba(139,92,246,0.3)",
  borderRadius: 12,
  fontSize: 12,
  color: "#f5f3ff",
};

export function XpAreaChart({ data }: { data: { date: string; xp: number }[] }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="xpFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.55} />
              <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: "#9fa1ba", fontSize: 10 }}
            tickFormatter={(v: string) => v.slice(5)}
            axisLine={false}
            tickLine={false}
          />
          <YAxis tick={{ fill: "#9fa1ba", fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `Date: ${v}`} formatter={(value) => [`${value} XP`, "Verified XP"]} />
          <Area type="monotone" dataKey="xp" stroke="#a78bfa" strokeWidth={2} fill="url(#xpFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryBarChart({ data }: { data: { category: string; xp: number; accent: string }[] }) {
  return (
    <div style={{ height: Math.max(160, data.length * 42) }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
          <XAxis type="number" tick={{ fill: "#9fa1ba", fontSize: 10 }} axisLine={false} tickLine={false} allowDecimals={false} />
          <YAxis
            type="category"
            dataKey="category"
            width={130}
            tick={{ fill: "#cfd0e0", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value} XP`, "XP"]} cursor={{ fill: "rgba(139,92,246,0.08)" }} />
          <Bar dataKey="xp" radius={[0, 8, 8, 0]} barSize={16}>
            {data.map((entry, index) => (
              <Cell key={index} fill={entry.accent} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SkillRadarChart({ data }: { data: { name: string; level: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="72%">
          <PolarGrid stroke="rgba(255,255,255,0.08)" />
          <PolarAngleAxis dataKey="name" tick={{ fill: "#cfd0e0", fontSize: 11 }} />
          <Radar dataKey="level" stroke="#a78bfa" fill="#8b5cf6" fillOpacity={0.35} strokeWidth={2} />
          <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`Level ${value}`, "Skill level"]} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
