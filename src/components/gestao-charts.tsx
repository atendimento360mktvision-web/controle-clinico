"use client";

import { Bar, BarChart, CartesianGrid, Funnel, FunnelChart, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function FunnelPair({ finance, business }: { finance: { name: string; value: number }[]; business: { name: string; value: number }[] }) {
  return (
    <div className="funnel-grid">
      <article className="funnel-card">
        <FunnelChart width={320} height={220}>
          <Tooltip />
          <Funnel dataKey="value" data={finance} isAnimationActive={false}>
            <LabelList dataKey="name" position="right" />
          </Funnel>
        </FunnelChart>
      </article>
      <article className="funnel-card">
        <FunnelChart width={320} height={220}>
          <Tooltip />
          <Funnel dataKey="value" data={business} isAnimationActive={false}>
            <LabelList dataKey="name" position="right" />
          </Funnel>
        </FunnelChart>
      </article>
    </div>
  );
}

export function MonthLine({ points }: { points: { dia: string; novos: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={points}>
        <CartesianGrid stroke="#e6e8ee" />
        <XAxis dataKey="dia" tick={{ fontSize: 11 }} />
        <YAxis allowDecimals={false} width={28} />
        <Tooltip />
        <Line type="monotone" dataKey="novos" name="Novos Pacientes" stroke="#2267B8" strokeWidth={1.5} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function YearBars({ rows }: { rows: { ano: string; novos: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={rows}>
        <CartesianGrid stroke="#e6e8ee" />
        <XAxis dataKey="ano" />
        <YAxis allowDecimals={false} width={28} />
        <Tooltip />
        <Bar dataKey="novos" name="Novos clientes" fill="#2267B8" />
      </BarChart>
    </ResponsiveContainer>
  );
}
