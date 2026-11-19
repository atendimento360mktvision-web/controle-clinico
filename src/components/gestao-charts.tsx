"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const FUNNEL_COLORS = ["#2267B8", "#3BAC4D", "#67AAF9", "#E39B3B", "#8B5CF6", "#0B244C"];

type FunnelStep = { name: string; count: number; cents: number; prev: number; total: number; href: string };

function money(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
}

function FunnelList({ title, steps }: { title: string; steps: FunnelStep[] }) {
  const first = Math.max(1, steps[0]?.count ?? 0);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <article className="funnel-card">
      <h3>{title}</h3>
      <div className="funnel-bands">
        {steps.map((step, index) => {
          const width = Math.max(10, Math.round((step.count / first) * 100));
          const quantity = new Intl.NumberFormat("pt-BR").format(step.count);
          const value = step.cents > 0 ? money(step.cents) : "";
          const tip = `${quantity} · ${new Intl.NumberFormat("pt-BR").format(step.prev)}% da anterior · ${new Intl.NumberFormat("pt-BR").format(step.total)}% do total${value ? ` · ${value}` : ""}`;
          const shown = open === step.name;
          return (
            <div key={step.name} className={`funnel-row${shown ? " is-open" : ""}`}>
              <div className="funnel-track">
                <button
                  type="button"
                  className="funnel-band"
                  data-count={step.count}
                  aria-expanded={shown}
                  aria-label={`Detalhe de ${step.name}`}
                  style={{ width: `${width}%`, background: FUNNEL_COLORS[index % FUNNEL_COLORS.length] }}
                  onClick={() => setOpen(shown ? null : step.name)}
                />
                <span className="funnel-guide" aria-hidden="true" />
              </div>
              <a className="funnel-label" href={step.href} data-count={step.count} data-prev={step.prev}>
                <span className="funnel-name">{step.name}</span>
                <strong>{quantity}{value ? ` · ${value}` : ""}</strong>
              </a>
              <span className="funnel-tip" role="tooltip">{tip}</span>
            </div>
          );
        })}
      </div>
    </article>
  );
}

export function FunnelPair({ finance, business }: { finance: FunnelStep[]; business: FunnelStep[] }) {
  return (
    <div className="funnel-grid">
      <FunnelList title="Conversão financeira" steps={finance} />
      <FunnelList title="Negociação" steps={business} />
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
