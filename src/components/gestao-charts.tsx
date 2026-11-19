"use client";

import { Bar, BarChart, CartesianGrid, Cell, Funnel, FunnelChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const FUNNEL_COLORS = ["#2267B8", "#3BAC4D", "#67AAF9", "#E39B3B", "#8B5CF6", "#0B244C"];

function paint(rows: { name: string; value: number }[]) {
  return rows.map((row, index) => ({ ...row, fill: FUNNEL_COLORS[index % FUNNEL_COLORS.length] }));
}

export function FunnelPair({ finance, business }: { finance: { name: string; value: number }[]; business: { name: string; value: number }[] }) {
  return (
    <div className="funnel-grid">
      <article className="funnel-card">
        <FunnelChart width={280} height={220}>
          <Tooltip />
          <Funnel dataKey="value" data={paint(finance)} isAnimationActive={false}>
            {paint(finance).map((row) => <Cell key={row.name} fill={row.fill} />)}
          </Funnel>
        </FunnelChart>
        <ul>{finance.map((row) => <li key={row.name}>{row.name}</li>)}</ul>
      </article>
      <article className="funnel-card">
        <FunnelChart width={280} height={220}>
          <Tooltip />
          <Funnel dataKey="value" data={paint(business)} isAnimationActive={false}>
            {paint(business).map((row) => <Cell key={row.name} fill={row.fill} />)}
          </Funnel>
        </FunnelChart>
        <ul>{business.map((row) => <li key={row.name}>{row.name}</li>)}</ul>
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
