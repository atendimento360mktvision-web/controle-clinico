"use client";

import { useState } from "react";
import { formatCents } from "@/lib/format";
import { ScreenTools } from "./screen-tools";
import type { DashPeriod, DashboardView } from "@/server/dashboard-data";

const OPTIONS: [DashPeriod, string][] = [
  ["hoje", "Hoje"],
  ["ontem", "Ontem"],
  ["semana", "Semana"],
  ["mes", "Mês Atual"],
  ["mesAnterior", "Mês Anterior"],
  ["dias30", "Últimos 30 Dias"],
];

const CARDS = [
  ["ticket", "Ticket Médio", "monitoring"],
  ["novos", "Novos Negócios", "trending_up"],
  ["vencidos", "Negócios Vencidos", "warning"],
  ["abertos", "Negócios Em Aberto", "pending_actions"],
] as const;

export function DashboardScreen({ data }: { data: DashboardView }) {
  const [period, setPeriod] = useState<Record<(typeof CARDS)[number][0], DashPeriod>>({
    ticket: "dias30",
    novos: "dias30",
    vencidos: "dias30",
    abertos: "dias30",
  });
  const [open, setOpen] = useState<string | null>(null);
  const max = Math.max(1, ...data.days.flatMap((day) => [day.agendados, day.faltas, day.atendidos, day.orto]));
  const line = (key: "agendados" | "faltas" | "atendidos" | "orto") => data.days.map((day, index) => {
    const x = data.days.length === 1 ? 0 : (index / (data.days.length - 1)) * 100;
    const y = 100 - (day[key] / max) * 100;
    return `${x},${y}`;
  }).join(" ");

  return (
    <div>
      <div className="home-welcome-row">
        <h1 className="co-title"><span className="ms">monitoring</span> Dashboard</h1>
        <ScreenTools help="Ambiente 200. Cada cartão tem o próprio período. O fluxo mostra os últimos 15 dias úteis." />
      </div>
      <div className="dash-cards">
        {CARDS.map(([key, title, icon]) => {
          const card = data.cards[period[key]][key];
          return (
            <article key={key}>
              <header>
                <span className="ms">{icon}</span>
                <strong>{title}</strong>
                <button type="button" aria-label={`Período de ${title}`} onClick={() => setOpen(open === key ? null : key)}>⋮</button>
              </header>
              {open === key ? (
                <div className="dash-menu">
                  {OPTIONS.map(([value, label]) => (
                    <button key={value} type="button" onClick={() => { setPeriod((current) => ({ ...current, [key]: value })); setOpen(null); }}>{label}</button>
                  ))}
                </div>
              ) : null}
              <b>{formatCents(card.valueCents)}</b>
              <em>{OPTIONS.find(([value]) => value === period[key])?.[1]}</em>
              <span>{card.countLabel}</span>
            </article>
          );
        })}
      </div>
      <section className="home-board flow-chart">
        <h2 className="co-title">Fluxo de Atendimentos</h2>
        <p className="home-lead">Análise dos últimos 15 dias</p>
        <div className="flow-chart-grid">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Fluxo de atendimentos">
            <polyline points={line("agendados")} fill="none" stroke="#3BAC4D" strokeWidth="1.5" />
            <polyline points={line("faltas")} fill="none" stroke="#CC1233" strokeWidth="1.5" />
            <polyline points={line("atendidos")} fill="none" stroke="#2267B8" strokeWidth="1.5" />
            <polyline points={line("orto")} fill="none" stroke="#191A1E" strokeWidth="1.5" />
          </svg>
          <div className="flow-side">
            <article className="is-green"><b>{data.boxes.agendamentos}</b><span>Agendamentos</span></article>
            <article className="is-red"><b>{data.boxes.cancelados}</b><span>Agendamentos Cancelados</span></article>
            <article className="is-blue"><b>{data.boxes.atendidos}</b><span>Agendamentos Atendidos</span></article>
            <article className="is-black"><b>{data.boxes.orto}</b><span>Procedimentos Ortodônticos</span></article>
          </div>
        </div>
        <p className="chart-legend"><i className="is-green" /> Agendados <i className="is-red" /> Faltas <i className="is-blue" /> Atendidos <i className="is-black" /> Manutenção Orto</p>
        <p className="home-lead">{data.days.map((day) => day.label).join(" · ")}</p>
      </section>
    </div>
  );
}
