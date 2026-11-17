"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function HomeHello({
  hello,
  firstName,
  accessCount,
  ip,
  clinicName,
  when,
  alertCount,
  routineWarn,
  canAdmin,
  todayCount,
  bannerNote,
}: {
  hello: string;
  firstName: string;
  accessCount: number;
  ip: string;
  clinicName: string;
  when: string;
  alertCount: number;
  routineWarn: boolean;
  canAdmin: boolean;
  todayCount: number;
  bannerNote: string;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return (
    <section className="home-hello">
      <div>
        <h1 className="co-title home-hi">{ready ? `${hello}, ${firstName}` : "\u00a0"}</h1>
        <p className="home-access"><strong>{ready ? accessCount : "\u00a0"}</strong> {ready ? (accessCount === 1 ? "Acesso" : "Acessos") : "\u00a0"}</p>
        <p className="home-sub">{ready ? `O último foi nesta sessão, IP ${ip}. ${clinicName} · ${when}` : "\u00a0"}</p>
        <div className="home-chips">
          <span className="chip-count">{ready ? alertCount : "\u00a0"}</span>
          <span className="chip-warn">{ready ? (routineWarn ? "Rotina pede atenção" : "Rotinas em dia") : "\u00a0"}</span>
          {ready && canAdmin ? (
            <Link prefetch={false} href="/admin?aba=equipe" className="chip-person" aria-label="Meu cadastro"><span className="ms">person</span></Link>
          ) : (
            <span className="chip-person" aria-hidden={!ready} aria-label={ready ? "Meu cadastro" : undefined}><span className="ms">person</span></span>
          )}
        </div>
      </div>
      <div className="home-banners">
        <article className="home-banner is-recepcao">
          <p>Recepção</p>
          <strong>{ready ? `${todayCount} atendimentos na agenda de hoje.` : "\u00a0"}</strong>
        </article>
        <article className="home-banner is-consulta">
          <p>Agenda</p>
          <strong>{ready ? "Os horários do dia ficam por profissional." : "\u00a0"}</strong>
        </article>
        <article className="home-banner is-aviso">
          <p>Aviso da clínica</p>
          <strong>{ready ? bannerNote : "\u00a0"}</strong>
        </article>
      </div>
    </section>
  );
}
