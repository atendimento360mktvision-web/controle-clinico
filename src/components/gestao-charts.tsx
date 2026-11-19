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
            <a href={step.href} data-count={step.count}>{step.name}</a>
            {" "}
            <b>
              {new Intl.NumberFormat("pt-BR").format(step.count)}
              {money && step.cents > 0 ? ` · ${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(step.cents / 100)}` : ""}
            </b>
            <small data-prev={step.prev}>{new Intl.NumberFormat("pt-BR").format(step.prev)}% da anterior · {new Intl.NumberFormat("pt-BR").format(step.total)}% do total</small>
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

function moneyTick(reais: number) {
  if (Math.abs(reais) >= 1000) {
    const mil = reais / 1000;
    const digits = Math.abs(mil) >= 10 ? 0 : 1;
    return `R$ ${new Intl.NumberFormat("pt-BR", { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(mil)} mil`;
  }
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(reais);
}

export function ProductionBars({ rows }: { rows: { name: string; cents: number; color: string }[] }) {
  const data = rows.map((row) => ({ ...row, reais: row.cents / 100 }));
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ left: 8, right: 8 }}>
        <CartesianGrid stroke="#e6e8ee" />
        <XAxis dataKey="name" />
        <YAxis width={84} tickFormatter={moneyTick} />
        <Tooltip formatter={(value) => moneyTick(Number(value))} />
        <Bar dataKey="reais" name="Produzido">
          {data.map((row) => <Cell key={row.name} fill={row.color} />)}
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
