"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatINR } from "@/lib/money";

const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444", "#06b6d4", "#8b5cf6", "#94a3b8"];

export default function CategoryDonut({ items, totalPaise }) {
  const top = items.slice(0, 6).map((i) => ({ name: i.name, value: i.totalPaise }));
  const rest = items.slice(6).reduce((sum, i) => sum + i.totalPaise, 0);
  const slices = rest > 0 ? [...top, { name: "Everything else", value: rest }] : top;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div
        className="h-44 w-44 shrink-0"
        role="img"
        aria-label={`Spending by category. ${slices.map((s) => `${s.name} ${formatINR(s.value)}`).join("; ")}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={slices} dataKey="value" nameKey="name" innerRadius="60%" outerRadius="100%" paddingAngle={2} stroke="none">
              {slices.map((s, i) => (
                <Cell key={s.name} fill={COLORS[i]} />
              ))}
            </Pie>
            <Tooltip formatter={(value) => formatINR(Math.round(value))} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <ul className="w-full space-y-2 text-sm">
        {slices.map((s, i) => (
          <li key={s.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: COLORS[i] }} />
            <span className="flex-1 truncate">{s.name}</span>
            <span className="font-medium">{formatINR(s.value)}</span>
            <span className="w-9 text-right text-xs text-slate-500">
              {totalPaise > 0 ? Math.round((s.value * 100) / totalPaise) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}