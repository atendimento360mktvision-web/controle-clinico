"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { setActiveClinic } from "@/server/actions/admin";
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
  ["ticket", "Ticket Médio", "monitoring", "is-blue"],
  ["novos", "Novos Negócios", "trending_up", "is-olive"],
  ["vencidos", "Negócios Vencidos", "warning", "is-red"],
  ["abertos", "Negócios Em Aberto", "pending_actions", "is-blue"],
] as const;

export function DashboardScreen({ data }: { data: DashboardView }) {
  const router = useRouter();
  const [period, setPeriod] = useState<Record<(typeof CARDS)[number][0], DashPeriod>>({
    ticket: "dias30",
    novos: "dias30",
    vencidos: "dias30",
    abertos: "dias30",
  });
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    const onPointer = () => setOpen(null);
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [open]);
  return (
    <div>
      <div className="home-welcome-row">
        <h1 className="co-title"><span className="ms">monitoring</span> Dashboard</h1>
        <ScreenTools help="Ambiente 200. Cada cartão tem o próprio período. O fluxo mostra os últimos 15 dias úteis." />
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <label className="text-sm">Profissional
          <select aria-label="Filtrar profissional" className="ml-2 h-9 rounded-lg border px-2" value={data.professionalId} onChange={(event) => router.push(event.target.value ? `/dashboard?prof=${event.target.value}` : "/dashboard")}>
            {data.lockedProfessional ? null : <option value="">Todos</option>}
            {data.professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </label>
        <form action={setActiveClinic} className="text-sm">Unidade
          <select aria-label="Filtrar unidade" name="clinicId" className="ml-2 h-9 rounded-lg border px-2" defaultValue={data.clinicId} onChange={(event) => event.currentTarget.form?.requestSubmit()}>
            {data.clinics.map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}
          </select>
        </form>
      </div>
      <div className="dash-cards">
        {CARDS.map(([key, title, icon, tone]) => {
          const card = data.cards[period[key]][key];
          const label = OPTIONS.find(([value]) => value === period[key])?.[1];
          return (
            <article key={key} className={tone}>
              <header>
                <span className="ms">{icon}</span>
                <strong>{title}</strong>
                <button type="button" className="dash-kebab" aria-label={`Período de ${title}`} aria-expanded={open === key} onMouseDown={(event) => event.stopPropagation()} onClick={() => setOpen(open === key ? null : key)}>⋮</button>
              </header>
              {open === key ? (
                <div className="dash-menu" role="menu" onMouseDown={(event) => event.stopPropagation()}>
                  {OPTIONS.map(([value, name]) => (
                    <button key={value} type="button" role="menuitem" className={period[key] === value ? "is-on" : ""} onClick={() => { setPeriod((current) => ({ ...current, [key]: value })); setOpen(null); }}>{name}</button>
                  ))}
                </div>
              ) : null}
              <b data-testid="dash-valor">{data.showMoney ? formatCents(card.valueCents) : "—"}</b>
              <em>{label}</em>
              <span>{card.countLabel}</span>
            </article>
          );
        })}
      </div>
      {data.finance ? (
        <section className="dash-finance" data-testid="dash-financeiro">
          <a href="/financeiro"><span>A receber</span><b>{formatCents(data.finance.receberCents)}</b>{data.finance.receberVencidoCents ? <em>{formatCents(data.finance.receberVencidoCents)} vencido</em> : null}</a>
          <a href="/financeiro?aba=pagar"><span>A pagar em 30 dias</span><b>{formatCents(data.finance.pagar30Cents)}</b>{data.finance.pagarVencidoCents ? <em>{formatCents(data.finance.pagarVencidoCents)} vencido</em> : null}</a>
          <a href="/financeiro?aba=caixa"><span>Saldo em caixa</span><b>{formatCents(data.finance.caixaCents)}</b></a>
        </section>
      ) : null}
      <section className="home-board flow-chart">
        <h2 className="co-title">Fluxo de Atendimentos</h2>
        <p className="home-lead">Análise dos últimos 15 dias</p>
        <div className="flow-chart-grid">
          <div className="flow-plot">
            <ResponsiveContainer width="100%" height={640}>
              <LineChart data={data.days} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#e6e8ee" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} width={32} tick={{ fontSize: 11 }} />
                <Legend />
                <Line type="monotone" dataKey="agendados" name="Agendados" stroke="#3BAC4D" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" dot={false} />
                <Line type="monotone" dataKey="faltas" name="Faltas" stroke="#CC1233" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" dot={false} />
                <Line type="monotone" dataKey="atendidos" name="Atendidos" stroke="#2267B8" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" dot={false} />
                <Line type="monotone" dataKey="orto" name="Manutenção" stroke="#191A1E" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="flow-side">
            <article className="is-green"><span>Agendamentos</span><b>{data.boxes.agendamentos}</b></article>
            <article className="is-red"><span>Agendamentos Cancelados</span><b>{data.boxes.cancelados}</b></article>
            <article className="is-blue"><span>Agendamentos Atendidos</span><b>{data.boxes.atendidos}</b></article>
            <article className="is-black"><span>Procedimentos de manutenção</span><b>{data.boxes.orto}</b></article>
          </div>
        </div>
      </section>
    </div>
  );
}
