"use client";

import { PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip, Legend } from "recharts";

export function CompareRadar({ data }: { data: { name: string; a: number; b: number }[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data} outerRadius="70%">
          <PolarGrid stroke="rgba(255,255,255,0.08)" />
          <PolarAngleAxis dataKey="name" tick={{ fill: "#cfd0e0", fontSize: 11 }} />
          <Radar name="A" dataKey="a" stroke="#a78bfa" fill="#8b5cf6" fillOpacity={0.3} strokeWidth={2} />
          <Radar name="B" dataKey="b" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.18} strokeWidth={2} />
          <Tooltip
            contentStyle={{ backgroundColor: "#161724", border: "1px solid rgba(139,92,246,0.3)", borderRadius: 12, fontSize: 12 }}
            formatter={(value) => [`Level ${value}`, "Skill level"]}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
