"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { HomeView } from "@/server/home-data";
import { HomeSkeleton } from "./home-skeleton";
import { ScreenTools } from "./screen-tools";

export function HomeScreen() {
  const [view, setView] = useState<HomeView | null>(null);
  const [aba, setAba] = useState("aniversariantes");
  const [pendencias, setPendencias] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setAba(params.get("aba") === "eventos" ? "eventos" : "aniversariantes");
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
        <ScreenTools help="Ambiente 001 Bem vindo. A saudação, os acessos e as abas Aniversariantes e Últimos Eventos saem dos dados da clínica. O anel abre as rotinas." />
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
          <Link prefetch={false} href="/?aba=aniversariantes" className={aba === "aniversariantes" ? "is-on" : ""} onClick={() => setAba("aniversariantes")}>Aniversariantes</Link>
          <Link prefetch={false} href="/?aba=eventos" className={aba === "eventos" ? "is-on" : ""} onClick={() => setAba("eventos")}>Últimos Eventos</Link>
          <button type="button" className="donut-wrap is-compact" data-testid="rotina-anel" aria-expanded={pendencias} aria-label="Rotinas da clínica" onClick={() => setPendencias((value) => !value)}>
            <svg viewBox="0 0 36 36" className="donut" aria-hidden="true">
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#e7eef8" strokeWidth="3.2" />
              <circle cx="18" cy="18" r="15.5" fill="none" stroke="#2267B8" strokeWidth="3.2" strokeDasharray={`${view.dash} 100`} strokeLinecap="round" transform="rotate(-90 18 18)" />
            </svg>
            <strong>{`${view.done}/${view.total}`}</strong>
          </button>
        </div>
        {aba === "aniversariantes" ? (
          <article className="birthday-card">
            <header>
              <h2>Aniversariantes {view.birthdayTitle}</h2>
              <div>
                <button type="button" aria-label="Imprimir" onClick={() => window.print()}><span className="ms">print</span></button>
                <button type="button" aria-label="Maximizar" onClick={() => document.documentElement.classList.toggle("is-window")}><span className="ms">open_in_full</span></button>
                <button type="button" aria-label="Recarregar" onClick={() => window.location.reload()}><span className="ms">refresh</span></button>
              </div>
            </header>
            {view.birthdays.length === 0 ? <p className="home-lead">Ninguém faz aniversário neste período.</p> : (
              <ul>
                {view.birthdays.map((patient) => (
                  <li key={patient.id}>
                    <span className="bday-date"><strong>{patient.day}</strong><small>{patient.month}</small><small>{patient.year}</small></span>
                    <i aria-hidden="true">{patient.initials}</i>
                    <div>
                      <Link prefetch={false} href={`/pacientes/${patient.id}`}>{patient.shortName}</Link>
                      <p>🎂 {patient.age} anos · {patient.fullName}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ) : (
          <ul className="routine-list">
            {view.events.map((item) => <li key={item.id}>{item.label}</li>)}
          </ul>
        )}
        {pendencias ? (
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
          </>
        ) : null}
      </section>
    </div>
  );
}
