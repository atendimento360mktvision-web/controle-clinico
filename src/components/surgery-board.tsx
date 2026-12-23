"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  addSurgeryInterest,
  finishSurgeryCase,
  markSurgeryDone,
  removeSurgeryInterest,
  scheduleSurgery,
  scheduleSurgeryReturn,
  unscheduleSurgery,
} from "@/server/actions/surgery";
import type { ActionResult } from "@/server/guard";
import { Field, controlClass } from "./fields";

export type SurgeryCard = {
  id: string;
  patientId: string;
  patientName: string;
  phone: string;
  status: string;
  procedureName: string;
  professionalId: string;
  professionalName: string;
  since: string;
  surgeryAt: string;
  surgeryLocal: string;
  surgeryDurationMin: number;
  surgeryIso: string;
  performedOn: string;
  finishedOn: string;
  returnsDone: number;
  nextReturn: string;
  nextReturnToday: boolean;
};

type Option = { id: string; name: string };
type Mode = { id: string; kind: "marcar" | "realizada" | "retorno" } | null;

const COLUMNS = [
  { status: "interesse", title: "Interesse em cirurgia", icon: "bookmark_added", empty: "Ninguém com interesse marcado. Ao concluir um atendimento, escolha Concluir com interesse em cirurgia." },
  { status: "marcada", title: "Cirurgia marcada", icon: "event_available", empty: "Nenhuma cirurgia marcada." },
  { status: "realizada", title: "Pós-operatório", icon: "healing", empty: "Nenhum paciente em pós-operatório." },
  { status: "concluido", title: "Concluídos", icon: "verified", empty: "Os pacientes concluídos aparecem aqui e continuam nos aniversariantes." },
];

