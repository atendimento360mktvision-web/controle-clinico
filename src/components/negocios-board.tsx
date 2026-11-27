"use client";

import { useState } from "react";
import { formatCents } from "@/lib/format";
import { moveDeal, saveDeal } from "@/server/actions/flows";

const STAGES = [
  ["abordagem", "Abordagem 10%"],
  ["sondagem", "Sondagem 20%"],
  ["apresentacao", "Apresentação 50%"],
  ["negociacao", "Negociação 80%"],
  ["fechado", "Fechado 100%"],
] as const;

export type DealCard = { id: string; contactName: string; phone: string | null; stage: string; valueCents: number; ownerName: string | null };

export function NegociosBoard({ deals, aba, showMoney = true }: { deals: DealCard[]; aba: string; showMoney?: boolean }) {
  const money = (cents: number) => (showMoney ? formatCents(cents) : "—");
  const [drag, setDrag] = useState<string | null>(null);
  const active = deals.filter((deal) => deal.stage !== "fechado");
  const pipeline = active.reduce((sum, deal) => sum + deal.valueCents, 0);
  const closed = deals.filter((deal) => deal.stage === "fechado");
  const conversion = deals.length ? Math.round((closed.length / deals.length) * 100) : 0;
  const ticket = closed.length ? Math.round(closed.reduce((sum, deal) => sum + deal.valueCents, 0) / closed.length) : 0;

  if (aba === "pendencias") {
    return <ul className="routine-list">{deals.filter((deal) => deal.stage !== "fechado").map((deal) => <li key={deal.id}>{deal.contactName} · {STAGES.find(([id]) => id === deal.stage)?.[1]}</li>)}</ul>;
  }
  if (aba === "realizados") {
    return <ul className="routine-list">{closed.map((deal) => <li key={deal.id}>{deal.contactName} · {money(deal.valueCents)}</li>)}</ul>;
  }
  if (aba === "agendados") {
    return <p className="home-lead">Os horários ligados a um negócio aparecem na Agenda. Aqui ficam os contatos ainda sem fechamento: {active.length}.</p>;
  }
  if (aba === "funil") {
    return <p className="home-lead">O funil de vendas completo depende de licença. Os números do kanban já estão no rodapé.</p>;
  }
  if (aba === "lista") {
    return (
      <div className="patient-cards">
        {deals.map((deal) => (
          <article key={deal.id} className="patient-card"><div><strong>{deal.contactName}</strong><p>{deal.phone ?? "sem telefone"} · {STAGES.find(([id]) => id === deal.stage)?.[1]}</p></div><b>{money(deal.valueCents)}</b></article>
        ))}
      </div>
    );
  }

  return (
    <div>
      <form action={saveDeal} className="mb-3 flex flex-wrap gap-2">
        <input name="contactName" required placeholder="Nome do contato" className="h-9 rounded-lg border px-2" />
        <input name="phone" placeholder="Telefone" className="h-9 rounded-lg border px-2" />
        {showMoney ? <input name="value" placeholder="Valor" className="h-9 w-28 rounded-lg border px-2" /> : null}
        <button className="co-btn" type="submit">Cadastrar</button>
      </form>
      <div className="flow-cols negocios-cols">
        {STAGES.map(([id, label]) => (
          <section
            key={id}
            className="flow-col"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const dealId = event.dataTransfer.getData("text/plain") || drag;
              if (!dealId) return;
              const data = new FormData();
              data.set("id", dealId);
              data.set("stage", id);
              void moveDeal(data);
            }}
          >
            <h2>{label} <span className="count-seal">{deals.filter((deal) => deal.stage === id).length}</span></h2>
            <div className="flow-scroll">
              {deals.filter((deal) => deal.stage === id).map((deal) => (
                <article key={deal.id} className="flow-card deal-card" draggable onDragStart={(event) => { setDrag(deal.id); event.dataTransfer.setData("text/plain", deal.id); }}>
                  <strong>{deal.contactName}</strong>
                  <p>{money(deal.valueCents)}</p>
                  <p className="text-xs text-[#8e909a]">{deal.ownerName}</p>
                </article>
              ))}
              {deals.every((deal) => deal.stage !== id) ? <p className="home-lead">Nenhum negócio</p> : null}
            </div>
          </section>
        ))}
      </div>
      <footer className="mt-3 flex flex-wrap gap-4 text-sm">
        <span>Ativos <b>{active.length}</b></span>
        <span>Pipeline <b>{money(pipeline)}</b></span>
        <span>Conversão <b>{conversion}%</b></span>
        <span>Ticket Médio <b>{money(ticket)}</b></span>
      </footer>
    </div>
  );
}
