"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { clinicParts, toDateTimeLocal } from "@/lib/format";
import { APPOINTMENT_TYPE_LABEL, APPOINTMENT_TYPES } from "@/lib/constants";
import { addWaiting, deleteAgendaBlock, deleteAppointment, setAppointmentStatus } from "@/server/actions/clinical";
import { ActionForm } from "./action-form";
import { Field, controlClass } from "./fields";
import { Modal } from "@/components/modal";
import { AppointmentDialog, type AgendaPatient } from "./appointment-dialog";

type EventDto = {
  id: string;
  title: string;
  start: string;
  end: string;
  professionalId: string;
  roomId: string | null;
  status: string;
  patientId: string;
  patientName: string;
  phone: string;
  code: string;
  type: string;
  notes: string | null;
  convenio: boolean;
  procedure: string;
  block: boolean;
  visitKind?: string | null;
  allDay?: boolean;
};

type Person = { id: string; name: string; color: string; specialty: string };
type Room = { id: string; name: string; color?: string };
type PatientOpt = AgendaPatient;

const START_MIN = 8 * 60;
const END_MIN = 23 * 60;
const WEEK = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const WEEK_UP = ["DOMINGO", "SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO"];
const WEEK_LONG = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const MONTH = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MONTH_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const STATUS_LABEL: Record<string, string> = {
  confirmado: "Confirmado",
  pendente: "Pendente",
  cancelado: "Cancelado",
  concluido: "Atendido",
  faltou: "Faltou",
  chegou: "Aguardando",
  em_atendimento: "Em Atend.",
};

// Soft pastel per weekday (0=Dom … 6=Sáb)
const DAY_HEADER_BG = ["#F3F0FF", "#EBF4FF", "#EDFFF5", "#FFF3EB", "#FFEBF4", "#F0FFF4", "#F5F0FF"];

function shift(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const next = date.toISOString().slice(0, 10);
  return { iso: next, num: Number(next.slice(8)), week: WEEK[date.getUTCDay()], weekUp: WEEK_UP[date.getUTCDay()], weekLong: WEEK_LONG[date.getUTCDay()], mon: MONTH[date.getUTCMonth()], dow: date.getUTCDay() };
}

function saoPaulo(iso: string) {
  const parts = clinicParts(new Date(iso));
  return { date: parts.isoDate, minutes: parts.minutes };
}

function clock(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}


// minVisible: duração mínima, em minutos, que o cartão ocupa na tela. Um atendimento de
// 10 min é desenhado com a altura de 15 min, então ele precisa contar como 15 min aqui,
// senão o próximo cartão é desenhado por cima dele.
function place<T extends { startMin: number; endMin: number }>(events: T[], minVisible = 0) {
  const visEnd = (event: T) => Math.max(event.endMin, event.startMin + minVisible);
  const sorted = [...events].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  const placed: (T & { col: number; cols: number })[] = [];
  const columnsEnd: number[] = [];
  for (const event of sorted) {
    let col = columnsEnd.findIndex((end) => end <= event.startMin);
    if (col === -1) {
      col = columnsEnd.length;
      columnsEnd.push(visEnd(event));
    } else columnsEnd[col] = visEnd(event);
    placed.push({ ...event, col, cols: 1 });
  }
  for (const event of placed) {
    const mates = placed.filter((other) => other.startMin < visEnd(event) && visEnd(other) > event.startMin);
    const cols = Math.max(...mates.map((other) => other.col)) + 1;
    for (const mate of mates) mate.cols = Math.max(mate.cols, cols);
  }
  return placed;
}