function hours(value: number) {
  const h = Math.floor(value / 60);
  const m = value % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

function whatsapp(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 ? `https://wa.me/55${digits}` : "";
}

export function SurgeryBoard({
  cards,
  patients,
  professionals,
  procedures,
}: {
  cards: SurgeryCard[];
  patients: Option[];
  professionals: Option[];
  procedures: string[];
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards.filter((card) => !q || card.patientName.toLowerCase().includes(q) || card.procedureName.toLowerCase().includes(q));
  }, [cards, query]);

  async function run(action: (data: FormData) => Promise<ActionResult>, data: FormData) {
    setPending(true);
    setError(null);
    const result = await action(data);
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    setNotice(result.message ?? "Registro salvo.");
    setMode(null);
    setAdding(false);
    router.refresh();
    return true;
  }

  function quick(action: (data: FormData) => Promise<ActionResult>, caseId: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    const data = new FormData();
    data.set("caseId", caseId);
    void run(action, data);
  }

  function submitWith(action: (data: FormData) => Promise<ActionResult>) {
    return async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      await run(action, new FormData(event.currentTarget));
    };
  }

  const open = cards.filter((card) => ["interesse", "marcada", "realizada"].includes(card.status));

  return (
    <div className="grid gap-4">
      <div className="kpi-row">
        <article className="kpi"><span className="ms">bookmark_added</span><b>{cards.filter((card) => card.status === "interesse").length}</b><span>Com interesse</span></article>
        <article className="kpi" style={{ borderColor: "#2267B8" }}><span className="ms">event_available</span><b>{cards.filter((card) => card.status === "marcada").length}</b><span>Cirurgias marcadas</span></article>
        <article className="kpi" style={{ borderColor: "#e39b3b" }}><span className="ms">healing</span><b>{cards.filter((card) => card.status === "realizada").length}</b><span>Em pós-operatório</span></article>
        <article className="kpi" style={{ borderColor: "#cc1233" }}><span className="ms">event_busy</span><b>{cards.filter((card) => card.status === "realizada" && !card.nextReturn).length}</b><span>Sem retorno marcado</span></article>
        <article className="kpi" style={{ borderColor: "#3bac4d" }}><span className="ms">verified</span><b>{cards.filter((card) => card.status === "concluido").length}</b><span>Concluídos</span></article>
      </div>

      <div className="surgery-tools">
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar paciente ou cirurgia" aria-label="Buscar no quadro de cirurgias" className={controlClass} />
        <button type="button" className="flow-primary" onClick={() => { setAdding((value) => !value); setError(null); }}>
          <span className="ms">add</span> Marcar interesse em cirurgia
        </button>
      </div>

      {notice ? (
        <p role="status" className="flow-notice"><span className="ms">check_circle</span>{notice}<button type="button" aria-label="Fechar aviso" onClick={() => setNotice(null)}><span className="ms">close</span></button></p>
      ) : null}
      {error && !mode && !adding ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}

      {adding ? (
        <form className="co-card co-card-pad surgery-add" onSubmit={submitWith(addSurgeryInterest)}>
          <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-4">
            <Field label="Paciente">
              <input name="patientName" list="surgery-patients" required className={controlClass} placeholder="Digite o nome" onChange={(event) => {
                const match = patients.find((patient) => patient.name === event.target.value);
                const hidden = event.currentTarget.form?.elements.namedItem("patientId") as HTMLInputElement | null;
                if (hidden) hidden.value = match?.id ?? "";
              }} />
              <datalist id="surgery-patients">
                {patients.filter((patient) => !open.some((card) => card.patientId === patient.id)).map((patient) => <option key={patient.id} value={patient.name} />)}
              </datalist>
              <input type="hidden" name="patientId" />
            </Field>
            <Field label="Cirurgia de interesse">
              <select name="procedureName" className={controlClass} defaultValue="">
                <option value="">Ainda não definida</option>
                {procedures.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
            </Field>
            <Field label="Cirurgião">
              <select name="professionalId" className={controlClass} defaultValue={professionals[0]?.id}>
                {professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </Field>
            <div className="flex items-end gap-2">
              <button type="submit" className="flow-primary">{pending ? "Salvando..." : "Incluir no quadro"}</button>
              <button type="button" className="flow-ghost" onClick={() => setAdding(false)}>Cancelar</button>
            </div>
          </fieldset>
          {error ? <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
        </form>
      ) : null}

      <div className="surgery-cols">
        {COLUMNS.map((column) => {
          const list = visible
            .filter((card) => card.status === column.status)
            .sort((a, b) => column.status === "marcada" ? a.surgeryIso.localeCompare(b.surgeryIso) : 0);
          const shown = column.status === "concluido" ? list.slice(-30).reverse() : list;
          return (
            <section key={column.status} className={`flow-col surgery-col is-${column.status}`}>
              <h2><span className="ms">{column.icon}</span> {column.title} <span className="count-seal">{list.length}</span></h2>
              <div className="flow-scroll">
                {shown.length === 0 ? <p className="px-2 py-4 text-xs text-[#5C6B78]">{column.empty}</p> : shown.map((card) => {
                  const chat = whatsapp(card.phone);
                  const editing = mode?.id === card.id ? mode.kind : null;
                  return (
                    <article key={card.id} className="surgery-card text-sm">
                      <div className="surgery-head">
                        <Link prefetch={false} href={`/pacientes/${card.patientId}`} className="font-semibold text-[#0B244C]">{card.patientName}</Link>
                        {chat ? <a href={chat} target="_blank" rel="noreferrer" className="round" aria-label={`WhatsApp de ${card.patientName}`}><span className="ms">chat</span></a> : null}
                      </div>
                      <p className="text-[#2267B8]">{card.procedureName || "Cirurgia a definir"}</p>
                      {card.professionalName ? <p className="text-[#5C6B78]">{card.professionalName}</p> : null}
                      {card.status === "interesse" ? <p className="surgery-meta">Interesse desde {card.since}</p> : null}
                      {card.status === "marcada" ? <p className="surgery-when"><span className="ms">event</span>{card.surgeryAt || "Sem data"}</p> : null}
                      {card.status === "realizada" ? (
                        <>
                          <p className="surgery-meta">Operado em {card.performedOn} · {card.returnsDone} retorno(s) feito(s)</p>
                          <p className={`surgery-when ${card.nextReturn ? "" : "is-missing"}`}>
                            <span className="ms">{card.nextReturn ? "event_repeat" : "event_busy"}</span>
                            {card.nextReturn ? `Retorno ${card.nextReturn}${card.nextReturnToday ? " (hoje)" : ""}` : "Sem retorno marcado"}
                          </p>
                        </>
                      ) : null}
                      {card.status === "concluido" ? <p className="surgery-meta">Concluído em {card.finishedOn || card.performedOn}</p> : null}

                      {editing === "marcar" ? (
                        <form className="surgery-form" onSubmit={submitWith(scheduleSurgery)}>
                          <input type="hidden" name="caseId" value={card.id} />
                          <fieldset disabled={pending} className="grid gap-2">
                            <Field label="Cirurgia">
                              <select name="procedureName" className={controlClass} defaultValue={card.procedureName} required>
                                <option value="">Escolha</option>
                                {procedures.map((name) => <option key={name} value={name}>{name}</option>)}
                              </select>
                            </Field>
                            <Field label="Data e hora"><input type="datetime-local" name="start" required defaultValue={card.surgeryLocal} className={controlClass} /></Field>
                            <Field label="Duração">
                              <select name="durationMin" className={controlClass} defaultValue={String(card.surgeryDurationMin || 180)}>
                                {[60, 90, 120, 150, 180, 240, 300, 360].map((value) => <option key={value} value={value}>{hours(value)}</option>)}
                              </select>
                            </Field>
                            <Field label="Cirurgião">
                              <select name="professionalId" className={controlClass} defaultValue={card.professionalId || professionals[0]?.id}>
                                {professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                              </select>
                            </Field>
                            {error ? <p role="alert" className="rounded-lg bg-red-50 px-2 py-1 text-xs text-red-800">{error}</p> : null}
                            <div className="flex gap-2">
                              <button type="submit" className="flow-primary">{pending ? "Salvando..." : "Salvar cirurgia"}</button>
                              <button type="button" className="flow-ghost" onClick={() => setMode(null)}>Cancelar</button>
                            </div>
                          </fieldset>
                        </form>
                      ) : null}

                      {editing === "realizada" || editing === "retorno" ? (
                        <form className="surgery-form" onSubmit={submitWith(editing === "realizada" ? markSurgeryDone : scheduleSurgeryReturn)}>
                          <input type="hidden" name="caseId" value={card.id} />
                          <fieldset disabled={pending} className="grid gap-2">
                            <Field label="Data e hora do retorno"><input type="datetime-local" name="returnStart" required className={controlClass} /></Field>
                            <Field label="Duração">
                              <select name="returnDurationMin" className={controlClass} defaultValue="30">
                                {[15, 20, 30, 45, 60].map((value) => <option key={value} value={value}>{value} min</option>)}
                              </select>
                            </Field>
                            <Field label="Quem atende">
                              <select name="professionalId" className={controlClass} defaultValue={card.professionalId || professionals[0]?.id}>
                                {professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                              </select>
                            </Field>
                            {error ? <p role="alert" className="rounded-lg bg-red-50 px-2 py-1 text-xs text-red-800">{error}</p> : null}
                            <div className="flex gap-2">
                              <button type="submit" className="flow-primary">{pending ? "Salvando..." : editing === "realizada" ? "Confirmar cirurgia e retorno" : "Marcar retorno"}</button>
                              <button type="button" className="flow-ghost" onClick={() => setMode(null)}>Cancelar</button>
                            </div>
                          </fieldset>
                        </form>
                      ) : null}

                      {!editing ? (
                        <div className="surgery-actions">
                          {card.status === "interesse" ? (
                            <>
                              <button type="button" className="flow-primary" onClick={() => { setError(null); setMode({ id: card.id, kind: "marcar" }); }}>Marcar cirurgia</button>
                              <button type="button" className="flow-ghost" onClick={() => quick(removeSurgeryInterest, card.id, `Tirar ${card.patientName} do quadro de cirurgias?`)}>Tirar do quadro</button>
                            </>
                          ) : null}
                          {card.status === "marcada" ? (
                            <>
                              <button type="button" className="flow-primary" onClick={() => { setError(null); setMode({ id: card.id, kind: "realizada" }); }}>Cirurgia realizada</button>
                              <button type="button" className="flow-ghost" onClick={() => { setError(null); setMode({ id: card.id, kind: "marcar" }); }}>Remarcar</button>
                              <button type="button" className="flow-ghost" onClick={() => quick(unscheduleSurgery, card.id, `Desmarcar a cirurgia de ${card.patientName}? Ela sai da agenda e o paciente volta para Interesse em cirurgia.`)}>Desmarcar</button>
                            </>
                          ) : null}
                          {card.status === "realizada" ? (
                            <>
                              {!card.nextReturn ? <button type="button" className="flow-primary" onClick={() => { setError(null); setMode({ id: card.id, kind: "retorno" }); }}>Novo retorno</button> : null}
                              <button type="button" className="flow-ghost" onClick={() => quick(finishSurgeryCase, card.id, `Concluir ${card.patientName}? Ele sai do pós-operatório e continua nos aniversariantes.`)}>Concluir paciente</button>
                            </>
                          ) : null}
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
