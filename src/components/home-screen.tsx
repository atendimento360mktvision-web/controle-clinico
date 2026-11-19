"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { HomeView } from "@/server/home-data";
import { HomeSkeleton } from "./home-skeleton";
import { ScreenTools } from "./screen-tools";

export function HomeScreen() {
  const [view, setView] = useState<HomeView | null>(null);
  const [aba, setAba] = useState("aniversariantes");
  const [profileOpen, setProfileOpen] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setAba(params.get("aba") ?? "pendencias");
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
        <ScreenTools help="Ambiente 001 Bem vindo. A saudação, os acessos e as abas Pendências, Aniversariantes e Últimos Eventos saem dos dados da clínica." />
      </div>
      <section className="home-hello">
        <div>
          <h1 className="co-title home-hi">{`${view.hello}, ${view.firstName}`}</h1>
          <p className="home-access"><strong>{view.accessCount}</strong> {accessLabel}</p>
          <p className="home-sub">{`O último foi nesta sessão (de um outro ip ${view.ip}).`}</p>
          <div className="profile-meter">
            <div className="profile-bar" aria-label="Percentual de cadastro"><span style={{ width: `${view.profilePercent}%` }} /></div>
            <strong>{view.profilePercent}%</strong>
          </div>
          {view.missingFields.length > 0 ? (
            <button type="button" className="profile-warn" onClick={() => setProfileOpen((value) => !value)}>
              Seu cadastro está incompleto ▾
              {profileOpen ? <small>Faltando: {view.missingFields.join(", ")}</small> : null}
            </button>
          ) : null}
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
          <article className="home-banner is-aviso"><p>publicado</p><strong>{view.bannerNote}</strong></article>
        </div>
      </section>
      <section className="home-board">
        <div className="home-tabs">
          <Link prefetch={false} href="/?aba=pendencias" className={aba === "pendencias" ? "is-on" : ""}>Pendências</Link>
          <Link prefetch={false} href="/?aba=aniversariantes" className={aba === "aniversariantes" ? "is-on" : ""}>Aniversariantes</Link>
          <Link prefetch={false} href="/?aba=eventos" className={aba === "eventos" ? "is-on" : ""}>Últimos Eventos</Link>
        </div>
        {aba === "aniversariantes" ? (
          <article className="birthday-card">
            <h2>🎂 Aniversariantes de {view.birthdayTitle}</h2>
            {view.birthdays.length === 0 ? <p className="home-lead">Ninguém faz aniversário neste período.</p> : (
              <ul>
                {view.birthdays.map((patient) => (
                  <li key={patient.id}>
                    <span><strong>{patient.day}</strong><small>{patient.month}</small></span>
                    <Link prefetch={false} href={`/pacientes/${patient.id}`}>{patient.label}</Link>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ) : null}
        {aba === "eventos" ? (
          <ul className="routine-list">
            {view.events.map((item) => <li key={item.id}>{item.label}</li>)}
          </ul>
        ) : null}
        <div className="donut-wrap is-compact" data-testid="rotina-anel">
          <svg viewBox="0 0 36 36" className="donut" aria-hidden="true">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="#e7eef8" strokeWidth="3.2" />
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="#2267B8" strokeWidth="3.2" strokeDasharray={`${view.dash} 100`} strokeLinecap="round" transform="rotate(-90 18 18)" />
          </svg>
          <strong>{`${view.done}/${view.total}`}</strong>
        </div>
        {aba === "pendencias" ? (
          <>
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
