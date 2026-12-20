"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatINR } from "@/lib/money";

const axisMoney = (v) => formatINR(Math.round(v), { compact: true });

export default function IncomeExpenseChart({ data }) {
  const chartData = data.map((d) => ({
    label: d.label,
    Income: d.income,
    Spending: Math.max(0, d.netSpending),
  }));

  if (chartData.every((d) => d.Income === 0 && d.Spending === 0)) {
    return <p className="py-16 text-center text-sm text-slate-500">No income or spending recorded in these months yet.</p>;
  }

  const summary = data
    .map((d) => `${d.label}: income ${formatINR(d.income)}, spending ${formatINR(Math.max(0, d.netSpending))}`)
    .join("; ");

  return (
    <div className="h-64 w-full" role="img" aria-label={`Income and spending by month. ${summary}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis tickFormatter={axisMoney} tickLine={false} axisLine={false} fontSize={12} width={56} />
          <Tooltip formatter={(value) => formatINR(Math.round(value))} cursor={{ fill: "#f1f5f9" }} />
          <Legend iconType="circle" />
          <Bar dataKey="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
          <Bar dataKey="Spending" fill="#6366f1" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}