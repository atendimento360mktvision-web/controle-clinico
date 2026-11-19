"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { HomeView } from "@/server/home-data";
import { HomeSkeleton } from "./home-skeleton";
import { ScreenTools } from "./screen-tools";

export function HomeScreen() {
  const [view, setView] = useState<HomeView | null>(null);
  const [aba, setAba] = useState("rotinas");
  const [periodo, setPeriodo] = useState<"hoje" | "semana" | "mes" | "ano">("hoje");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setAba(params.get("aba") ?? "rotinas");
    let cancel = false;
    fetch("/api/inicio")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: HomeView | null) => {
        if (!cancel) setView(data);
      })
      .catch(() => {
        if (!cancel) setView(null);
      });
    return () => {
      cancel = true;
    };
  }, []);
  if (!view) return <HomeSkeleton />;
  const accessLabel = view.accessCount === 1 ? "Acesso" : "Acessos";
  return (
    <div className="home">
      <div className="home-welcome-row">
        <p className="home-welcome"><span className="ms">home</span> Bem-vindo!</p>
        <ScreenTools help="O Início reúne a saudação, os quatro números do período e as rotinas da clínica. Recarregar busca os dados de novo. Modo janela esconde o menu." />
      </div>
      <section className="home-hello">
        <div>
          <h1 className="co-title home-hi">{`${view.hello}, ${view.firstName}`}</h1>
          <p className="home-access"><strong>{view.accessCount}</strong> {accessLabel}</p>
          <p className="home-sub">{`O último foi nesta sessão, IP ${view.ip}. ${view.clinicName} · ${view.when}`}</p>
          <div className="home-chips">
            <span className="chip-count">{view.alertCount}</span>
            <span className="chip-warn">{view.routineWarn ? "Rotina pede atenção" : "Rotinas em dia"}</span>
            {view.canAdmin ? (
              <Link prefetch={false} href="/admin?aba=equipe" className="chip-person" aria-label="Meu cadastro"><span className="ms">person</span></Link>
            ) : (
              <span className="chip-person" aria-label="Meu cadastro"><span className="ms">person</span></span>
            )}
          </div>
        </div>
        <div className="home-banners">
          <article className="home-banner is-recepcao"><p>Recepção</p><strong>{`${view.todayCount} atendimentos na agenda de hoje.`}</strong></article>
          <article className="home-banner is-consulta"><p>Agenda</p><strong>Os horários do dia ficam por profissional.</strong></article>
          <article className="home-banner is-aviso"><p>Aviso da clínica</p><strong>{view.bannerNote}</strong></article>
        </div>
      </section>
      <section className="home-board" data-testid="dashboard-cards">
        <div className="dash-head">
          <h2 className="co-title">Dashboard</h2>
          <div className="dash-period" role="tablist" aria-label="Período">
            {([["hoje", "Hoje"], ["semana", "Semana"], ["mes", "Mês"], ["ano", "Ano"]] as const).map(([key, label]) => (
              <button key={key} type="button" className={periodo === key ? "is-on" : ""} onClick={() => setPeriodo(key)}>{label}</button>
            ))}
          </div>
        </div>
        <div className="dash-cards">
          <article><b>{view.periods[periodo].agendados}</b><span>Agendados</span></article>
          <article><b>{view.periods[periodo].confirmados}</b><span>Confirmados</span></article>
          <article><b>{view.periods[periodo].atendidos}</b><span>Atendidos</span></article>
          <article><b>{view.periods[periodo].faltas}</b><span>Faltas</span></article>
        </div>
        <h3 className="co-title">Fluxo de Atendimentos</h3>
        <div className="dash-cards">
          <article><b>{view.fluxo.aguardando}</b><span>Aguardando para hoje</span></article>
          <article><b>{view.fluxo.espera}</b><span>Em espera</span></article>
          <article><b>{view.fluxo.atendimento}</b><span>Em atendimento</span></article>
        </div>
      </section>
      <section className="home-board">
        <div className="home-tabs">
          <Link prefetch={false} href="/" className={aba === "rotinas" ? "is-on" : ""}>Rotinas da clínica <b>{view.openCount}</b></Link>
          <Link prefetch={false} href="/?aba=pendencias" className={aba === "pendencias" ? "is-on" : ""}>Pendências</Link>
          <Link prefetch={false} href="/?aba=aniversariantes" className={aba === "aniversariantes" ? "is-on" : ""}>Aniversariantes</Link>
          <Link prefetch={false} href="/?aba=eventos" className={aba === "eventos" ? "is-on" : ""}>Últimos eventos</Link>
        </div>
        {aba === "aniversariantes" ? (
          <ul className="routine-list">
            {view.birthdays.length === 0 ? <li className="home-lead">Ninguém faz aniversário neste mês.</li> : view.birthdays.map((patient) => (
              <li key={patient.id}><Link prefetch={false} href={`/pacientes/${patient.id}`}>{patient.label}</Link></li>
            ))}
          </ul>
        ) : null}
        {aba === "eventos" ? (
          <ul className="routine-list">
            {view.events.map((item) => <li key={item.id}>{item.label}</li>)}
          </ul>
        ) : null}
        {aba === "rotinas" || aba === "pendencias" ? (
          <>
            {aba === "rotinas" ? (
              <>
                <h2 className="co-title">Rotinas da clínica</h2>
                <p className="home-lead">Uma rotina parada desorganiza o dia. O anel conta as rotinas sem alerta oficial nesta clínica.</p>
                <article className="routine-hero">
                  <div>
                    <p className="routine-kicker">ATENÇÃO</p>
                    <h3>{view.openTitle}</h3>
                    <p><strong>{view.openCount}</strong>{view.openCount === 1 ? " rotina ainda pede ação hoje." : " rotinas ainda pedem ação hoje."}</p>
                    <div className="routine-actions">
                      <Link prefetch={false} href="/agenda" className="co-btn">Abrir a agenda</Link>
                      <Link prefetch={false} href="/fluxo" className="co-btn ghost">Ver o fluxo</Link>
                    </div>
                  </div>
                  <div className="donut-wrap" data-testid="rotina-anel">
                    <svg viewBox="0 0 36 36" className="donut" aria-hidden="true">
                      <circle cx="18" cy="18" r="15.5" fill="none" stroke="#e7eef8" strokeWidth="3.2" />
                      <circle cx="18" cy="18" r="15.5" fill="none" stroke="#2267B8" strokeWidth="3.2" strokeDasharray={`${view.dash} 100`} strokeLinecap="round" transform="rotate(-90 18 18)" />
                    </svg>
                    <strong>{`${view.done}/${view.total}`}</strong>
                    <p>{`${view.done} de ${view.total} rotinas em dia`}</p>
                  </div>
                </article>
              </>
            ) : <h2 className="co-title">Pendências</h2>}
            <div data-testid="alert-list" className="routine-list">
              <header>
                <span>{`${view.total} rotinas, por impacto`}</span>
                <span>{`${view.done} de ${view.total} rotinas em dia`}</span>
              </header>
              {view.official.length === 0 ? <p className="home-lead">Os oito erros de uso estão sob controle nesta clínica.</p> : view.official.map((alert) => (
                <article key={alert.key}>
                  <div>
                    <p className="routine-owner">{alert.owner}</p>
                    <h3>{alert.title}</h3>
                    <p>{alert.line}</p>
                  </div>
                  <span className="owner-pill">{alert.owner}</span>
                </article>
              ))}
            </div>
          </>
        ) : <div data-testid="alert-list" className="sr-only">{view.official.map((alert) => `${alert.title} ${alert.owner}`).join(" ")}</div>}
        {view.extra.length > 0 ? (
          <div data-testid="alert-extra" className="routine-list extra">
            <header><span>Alerta extra</span><span>Fora dos oito erros oficiais</span></header>
            {view.extra.map((alert) => (
              <article key={alert.key}>
                <div>
                  <h3>{alert.title}</h3>
                  <p>{alert.line}</p>
                </div>
                <span className="owner-pill">{alert.owner}</span>
              </article>
            ))}
          </div>
        ) : <div data-testid="alert-extra" className="sr-only">Nenhum alerta extra</div>}
      </section>
      <section className="home-board">
        <h2 className="co-title">Agenda da próxima semana</h2>
        <p className="home-lead">Horários já marcados de amanhã até daqui a sete dias.</p>
        {view.week.length === 0 ? <p className="home-lead">Nenhum horário novo nessa janela.</p> : view.week.map((day) => (
          <article key={day.iso} className="week-day">
            <h3>{day.iso.split("-").reverse().join("/")}</h3>
            <ul>{day.lines.map((line, index) => <li key={`${day.iso}-${index}`}>{line}</li>)}</ul>
          </article>
        ))}
      </section>
      <section className="home-board">
        <h2 className="co-title">Retornos da semana</h2>
        {view.returns.length === 0 ? <p className="home-lead">Nenhum retorno previsto nessa janela.</p> : (
          <ul className="routine-list">{view.returns.map((item) => <li key={item.id}>{item.label}</li>)}</ul>
        )}
      </section>
    </div>
  );
}
