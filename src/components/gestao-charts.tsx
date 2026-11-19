"use client";

import { Bar, BarChart, CartesianGrid, Cell, Funnel, FunnelChart, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const FUNNEL_COLORS = ["#2267B8", "#3BAC4D", "#67AAF9", "#E39B3B", "#8B5CF6", "#0B244C"];

function paint(rows: { name: string; value: number }[]) {
  return rows.map((row, index) => ({ ...row, fill: FUNNEL_COLORS[index % FUNNEL_COLORS.length] }));
}

type FunnelStep = { name: string; count: number; cents: number; prev: number; total: number; href: string };

function FunnelList({ title, steps, money }: { title: string; steps: FunnelStep[]; money?: boolean }) {
  const painted = paint(steps.map((step) => ({ name: step.name, value: step.count })));
  return (
    <article className="funnel-card">
      <h3>{title}</h3>
      <FunnelChart width={280} height={220}>
        <Tooltip />
        <Funnel dataKey="value" data={painted} isAnimationActive={false}>
          {painted.map((row) => <Cell key={row.name} fill={row.fill} />)}
        </Funnel>
      </FunnelChart>
      <ul>
        {steps.map((step) => (
          <li key={step.name}>
            <a href={step.href}>{step.name}</a>
            <b>{step.count}{money ? ` · ${(step.cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}` : ""}</b>
            <small>{step.prev}% da anterior · {step.total}% do total</small>
          </li>
        ))}
      </ul>
    </article>
  );
}

export function FunnelPair({ finance, business }: { finance: FunnelStep[]; business: FunnelStep[] }) {
  return (
    <div className="funnel-grid">
      <FunnelList title="Conversão financeira" steps={finance} money />
      <FunnelList title="Negociação" steps={business} money />
    </div>
  );
}

export function ProductionBars({ rows }: { rows: { name: string; cents: number; color: string }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={rows}>
        <CartesianGrid stroke="#e6e8ee" />
        <XAxis dataKey="name" />
        <YAxis width={48} />
        <Tooltip />
        <Bar dataKey="cents" name="Produzido (centavos)">
          {rows.map((row) => <Cell key={row.name} fill={row.color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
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