export function AgendaBoard({
  professionals,
  rooms,
  patients,
  hours,
  events,
  waiting,
  returns,
  items,
  money,
  payments,
  reminders,
  canFinance,
  dental,
  initialDay,
  publicHref,
}: {
  professionals: Person[];
  rooms: Room[];
  patients: PatientOpt[];
  hours: { professionalId: string; weekday: number; startMin: number; endMin: number }[];
  events: EventDto[];
  waiting: { id: string; patientId: string; patientName: string; notes: string | null; preferredDate: string | null; status: string }[];
  returns: { id: string; patientId: string; patientName: string; dueDate: string; reason: string; notes: string | null; status: string }[];
  items: { id: string; patientId: string; name: string; status: string }[];
  money: { id: string; patientId: string; title: string; status: string; kind: "orcamento" | "contrato" }[];
  payments: { id: string; patientId: string; appointmentId: string | null; amountCents: number; method: string; status: string }[];
  reminders: { appointmentId: string | null; body: string; when: string }[];
  canFinance: boolean;
  dental: boolean;
  initialDay: string;
  publicHref: string;
}) {
  const router = useRouter();
  const [day, setDay] = useState(initialDay);
  const [topo, setTopo] = useState<"tempo" | "calendario" | "retornos">("tempo");
  const [aba, setAba] = useState<"profissional" | "consultorio" | "fila" | "filtrar">("profissional");
  const [personId, setPersonId] = useState("todos");
  const [roomId, setRoomId] = useState("mapa");
  const [grade, setGrade] = useState<"detalhado" | "simples">("detalhado");
  const [mapa, setMapa] = useState(false);
  const [sideOpen, setSideOpen] = useState(false);
  // Em telas largas o painel com o mini calendário e os profissionais já abre aberto.
  useEffect(() => { if (window.innerWidth >= 1360) setSideOpen(true); }, []);
  const [filterSheet, setFilterSheet] = useState(false);
  // No celular o mini calendário abre numa folha sobre a tela, em vez de ocupar a lateral.
  const [dateSheet, setDateSheet] = useState(false);
  const [periodo, setPeriodo] = useState<"dia" | "semana" | "mes">("dia");

  function setPeriodoMode(p: "dia" | "semana" | "mes") {
    setPeriodo(p);
    if (p === "mes") { setTopo("calendario"); }
    else if (p === "semana") { setTopo("tempo"); setMapa(false); if (personId === "todos") setPersonId(professionals[0]?.id ?? "todos"); }
    else { setTopo("tempo"); setPersonId("todos"); setMapa(false); }
  }
  const [menu, setMenu] = useState<{ event: EventDto; x: number; y: number } | null>(null);
  const [edit, setEdit] = useState<EventDto | null>(null);
  const [novo, setNovo] = useState<{ start: string; end: string; professionalId: string; roomId: string; patientId?: string; returnId?: string } | null>(null);
  const [localEvents, setLocalEvents] = useState(events);
  const [localPatients, setLocalPatients] = useState(patients);
  useEffect(() => setLocalEvents(events), [events]);
  useEffect(() => setLocalPatients(patients), [patients]);
  const [compromisso, setCompromisso] = useState<{ start: string; end: string; professionalId: string } | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; lines: string[] } | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [filterDay, setFilterDay] = useState<"hoje" | "ontem" | "amanha">("hoje");
  const [filaAba, setFilaAba] = useState<"pendentes" | "hoje">("pendentes");
  const [searchOpen, setSearchOpen] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [legendOpen, setLegendOpen] = useState(false);

  const selected = shift(day, 0);
  const weekStart = shift(day, selected.dow === 0 ? -6 : 1 - selected.dow);
  const week = [0, 1, 2, 3, 4, 5, 6].map((offset) => shift(weekStart.iso, offset));
  const people = personId === "todos" ? professionals : professionals.filter((person) => person.id === personId);
  const weekMode = aba === "profissional" && personId !== "todos" && !mapa && topo !== "retornos";
  const roomWeek = aba === "consultorio" && roomId !== "mapa" && roomId !== "todos" && !mapa;

  const visible = localEvents;

  function openSlot(iso: string, minutes: number, person: string, room: string, duration: number, extra?: { patientId?: string; returnId?: string }) {
    const endMin = Math.min(minutes + duration, END_MIN);
    setEdit(null);
    setCompromisso(null);
    setNovo({
      start: `${iso}T${clock(minutes)}`,
      end: `${iso}T${clock(endMin)}`,
      professionalId: person || professionals[0]?.id || "",
      roomId: room || rooms[0]?.id || "",
      patientId: extra?.patientId,
      returnId: extra?.returnId,
    });
  }

  function nextFree(fromIso: string, preferred: string) {
    const person = preferred && preferred !== "todos" ? preferred : professionals[0]?.id ?? "";
    const now = clinicParts(new Date());
    for (let offset = 0; offset < 21; offset += 1) {
      const iso = shift(fromIso, offset).iso;
      const dow = shift(iso, 0).dow;
      const windows = hours.filter((hour) => hour.professionalId === person && hour.weekday === dow);
      for (const window of windows) {
        for (let start = window.startMin; start + 30 <= window.endMin; start += 15) {
          if (iso === now.isoDate && start < now.minutes) continue;
          const busy = localEvents.some((event) => {
            if (event.professionalId !== person || event.status === "cancelado") return false;
            const begin = saoPaulo(event.start);
            const finish = saoPaulo(event.end);
            return begin.date === iso && begin.minutes < start + 30 && finish.minutes > start;
          });
          if (!busy) return { iso, start };
        }
      }
    }
    return { iso: fromIso, start: START_MIN };
  }

  function eventsOn(iso: string, professional?: string, room?: string) {
    return visible.filter((event) => {
      const when = saoPaulo(event.start);
      if (when.date !== iso) return false;
      if (professional && event.professionalId !== professional) return false;
      if (room && event.roomId !== room) return false;
      return true;
    });
  }

  const columns = weekMode
    ? week.map((item) => ({ key: item.iso, title: item.week, iso: item.iso, personId, roomId: "" }))
    : roomWeek
      ? week.map((item) => ({ key: item.iso, title: item.week, iso: item.iso, personId: "", roomId }))
      : aba === "consultorio"
        ? rooms.map((room) => ({ key: room.id, title: room.name, iso: day, personId: "", roomId: room.id }))
        : people.map((person) => ({ key: person.id, title: person.name, iso: day, personId: person.id, roomId: "" }));

  const queue = waiting.filter((entry) => entry.status === "aguardando");
  const queueDone = waiting.filter((entry) => entry.status !== "aguardando");
  const months = [0, 1, 2, 3].map((offset) => {
    const [year, month] = day.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1 + offset, 1));
    return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
  });

  const filterIso = filterDay === "hoje" ? initialDay : filterDay === "ontem" ? shift(initialDay, -1).iso : shift(initialDay, 1).iso;
  const filtered = events.filter((event) => saoPaulo(event.start).date === filterIso);
  // Densidade estilo Google Calendar: ~96px por hora no dia, ~72px na semana
  // Altura por hora dentro da faixa usada pelo Google Calendar (20–120px/h):
  // 64px/h no dia, 48px/h na semana, para o dia inteiro caber sem rolagem longa.
  const slotPx = weekMode || roomWeek ? 12 : 16;
  const navStep = periodo === "dia" ? 1 : periodo === "semana" ? 7 : 30;
  const slotCount = (END_MIN - START_MIN) / 15;
  const trackHeight = slotCount * slotPx;

  // Linha do "agora", como no Google Calendar
  const [nowMin, setNowMin] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      const sp = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
      setNowMin(sp.getHours() * 60 + sp.getMinutes());
    };
    tick();
    const timer = setInterval(tick, 60000);
    return () => clearInterval(timer);
  }, []);

  async function runStatus(id: string, status: string) {
    const data = new FormData();
    data.set("id", id);
    data.set("status", status);
    setLocalEvents((current) => current.map((item) => item.id === id ? { ...item, status } : item));
    const result = await setAppointmentStatus(data);
    setHint(result.ok ? result.message ?? "Atualizado." : result.error);
    setMenu(null);
    router.refresh();
  }

  async function remove(event: EventDto) {
    const data = new FormData();
    data.set("id", event.id);
    const result = event.block ? await deleteAgendaBlock(data) : await deleteAppointment(data);
    setHint(result.ok ? "Excluído." : result.error);
    setMenu(null);
    router.refresh();
  }

  // Mini calendário reutilizado na lateral (desktop) e na folha de datas (celular).
  const miniCalendar = (
    <div className="gcal-mini">
      <div className="gcal-mini-head">
        <strong>{MONTH_LONG[Number(day.slice(5, 7)) - 1]} {day.slice(0, 4)}</strong>
        <button type="button" aria-label="Mês anterior" onClick={() => setDay(shift(day, -28).iso)}><span className="ms">chevron_left</span></button>
        <button type="button" aria-label="Próximo mês" onClick={() => setDay(shift(day, 28).iso)}><span className="ms">chevron_right</span></button>
      </div>
      <div className="gcal-mini-grid">
        {WEEK.map((name) => <span key={name}>{name.slice(0, 1)}</span>)}
        {(() => {
          const year = Number(day.slice(0, 4));
          const month = Number(day.slice(5, 7)) - 1;
          const pad = new Date(Date.UTC(year, month, 1)).getUTCDay();
          const total = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
          return [
            ...Array.from({ length: pad }, (_, index) => <i key={`pad-${index}`} />),
            ...Array.from({ length: total }, (_, index) => {
              const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(index + 1).padStart(2, "0")}`;
              const busy = localEvents.some((event) => saoPaulo(event.start).date === iso && event.status !== "cancelado");
              return (
                <button
                  key={iso}
                  type="button"
                  className={`${iso === day ? "is-on" : ""} ${iso === initialDay ? "is-today" : ""} ${busy ? "has-events" : ""}`}
                  onClick={() => { setDay(iso); setTopo("tempo"); setDateSheet(false); }}
                >
                  {index + 1}
                </button>
              );
            }),
          ];
        })()}
      </div>
    </div>
  );

  return (
    <div className="ag202" onClick={() => setMenu(null)}>
      {/* ── Barra única de controle, no modelo do Google Calendar ── */}
      <header className="gcal-bar">
        <button type="button" className="gcal-today" onClick={() => setDay(initialDay)}>Hoje</button>
        <div className="gcal-step">
          <button type="button" aria-label="Período anterior" onClick={() => setDay(shift(day, -navStep).iso)}><span className="ms">chevron_left</span></button>
          <button type="button" aria-label="Próximo período" onClick={() => setDay(shift(day, navStep).iso)}><span className="ms">chevron_right</span></button>
        </div>
        <h1 className="gcal-period">
          <span className="gcal-period-full">
            {periodo === "dia"
              ? `${Number(day.slice(8))} de ${MONTH_LONG[Number(day.slice(5, 7)) - 1]} de ${day.slice(0, 4)}`
              : `${MONTH_LONG[Number(day.slice(5, 7)) - 1]} de ${day.slice(0, 4)}`}
          </span>
          {/* versão curta, usada só no celular */}
          <span className="gcal-period-short">
            {periodo === "dia"
              ? `${Number(day.slice(8))} ${MONTH_LONG[Number(day.slice(5, 7)) - 1].slice(0, 3)} ${day.slice(0, 4)}`
              : `${MONTH_LONG[Number(day.slice(5, 7)) - 1].slice(0, 3)} ${day.slice(0, 4)}`}
          </span>
          <em>{periodo === "dia" ? selected.weekLong : null}</em>
        </h1>
        <button type="button" className="gcal-datebtn" aria-label="Escolher data" onClick={() => setDateSheet(true)}>
          <span className="ms">calendar_month</span>
        </button>
        <span className="gcal-fill" />
        <select
          className="gcal-scope"
          aria-label="Modo de visualização"
          value={aba}
          onChange={(change) => {
            const value = change.target.value as typeof aba;
            if (value === "consultorio") { setAba("consultorio"); setMapa(true); setRoomId("mapa"); }
            else { setAba(value); setMapa(false); }
          }}
        >
          <option value="profissional">Por profissional</option>
          <option value="consultorio">Por consultório</option>
          <option value="fila">Fila de espera</option>
          <option value="filtrar">Filtrar</option>
        </select>
        <div className="gcal-seg">
          <button type="button" className={periodo === "dia" ? "is-on" : ""} onClick={() => setPeriodoMode("dia")}>Dia</button>
          <button type="button" className={periodo === "semana" ? "is-on" : ""} onClick={() => setPeriodoMode("semana")}>Semana</button>
          <button type="button" className={periodo === "mes" ? "is-on" : ""} onClick={() => setPeriodoMode("mes")}>Mês</button>
        </div>
        <div className="gcal-tools">
          <button type="button" className={topo === "retornos" ? "is-on" : ""} aria-label="Retornos" title="Retornos pendentes" onClick={() => setTopo("retornos")}>
            <span className="ms">assignment_return</span>
            {returns.length > 0 ? <b>{returns.length}</b> : null}
          </button>
          <button type="button" aria-label="Gerar link público" title="Gerar link público" onClick={() => setLinkOpen(true)}><span className="ms">link</span></button>
          <button type="button" aria-label="Ajuda" title="Legenda da agenda" className={legendOpen ? "is-on" : ""} onClick={() => setLegendOpen((v) => !v)}><span className="ms">info</span></button>
          <button type="button" aria-label="Atualizar" title="Atualizar" onClick={() => router.refresh()}><span className="ms">refresh</span></button>
          <button type="button" aria-label="Modo janela" title="Modo janela" onClick={() => document.documentElement.classList.toggle("is-window")}><span className="ms">open_in_full</span></button>
        </div>
        <button type="button" className="gcal-create" aria-label="Criar novo agendamento" title="Criar novo agendamento" onClick={() => { const slot = nextFree(day, personId); openSlot(slot.iso, slot.start, personId !== "todos" ? personId : professionals[0]?.id ?? "", rooms[0]?.id ?? "", 30); }}>
          <span className="ms">add</span> Criar
        </button>
      </header>

      {topo === "calendario" ? (
        <div className="ag202-months">
          <button type="button" className="hoje" onClick={() => setDay(initialDay)}>Hoje</button>
          {months.map((month) => {
            const first = new Date(Date.UTC(month.year, month.month, 1));
            const startPad = first.getUTCDay();
            const days = new Date(Date.UTC(month.year, month.month + 1, 0)).getUTCDate();
            return (
              <div key={`${month.year}-${month.month}`}>
                <strong>{MONTH_LONG[month.month]} {month.year}</strong>
                <div className="ag202-month-grid">
                  {WEEK.map((name) => <span key={name}>{name}</span>)}
                  {Array.from({ length: startPad }, (_, index) => <i key={`e-${index}`} />)}
                  {Array.from({ length: days }, (_, index) => {
                    const iso = `${month.year}-${String(month.month + 1).padStart(2, "0")}-${String(index + 1).padStart(2, "0")}`;
                    const count = localEvents.filter((event) => saoPaulo(event.start).date === iso && event.status !== "cancelado").length;
                    return <button key={iso} type="button" className={iso === day ? "is-on" : ""} onClick={() => { setDay(iso); setTopo("tempo"); }}>{index + 1}{count ? <small>{count}</small> : null}</button>;
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {topo === "retornos" ? (
        <section className="ag202-panel">
          <h2>Retornos pendentes</h2>
          {returns.length === 0 ? <p className="ag202-empty">Nenhum retorno pendente.</p> : returns.map((item) => (
            <article key={item.id} className="ag202-return">
              <strong>{item.dueDate.split("-").reverse().join("/")}</strong>
              <div>
                <b>{item.patientName}</b>
                <p>{item.reason}</p>
                {item.notes ? <p>{item.notes}</p> : null}
                <button type="button" onClick={() => openSlot(item.dueDate < initialDay ? initialDay : item.dueDate, 9 * 60, professionals[0]?.id ?? "", rooms[0]?.id ?? "", 30, { patientId: item.patientId, returnId: item.id })}>Agendar</button>
              </div>
            </article>
          ))}
        </section>
      ) : aba === "fila" ? (
        <section className="ag202-panel ag202-filter">
          <aside>
            <button type="button" className={filaAba === "pendentes" ? "is-on" : ""} onClick={() => setFilaAba("pendentes")}>Pendentes</button>
            <button type="button" className={filaAba === "hoje" ? "is-on" : ""} onClick={() => setFilaAba("hoje")}>Resolvidos Hoje</button>
          </aside>
          <div>
          <h2>{filaAba === "pendentes" ? "Fila de Espera - Pendentes" : "Fila de Espera - Resolvidos Hoje"}</h2>
          {(filaAba === "pendentes" ? queue : queueDone).length === 0 ? <p className="ag202-empty">Ninguém nessa Fila de Espera</p> : (filaAba === "pendentes" ? queue : queueDone).map((entry) => (
            <article key={entry.id} className="ag202-return">
              <div>
                <b>{entry.patientName}</b>
                <p>{entry.notes} {entry.preferredDate ? `· ${entry.preferredDate.split("-").reverse().join("/")}` : ""}</p>
                {filaAba === "pendentes" ? <button type="button" onClick={() => openSlot(day, START_MIN, professionals[0]?.id ?? "", rooms[0]?.id ?? "", 30, { patientId: entry.patientId })}>Encaixar</button> : null}
              </div>
            </article>
          ))}
          {filaAba === "pendentes" ? <ActionForm action={addWaiting} submitLabel="Cadastrar">
            <Field label="Paciente">
              <select name="patientId" className={controlClass} required>
                <option value="">Selecione</option>
                {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}
              </select>
            </Field>
            <Field label="Profissional">
              <select name="professionalId" className={controlClass}>
                <option value="">Qualquer um</option>
                {professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </Field>
            <Field label="Data preferida"><input name="preferredDate" placeholder="dd/mm/aaaa" className={controlClass} /></Field>
            <Field label="Observação"><input name="notes" className={controlClass} /></Field>
          </ActionForm> : null}
          </div>
        </section>
      ) : aba === "filtrar" ? (
        <section className="ag202-panel ag202-filter">
          <aside>
            <button type="button" className={searchOpen ? "is-on" : ""} onClick={() => setSearchOpen(true)}>Pesquisar</button>
            <button type="button" className={filterDay === "ontem" ? "is-on" : ""} onClick={() => { setFilterDay("ontem"); setSearchOpen(false); }}>Ontem <b className="ag202-seal is-ontem">ONTEM</b></button>
            <button type="button" className={filterDay === "hoje" ? "is-on" : ""} onClick={() => { setFilterDay("hoje"); setSearchOpen(false); }}>Hoje <b className="ag202-seal is-hoje">HOJE</b></button>
            <button type="button" className={filterDay === "amanha" ? "is-on" : ""} onClick={() => { setFilterDay("amanha"); setSearchOpen(false); }}>Amanhã <b className="ag202-seal is-amanha">AMANHÃ</b></button>
          </aside>
          <div>
            {searchOpen ? (
              <form className="ag202-search" onSubmit={(event) => event.preventDefault()}>
                <h2>Pesquisar Agendamentos</h2>
                <label>Período<input placeholder="dd/mm/aaaa" /> <input placeholder="dd/mm/aaaa" /></label>
                <label>Nome do Paciente<input placeholder="Pesquisar Paciente" /></label>
                <label>Profissional<select>{professionals.map((person) => <option key={person.id}>{person.name}</option>)}</select></label>
                <label>Tipo de Atendimento<select>{APPOINTMENT_TYPES.map((type) => <option key={type}>{APPOINTMENT_TYPE_LABEL[type]}</option>)}</select></label>
                <fieldset>
                  <legend>Opções</legend>
                  {["Compromissos", "Confirmados", "Desmarcados", "Desmarcados s/ Reagendamento", "Faltas", "Faltas s/ Reagendamento", "Reagendados", "Atendidos", "Pacientes Novos", "Pendências", "Particular"].map((label) => (
                    <label key={label}><input type="checkbox" /> {label}</label>
                  ))}
                </fieldset>
              </form>
            ) : (
              <>
                <h2>{filterDay === "hoje" ? "Aguardando Para Hoje" : filterDay === "ontem" ? "Agendados de Ontem" : "Agendados de Amanhã"}</h2>
                <p className="ag202-total">{filtered.length} Total de Agendamentos</p>
                <div className="ag-bars">
                  {[
                    ["Compromissos", filtered.filter((event) => event.type === "compromisso").length],
                    ["Confirmados", filtered.filter((event) => event.status === "confirmado").length],
                    ["Desmarcados", filtered.filter((event) => event.status === "cancelado").length],
                    ["Atendidos", filtered.filter((event) => event.status === "concluido").length],
                    ["Faltas", filtered.filter((event) => event.status === "faltou").length],
                    ["Particular", filtered.filter((event) => !event.convenio && event.type !== "compromisso").length],
                    ["Convênios", filtered.filter((event) => event.convenio).length],
                  ].map(([label, count]) => (
                    <div key={String(label)}><span>{label}</span><i style={{ width: `${filtered.length ? Math.round((Number(count) / filtered.length) * 100) : 0}%` }} /><b>{count}</b></div>
                  ))}
                </div>
                <div className="ag-bars">
                  <strong>Atendentes</strong>
                  {professionals.map((person) => {
                    const count = filtered.filter((event) => event.professionalId === person.id).length;
                    return <div key={person.id}><span>{person.name}</span><i style={{ width: `${filtered.length ? Math.round((count / filtered.length) * 100) : 0}%` }} /><b>{filtered.length ? Math.round((count / filtered.length) * 100) : 0}%</b></div>;
                  })}
                </div>
                <ul>
                  {filtered.map((event) => (
                    <li key={event.id}>{clock(saoPaulo(event.start).minutes)} · {event.patientName} · {event.status}</li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </section>
      ) : (
        <div className={`ag202-body${sideOpen ? "" : " side-collapsed"}`}>
          <aside className={`ag202-side${sideOpen ? "" : " is-collapsed"}`}>
            <button type="button" className="ag202-side-toggle" aria-label={sideOpen ? "Recolher painel" : "Expandir painel"} onClick={() => setSideOpen((v) => !v)}>
              <span className="ms">{sideOpen ? "chevron_left" : "chevron_right"}</span>
            </button>
            {miniCalendar}
            <strong className="gcal-side-label">Agendas</strong>
            <button type="button" className={mapa ? "is-on" : ""} onClick={() => setMapa(true)}><span className="ms">grid_view</span> Mapa de disponibilidade</button>
            {aba === "consultorio" ? (
              <button type="button" className={roomId === "todos" ? "is-on" : ""} onClick={() => { setRoomId("todos"); setMapa(false); }}><span className="ms">meeting_room</span> Todos os consultórios</button>
            ) : (
              <button type="button" className={personId === "todos" ? "is-on" : ""} onClick={() => { setPersonId("todos"); setMapa(false); }}><span className="ms">groups</span> Todos os Profissionais</button>
            )}
            {(aba === "consultorio" ? rooms : professionals).map((item) => {
              const count = eventsOn(day, aba === "consultorio" ? undefined : item.id, aba === "consultorio" ? item.id : undefined).length;
              const active = aba === "consultorio" ? roomId === item.id : personId === item.id;
              const person = professionals.find((entry) => entry.id === item.id);
              return (
                <button key={item.id} type="button" className={active ? "is-on person" : "person"} onClick={() => { if (aba === "consultorio") setRoomId(item.id); else setPersonId(item.id); setMapa(false); }}>
                  <i>{item.name.replace(/^(Dr\.|Dra\.)\s*/i, "").slice(0, 1)}</i>
                  <span><b>{item.name}</b>{person ? <small>{person.specialty}</small> : null}</span>
                  {count > 0 ? <em>{count}</em> : null}
                </button>
              );
            })}
          </aside>
          {mapa ? (
            <Mapa day={day} professionals={aba === "consultorio" ? [] : professionals} rooms={aba === "consultorio" ? rooms : []} events={visible} hours={hours} />
          ) : (
          <div className="ag202-gridwrap">
            <div className="gcal-gridbar">
              <strong>{weekMode ? people[0]?.name : roomWeek ? rooms.find((room) => room.id === roomId)?.name : aba === "consultorio" ? "Consultórios" : "Todos os profissionais"}</strong>
              <div className="ag202-view">
                <button type="button" className={grade === "detalhado" ? "is-on" : ""} onClick={() => setGrade("detalhado")}>Detalhado</button>
                <button type="button" className={grade === "simples" ? "is-on" : ""} onClick={() => setGrade("simples")}>Compacto</button>
              </div>
            </div>
            <div className="ag202-scroll">
              <div className="ag202-cols" style={{ gridTemplateColumns: `64px repeat(${columns.length}, minmax(200px, 1fr))` }}>
                <div className="ag202-corner" />
                {columns.map((column) => {
                  const when = shift(column.iso, 0);
                  return (
                    <header
                      key={`${column.key}-h`}
                      className={weekMode || roomWeek
                        ? `is-day${column.iso === initialDay ? " is-today" : ""}${column.iso === day ? " is-on" : ""}`
                        : "is-person"}
                      style={weekMode || roomWeek ? { backgroundColor: column.iso === day ? undefined : DAY_HEADER_BG[when.dow] } : undefined}
                    >
                      {weekMode || roomWeek ? <><em>{when.week.toUpperCase()}</em><b>{when.num}</b></> : <b>{column.title}</b>}
                    </header>
                  );
                })}
                <div className="ag202-hours" style={{ height: trackHeight }}>
                  {Array.from({ length: 16 }, (_, index) => <span key={index} style={{ top: index * slotPx * 4 }}>{clock(START_MIN + index * 60)}</span>)}
                </div>
                {columns.map((column) => {
                  const list = eventsOn(column.iso, column.personId || undefined, column.roomId || undefined).map((event) => {
                    const start = saoPaulo(event.start);
                    const end = saoPaulo(event.end);
                    return { ...event, startMin: start.minutes, endMin: end.minutes };
                  });
                  const placed = place(list, ((grade === "simples" ? 20 : slotPx) / slotPx) * 15);
                  return (
                    <div key={column.key} className="ag202-track" style={{ height: trackHeight }}>
                      {column.iso === initialDay && nowMin !== null && nowMin >= START_MIN && nowMin <= END_MIN ? (
                        <div className="gcal-now" style={{ top: ((nowMin - START_MIN) / 15) * slotPx }} aria-hidden />
                      ) : null}
                      {Array.from({ length: slotCount }, (_, index) => {
                        const minutes = START_MIN + index * 15;
                        const when = shift(column.iso, 0);
                        const hint = `Marcar Agendamento para ${when.iso.slice(8)}-${when.iso.slice(5, 7)}-${when.iso.slice(0, 4)} ${when.weekLong} ${clock(minutes)} às ${clock(minutes + 15)}`;
                        return (
                          <button
                            key={index}
                            type="button"
                            className={`ag202-slot ${index % 4 === 0 ? "hour" : "quarter"}`}
                            style={{ top: index * slotPx, height: slotPx }}
                            title={hint}
                            data-hint={hint}
                            onClick={() => openSlot(column.iso, minutes, column.personId, column.roomId, 15)}
                          >
                            <span>+</span>
                          </button>
                        );
                      })}
                      {placed.map((event) => {
                        const top = ((Math.max(event.startMin, START_MIN) - START_MIN) / 15) * slotPx;
                        const height = Math.max(grade === "simples" ? 20 : slotPx, ((event.endMin - event.startMin) / 15) * slotPx);
                        const width = 100 / event.cols;
                        const span = `${clock(event.startMin).replace(/^0/, "")} a ${clock(event.endMin).replace(/^0/, "")} (${event.endMin - event.startMin}min)`;
                        const isBlock = event.type === "compromisso" || event.block;
                        const proColor = isBlock ? "#8B5CF6" : (professionals.find((p) => p.id === event.professionalId)?.color ?? "#2267b8");
                        const cardStyle = {
                          "--card-pro": proColor,
                          top,
                          height,
                          left: `calc(${event.col * width}% + 2px)`,
                          width: `calc(${width}% - 4px)`,
                          ...(event.status === "cancelado" || event.status === "faltou" ? { opacity: 0.6 } : {}),
                          ...(isBlock ? { borderLeftStyle: "dashed" as const } : {}),
                        } as React.CSSProperties;
                        return (
                          <button
                            key={event.id}
                            type="button"
                            className={`ag202-card ${grade === "simples" ? "is-simple" : ""} ${event.convenio ? "is-convenio" : ""} ${height < 44 ? "is-short" : ""} ${event.cols > 1 ? "is-split" : ""}`}
                            data-status={isBlock ? undefined : event.status}
                            style={cardStyle}
                            onClick={(click) => { click.stopPropagation(); setMenu({ event, x: click.clientX, y: click.clientY }); }}
                            onMouseEnter={(hover) => setTip({
                              x: hover.clientX,
                              y: hover.clientY,
                              lines: [
                                event.type === "compromisso" ? (event.notes || "Compromisso") : `${event.patientName} - ${event.code}`,
                                event.type === "compromisso" || event.block ? "Compromisso" : event.status === "concluido" ? "Já foi Atendido" : event.status === "faltou" ? "Faltou" : event.status === "cancelado" ? "Foi Desmarcado" : event.status === "confirmado" ? "(CONFIRMADO)" : "(PENDENTE)",
                                event.allDay ? "Dia todo" : span,
                                event.procedure || event.notes || "Sem procedimento",
                              ],
                            })}
                            onMouseLeave={() => setTip(null)}
                          >
                            <strong>{event.type === "compromisso" ? (event.notes || "Compromisso") : event.patientName}</strong>
                            {grade === "detalhado" ? <em>{event.allDay ? "Dia todo" : `${clock(event.startMin).replace(/^0/, "")} – ${clock(event.endMin).replace(/^0/, "")}`}</em> : null}
                            {grade === "detalhado" && event.phone && event.type !== "compromisso" ? <em className="ag202-phone">{event.phone}</em> : null}
                            {grade === "detalhado" && !isBlock ? <b className={`ag202-sbadge ag202-sbadge-${event.status}`}>{STATUS_LABEL[event.status] ?? ""}</b> : null}
                            <span className="ag202-more" aria-hidden="true">⋮</span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          )}
        </div>
      )}

      {legendOpen ? (
        <footer className="agenda-legend">
          <div>
            <span className="swatch swatch-tipo" /> Tipo de Atendimento
            <span className="swatch swatch-compromisso" /> Compromisso
            <span className="swatch swatch-convenio" /> Convênio
          </div>
          <div>
            <i className="dot pendente" /> Pendente
            <i className="dot confirmado" /> Confirmado
            <i className="dot atendido" /> Atendido
            <i className="dot falta" /> Falta
            <i className="dot cancelado" /> Cancelado / Desistiu
          </div>
          <div className="muted"><span className="ms">videocam</span> Teleconsulta <span className="ms">language</span> Online <span className="ms">repeat</span> Recorrente</div>
        </footer>
      ) : null}
      {hint ? <p className="ag202-note">{hint}</p> : null}

      {/* Mobile filter FAB + bottom sheet */}
      <button type="button" className="ag202-filter-fab" aria-label="Filtros da agenda" onClick={(e) => { e.stopPropagation(); setFilterSheet(true); }}>
        <span className="ms">filter_alt</span>
      </button>
      {filterSheet ? (
        <div className="ag202-filter-sheet" onClick={() => setFilterSheet(false)}>
          <div className="ag202-filter-panel" onClick={(e) => e.stopPropagation()}>
            <div className="ag202-filter-handle" />
            <p className="ag202-filter-title">Período</p>
            <div className="ag202-filter-row">
              <button type="button" className={periodo === "dia" ? "is-on" : ""} onClick={() => { setPeriodoMode("dia"); setFilterSheet(false); }}><span className="ms">calendar_view_day</span> Dia</button>
              <button type="button" className={periodo === "semana" ? "is-on" : ""} onClick={() => { setPeriodoMode("semana"); setFilterSheet(false); }}><span className="ms">event</span> Semana</button>
              <button type="button" className={periodo === "mes" ? "is-on" : ""} onClick={() => { setPeriodoMode("mes"); setFilterSheet(false); }}><span className="ms">calendar_month</span> Mês</button>
            </div>
            <p className="ag202-filter-title">Mais opções</p>
            <div className="ag202-filter-row">
              <button type="button" className={topo === "retornos" ? "is-on" : ""} onClick={() => { setTopo("retornos"); setFilterSheet(false); }}><span className="ms">assignment_return</span> Retornos{returns.length > 0 ? <b> {returns.length}</b> : null}</button>
            </div>
            <p className="ag202-filter-title">Ver por</p>
            <div className="ag202-filter-row">
              <button type="button" className={aba === "profissional" ? "is-on" : ""} onClick={() => { setAba("profissional"); setMapa(false); setFilterSheet(false); }}><span className="ms">person</span> Profissional</button>
              <button type="button" className={aba === "consultorio" ? "is-on" : ""} onClick={() => { setAba("consultorio"); setMapa(true); setRoomId("mapa"); setFilterSheet(false); }}><span className="ms">meeting_room</span> Consultório</button>
              <button type="button" className={aba === "fila" ? "is-on" : ""} onClick={() => { setAba("fila"); setFilterSheet(false); }}><span className="ms">groups</span> Fila de Espera</button>
              <button type="button" className={aba === "filtrar" ? "is-on" : ""} onClick={() => { setAba("filtrar"); setFilterSheet(false); }}><span className="ms">filter_alt</span> Filtrar</button>
            </div>
            <p className="ag202-filter-title">Detalhe</p>
            <div className="ag202-filter-row">
              <button type="button" className={grade === "detalhado" ? "is-on" : ""} onClick={() => { setGrade("detalhado"); setFilterSheet(false); }}>Detalhado</button>
              <button type="button" className={grade === "simples" ? "is-on" : ""} onClick={() => { setGrade("simples"); setFilterSheet(false); }}>Simplificado</button>
            </div>
            <button type="button" className="ag202-filter-close" onClick={() => setFilterSheet(false)}>Fechar</button>
          </div>
        </div>
      ) : null}

      {/* Folha com o calendário do mês — usada no celular */}
      {dateSheet ? (
        <div className="gcal-date-sheet" onClick={() => setDateSheet(false)}>
          <div className="gcal-date-panel" onClick={(e) => e.stopPropagation()}>
            {miniCalendar}
            <div className="gcal-date-actions">
              <button type="button" onClick={() => { setDay(initialDay); setTopo("tempo"); setDateSheet(false); }}>Ir para hoje</button>
              <button type="button" className="is-ghost" onClick={() => setDateSheet(false)}>Fechar</button>
            </div>
          </div>
        </div>
      ) : null}

      {menu ? (
        <Modal variant="menu" label="Ações do bloco" onClose={() => setMenu(null)} panelClassName="ag202-menu" panelStyle={{ left: Math.min(menu.x, 1100), top: menu.y }}>
          <button type="button" onClick={() => { setEdit(menu.event); setMenu(null); }}>Editar</button>
          <button type="button" disabled={menu.event.status === "confirmado" || menu.event.type === "compromisso"} onClick={() => runStatus(menu.event.id, "confirmado")}>Confirmar</button>
          <button type="button" disabled={menu.event.type === "compromisso"} onClick={() => runStatus(menu.event.id, "cancelado")}>Desmarcar</button>
          <button type="button" className="danger" onClick={() => { if (window.confirm(menu.event.block ? "Excluir este compromisso?" : "Excluir este agendamento?")) void remove(menu.event); }}>Excluir</button>
        </Modal>
      ) : null}

      {novo || edit || compromisso ? (
        <AppointmentDialog
          patients={localPatients}
          professionals={professionals}
          rooms={rooms}
          items={items}
          returns={returns}
          money={money}
          payments={payments}
          reminders={reminders}
          events={localEvents}
          canFinance={canFinance}
          dental={dental}
          start={(edit ? toDateTimeLocal(new Date(edit.start)) : compromisso?.start ?? novo?.start) ?? `${day}T08:00`}
          end={(edit ? toDateTimeLocal(new Date(edit.end)) : compromisso?.end ?? novo?.end) ?? `${day}T08:30`}
          professionalId={edit?.professionalId ?? compromisso?.professionalId ?? novo?.professionalId ?? ""}
          roomId={edit?.roomId ?? novo?.roomId ?? rooms[0]?.id ?? ""}
          patientId={novo?.patientId}
          returnId={novo?.returnId}
          event={edit}
          block={Boolean(compromisso || edit?.block)}
          onClose={() => { setNovo(null); setEdit(null); setCompromisso(null); }}
          onPatient={(patient) => setLocalPatients((current) => current.some((item) => item.id === patient.id) ? current : [patient, ...current])}
          onSaved={(saved, notice) => {
            setLocalEvents((current) => [...current.filter((item) => item.id !== saved.id), saved]);
            setHint(notice ?? null);
            setNovo(null);
            setEdit(null);
            setCompromisso(null);
            router.refresh();
          }}
          onMany={(saved) => {
            setLocalEvents((current) => [...current.filter((item) => !saved.some((next) => next.id === item.id)), ...saved]);
            setNovo(null);
            setEdit(null);
            setCompromisso(null);
            router.refresh();
          }}
        />
      ) : null}

      {tip ? (
        <div className="ag202-tip" style={{ left: tip.x, top: tip.y }}>
          {tip.lines.map((line) => <p key={line}>{line}</p>)}
        </div>
      ) : null}

      {linkOpen ? (
        <Modal label="Gerar link público" onClose={() => setLinkOpen(false)} panelClassName="ag-dialog">
            <h2 className="co-title text-[22px]">Gerar link público</h2>
            <p>A página mostra só os horários livres. Nenhum nome de paciente aparece.</p>
            {publicHref ? <a className="text-[#0F4A9A]" href={publicHref}>{publicHref}</a> : <p>O link desta clínica ainda não foi publicado.</p>}
        </Modal>
      ) : null}

    </div>
  );
}

function Mapa({
  day,
  events,
}: {
  day: string;
  professionals: Person[];
  rooms: Room[];
  events: EventDto[];
  hours: { professionalId: string; weekday: number; startMin: number; endMin: number }[];
}) {
  const base = shift(day, 0);
  const monday = shift(base.iso, base.dow === 0 ? -6 : 1 - base.dow);
  const days = [0, 1, 2, 3, 4].map((offset) => shift(monday.iso, offset));
  const quarters = [0, 15, 30, 45];
  return (
    <div className="ag202-map">
      <h2>Mapa Disponibilidade</h2>
      <table>
        <thead>
          <tr>
            <th>Horário</th>
            {days.map((item) => (
              <th key={item.iso}>
                <span className="ag-map-day">
                  <small>{item.week}</small>
                  <b>{item.num} {item.mon.toUpperCase()}/{item.iso.slice(2, 4)}</b>
                </span>
                <span className="ag-map-quarters">{quarters.map((quarter) => <em key={quarter}>{String(quarter).padStart(2, "0")}</em>)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 14 }, (_, index) => START_MIN + index * 60).map((hour) => (
            <tr key={hour}>
              <td>{clock(hour)}</td>
              {days.map((item) => (
                <td key={item.iso}>
                  <span className="ag-map-quarters">
                    {quarters.map((quarter) => {
                      const start = hour + quarter;
                      const count = events.filter((event) => {
                        const when = saoPaulo(event.start);
                        const end = saoPaulo(event.end);
                        return event.status !== "cancelado" && when.date === item.iso && when.minutes < start + 15 && end.minutes > start;
                      }).length;
                      const label = `${item.num}-${item.mon} / ${clock(start)} às ${clock(start + 15)}`;
                      return <em key={quarter} className={count ? "busy" : "free"} title={`Agendamentos deste intervalo / ${label}`}>{count || ""}</em>;
                    })}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
