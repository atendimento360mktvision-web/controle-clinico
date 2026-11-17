"use client";

import { useEffect, useState } from "react";

export function HomeIdentity({
  firstName,
  clinic,
  sessions,
  ip,
}: {
  firstName: string;
  clinic: string;
  sessions: number;
  ip: string;
}) {
  const [line, setLine] = useState<{ hello: string; when: string } | null>(null);
  useEffect(() => {
    const hour = Number(new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date()));
    const hello = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
    const when = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(new Date());
    setLine({ hello, when });
  }, []);
  return (
    <>
      <h1 className="co-title home-hi">{line ? `${line.hello}, ${firstName}` : "Olá"}</h1>
      <p className="home-access"><strong>{line ? sessions : "—"}</strong> {sessions === 1 ? "Acesso" : "Acessos"}</p>
      <p className="home-sub">{line ? `O último foi nesta sessão, IP ${ip}. ${clinic} · ${line.when}` : "\u00a0"}</p>
    </>
  );
}
