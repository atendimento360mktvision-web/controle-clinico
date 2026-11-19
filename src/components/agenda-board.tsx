"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clinicParts, parseClinicDateTime, toDateTimeLocal } from "@/lib/format";
import { APPOINTMENT_TYPE_LABEL, APPOINTMENT_TYPES } from "@/lib/constants";
import { addWaiting, concludeAppointment, deleteAgendaBlock, deleteAppointment, markAbsence, saveAgendaBlock, saveAppointment, setAppointmentStatus } from "@/server/actions/clinical";
import { ActionForm } from "./action-form";
import { Field, controlClass } from "./fields";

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
};

type Person = { id: string; name: string; color: string; specialty: string };
type Room = { id: string; name: string };
type PatientOpt = { id: string; name: string; phone: string; code: string };

const START_MIN = 8 * 60;
const END_MIN = 23 * 60;
const WEEK = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const WEEK_UP = ["DOMINGO", "SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "SÁBADO"];
const WEEK_LONG = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const MONTH = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const MONTH_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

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

function cardLook(status: string, type: string) {
  if (type === "compromisso") return { background: "#fff", borderLeft: "4px dashed #8B5CF6", boxShadow: "inset 0 0 0 1.5px #8B5CF6", fontStyle: "italic" as const };
  if (status === "cancelado") return { background: "#FCECBE", borderLeft: "4px solid #808080" };
  if (status === "faltou") return { background: "#F8D8D5", borderLeft: "4px solid #008000" };
  if (status === "concluido" || status === "em_atendimento" || status === "chegou") return { background: "#C2E9D7", borderLeft: "4px solid #008000" };
  if (status === "confirmado") return { background: "#EEEEEE", borderLeft: "4px solid #008000" };
  return { background: "#F7F7F8", borderLeft: "4px solid #D9DADF" };
}

function place<T extends { startMin: number; endMin: number }>(events: T[]) {
  const sorted = [...events].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  const placed: (T & { col: number; cols: number })[] = [];
  const columnsEnd: number[] = [];
  for (const event of sorted) {
    let col = columnsEnd.findIndex((end) => end <= event.startMin);
    if (col === -1) {
      col = columnsEnd.length;
      columnsEnd.push(event.endMin);
    } else columnsEnd[col] = event.endMin;
    placed.push({ ...event, col, cols: 1 });
  }
  for (const event of placed) {
    const mates = placed.filter((other) => other.startMin < event.endMin && other.endMin > event.startMin);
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
  catalog,
  initialDay,
  publicHref,
}: {
  professionals: Person[];
  rooms: Room[];
  patients: PatientOpt[];
  hours: { professionalId: string; weekday: number; startMin: number; endMin: number }[];
  events: EventDto[];
  waiting: { id: string; patientId: string; patientName: string; notes: string | null; preferredDate: string | null; status: string }[];
  returns: { id: string; patientName: string; dueDate: string; reason: string; notes: string | null }[];
  items: { id: string; patientId: string; name: string; regionCode: string | null }[];
  catalog: { id: string; name: string }[];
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
  const [menu, setMenu] = useState<{ event: EventDto; x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [edit, setEdit] = useState<EventDto | null>(null);
  const [novo, setNovo] = useState<{ start: string; end: string; professionalId: string } | null>(null);
  const [compromisso, setCompromisso] = useState<{ start: string; end: string; professionalId: string } | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; lines: string[] } | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [chosenPatient, setChosenPatient] = useState("");
  const [filterDay, setFilterDay] = useState<"hoje" | "ontem" | "amanha">("hoje");
  const [filaAba, setFilaAba] = useState<"pendentes" | "hoje">("pendentes");
  const [searchOpen, setSearchOpen] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  const strip = Array.from({ length: 24 }, (_, index) => shift(day, index - 10));
  const selected = shift(day, 0);
  const weekStart = shift(day, selected.dow === 0 ? -6 : 1 - selected.dow);
  const week = [0, 1, 2, 3, 4].map((offset) => shift(weekStart.iso, offset));
  const people = personId === "todos" ? professionals : professionals.filter((person) => person.id === personId);
  const weekMode = aba === "profissional" && personId !== "todos" && !mapa && topo !== "retornos";
  const roomWeek = aba === "consultorio" && roomId !== "mapa" && roomId !== "todos" && !mapa;

  const visible = events;

  useEffect(() => {
    if (!menu) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null);
    };
    const onPointer = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenu(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [menu]);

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
  const slotPx = weekMode || roomWeek ? 46 : 28;
  const slotCount = (END_MIN - START_MIN) / 15;
  const trackHeight = slotCount * slotPx;

  async function runStatus(id: string, status: string) {
    const data = new FormData();
    data.set("id", id);
    data.set("status", status);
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

  const foundPatients = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return patients.slice(0, 6);
    return patients.filter((patient) => `${patient.name} ${patient.phone} ${patient.code}`.toLowerCase().includes(text)).slice(0, 8);
  }, [patients, query]);

  return (
    <div className="ag202" onClick={() => setMenu(null)}>
      <header className="ag202-title">
        <h1 className="co-title"><span className="ms">calendar_month</span> Agendamentos</h1>
        <div>
          <button type="button" aria-label="Ajuda" title="Faixa de datas, abas Por Profissional, Por Consultório, Fila de Espera e Filtrar. No cartão: Editar, Confirmar, Desmarcar e Excluir."><span className="ms">info</span></button>
          <button type="button" aria-label="Atualizar" onClick={() => router.refresh()}><span className="ms">refresh</span></button>
          <button type="button" aria-label="Modo janela" title="Modo janela" onClick={() => document.documentElement.classList.toggle("is-window")}><span className="ms">open_in_full</span></button>
        </div>
      </header>
      <div className="ag202-modes">
        <button type="button" className={topo === "tempo" ? "pill is-on" : "pill"} onClick={() => setTopo("tempo")}><span className="ms">calendar_view_day</span> Linha do Tempo</button>
        <button type="button" className={topo === "calendario" ? "icon is-on" : "icon"} aria-label="Calendário de meses" onClick={() => setTopo("calendario")}><span className="ms">calendar_month</span></button>
        <button type="button" className={topo === "retornos" ? "icon is-on" : "icon"} aria-label="Retornos" onClick={() => setTopo("retornos")}>
          <span className="ms">assignment_return</span>
          {returns.length > 0 ? <b>{returns.length}</b> : null}
        </button>
        <button type="button" className="ag202-plus" aria-label="Novo Agendamento" onClick={() => { setNovo({ start: `${day}T08:00`, end: `${day}T08:30`, professionalId: personId !== "todos" ? personId : professionals[0]?.id ?? "" }); setChosenPatient(""); setQuery(""); }}>
          <span className="ms">add</span>
        </button>
        <button type="button" className="ag202-plus" aria-label="Gerar link público" onClick={() => setLinkOpen(true)}><span className="ms">link</span></button>
      </div>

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
                    return <button key={iso} type="button" className={iso === day ? "is-on" : ""} onClick={() => setDay(iso)}>{index + 1}</button>;
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : topo !== "retornos" ? (
        <div className="ag202-strip">
          <button type="button" className="nav" aria-label="Dias anteriores" onClick={() => setDay(shift(day, -7).iso)}><span className="ms">chevron_left</span></button>
          <button type="button" className="hoje" onClick={() => setDay(initialDay)}>Hoje</button>
          {strip.map((item) => {
            const busy = events.some((event) => saoPaulo(event.start).date === item.iso && event.status !== "cancelado");
            return (
              <button key={item.iso} type="button" className={`day ${item.iso === day ? "is-on" : ""} ${item.dow === 0 || item.dow === 6 ? "is-weekend" : ""} ${item.iso === initialDay && item.iso !== day ? "is-today" : ""}`} onClick={() => setDay(item.iso)}>
                <em>{item.week}</em>
                <strong>{item.num}</strong>
                <small>{item.mon}</small>
                {busy ? <i /> : null}
              </button>
            );
          })}
          <button type="button" className="nav" aria-label="Próximos dias" onClick={() => setDay(shift(day, 7).iso)}><span className="ms">chevron_right</span></button>
        </div>
      ) : null}

      {topo !== "retornos" ? (
        <div className="ag202-tabs">
          <button type="button" className={aba === "profissional" ? "is-on" : ""} onClick={() => { setAba("profissional"); setMapa(false); }}>Por Profissional</button>
          <button type="button" className={aba === "consultorio" ? "is-on" : ""} onClick={() => { setAba("consultorio"); setMapa(true); setRoomId("mapa"); }}>Por Consultório</button>
          <button type="button" className={aba === "fila" ? "is-on" : ""} onClick={() => setAba("fila")}>Fila de Espera</button>
          <button type="button" className={aba === "filtrar" ? "is-on" : ""} onClick={() => setAba("filtrar")}>Filtrar</button>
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
                {filaAba === "pendentes" ? <button type="button" onClick={() => { setChosenPatient(entry.patientId); setNovo({ start: `${day}T08:00`, end: `${day}T08:30`, professionalId: professionals[0]?.id ?? "" }); }}>Encaixar</button> : null}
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
                <label>Dentista<select>{professionals.map((person) => <option key={person.id}>{person.name}</option>)}</select></label>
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
        <div className="ag202-body">
          <aside className="ag202-side">
            <button type="button" className={mapa ? "is-on" : ""} onClick={() => setMapa(true)}><span className="ms">grid_view</span> Mapa Disponibilidade</button>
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
            {weekMode || roomWeek ? (
              <div className="ag202-prohead">
                <span className="ag202-photo" aria-hidden>
                  <svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="32" fill="#7da9d8" /><circle cx="32" cy="26" r="12" fill="#f4d7c4" /><path d="M12 58c4-12 12-18 20-18s16 6 20 18" fill="#2267b8" /></svg>
                </span>
                <strong>{weekMode ? people[0]?.name : rooms.find((room) => room.id === roomId)?.name}</strong>
                <div className="ag202-view">
                  <button type="button" aria-label="Filtrar grade"><span className="ms">filter_alt</span></button>
                  <button type="button" className={grade === "detalhado" ? "is-on" : ""} onClick={() => setGrade("detalhado")}>Detalhado</button>
                  <button type="button" className={grade === "simples" ? "is-on" : ""} onClick={() => setGrade("simples")}>Simplificado</button>
                </div>
              </div>
            ) : (
              <div className="ag202-gridbar">
                <strong>{aba === "consultorio" ? "Consultórios" : "Todos os Profissionais"}</strong>
                <div className="ag202-view">
                  <button type="button" aria-label="Filtrar grade"><span className="ms">filter_alt</span></button>
                  <button type="button" className={grade === "detalhado" ? "is-on" : ""} onClick={() => setGrade("detalhado")}>Detalhado</button>
                  <button type="button" className={grade === "simples" ? "is-on" : ""} onClick={() => setGrade("simples")}>Simplificado</button>
                </div>
              </div>
            )}
            {!(weekMode || roomWeek) ? <p className="ag202-onedate">{selected.num}-{selected.mon} ({selected.weekLong})</p> : null}
            <div className="ag202-scroll">
              <div className="ag202-cols" style={{ gridTemplateColumns: `64px repeat(${columns.length}, minmax(180px, 1fr))` }}>
                <div className="ag202-corner" />
                {columns.map((column) => {
                  const when = shift(column.iso, 0);
                  return (
                    <header key={`${column.key}-h`} className={weekMode || roomWeek ? "is-day" : "is-person"}>
                      {weekMode || roomWeek ? <><em>{when.weekUp}</em><b>{when.num}</b><small>{when.mon.toUpperCase()}/{when.iso.slice(2, 4)}</small></> : <b>{column.title}</b>}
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
                  const placed = place(list);
                  return (
                    <div key={column.key} className="ag202-track" style={{ height: trackHeight }} onClick={(event) => {
                      if ((event.target as HTMLElement).closest(".ag202-card")) return;
                      const bounds = event.currentTarget.getBoundingClientRect();
                      const ratio = (event.clientY - bounds.top) / bounds.height;
                      const minutes = START_MIN + Math.floor((ratio * (END_MIN - START_MIN)) / 15) * 15;
                      const start = parseClinicDateTime(`${column.iso}T${clock(Math.min(minutes, END_MIN - 15))}`);
                      const end = start ? new Date(start.getTime() + 30 * 60 * 1000) : null;
                      if (start && end) {
                        setChosenPatient("");
                        setNovo({ start: toDateTimeLocal(start), end: toDateTimeLocal(end), professionalId: column.personId || professionals[0]?.id || "" });
                      }
                    }}>
                      {Array.from({ length: slotCount }, (_, index) => <i key={index} className={index % 4 === 0 ? "hour" : "quarter"} style={{ top: index * slotPx }} />)}
                      {placed.map((event) => {
                        const top = ((Math.max(event.startMin, START_MIN) - START_MIN) / 15) * slotPx;
                        const height = Math.max(grade === "simples" ? 20 : slotPx, ((event.endMin - event.startMin) / 15) * slotPx);
                        const width = 100 / event.cols;
                        return (
                          <button
                            key={event.id}
                            type="button"
                            className={`ag202-card ${grade === "simples" ? "is-simple" : ""} ${event.convenio ? "is-convenio" : ""}`}
                            style={{ ...cardLook(event.status, event.type), top, height, left: `calc(${event.col * width}% + 2px)`, width: `calc(${width}% - 4px)` }}
                            onClick={(click) => { click.stopPropagation(); setMenu({ event, x: click.clientX, y: click.clientY }); }}
                            onMouseEnter={(hover) => setTip({
                              x: hover.clientX,
                              y: hover.clientY,
                              lines: [
                                event.type === "compromisso" ? (event.notes || "Compromisso") : `${event.patientName} — ${event.code}`,
                                event.type === "compromisso" || event.block ? "Compromisso" : event.status === "concluido" ? "Já foi Atendido" : event.status === "faltou" ? "Faltou" : event.status === "cancelado" ? "Foi Desmarcado" : event.status === "confirmado" ? "(CONFIRMADO)" : "(PENDENTE)",
                                `${clock(event.startMin).replace(/^0/, "")} a ${clock(event.endMin).replace(/^0/, "")}`,
                                event.procedure || event.notes || "Sem procedimento",
                              ],
                            })}
                            onMouseLeave={() => setTip(null)}
                          >
                            <strong>{event.type === "compromisso" ? (event.notes || "Compromisso") : `${event.patientName.toUpperCase()} — ${event.code}`}</strong>
                            {grade === "detalhado" ? <em>{clock(event.startMin).replace(/^0/, "")} a {clock(event.endMin).replace(/^0/, "")} ({event.endMin - event.startMin}min)</em> : null}
                            {grade === "detalhado" && event.phone && event.type !== "compromisso" ? <em>{event.phone}</em> : null}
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
      {hint ? <p className="ag202-note">{hint}</p> : null}

      {menu ? (
        <div ref={menuRef} className="ag202-menu" style={{ left: Math.min(menu.x, 1100), top: menu.y }} onClick={(event) => event.stopPropagation()}>
          <button type="button" onClick={() => { setEdit(menu.event); setMenu(null); }}>Editar</button>
          <button type="button" disabled={menu.event.status === "confirmado" || menu.event.type === "compromisso"} onClick={() => runStatus(menu.event.id, "confirmado")}>Confirmar</button>
          <button type="button" disabled={menu.event.type === "compromisso"} onClick={() => runStatus(menu.event.id, "cancelado")}>Desmarcar</button>
          <button type="button" className="danger" onClick={() => remove(menu.event)}>Excluir</button>
        </div>
      ) : null}

      {novo ? (
        <div className="ag-modal" role="dialog" aria-modal="true">
          <div className="ag-dialog">
            <h2 className="co-title text-[22px]">Novo Agendamento</h2>
            <p>{professionals.find((person) => person.id === novo.professionalId)?.name} · {novo.start.slice(0, 16).replace("T", " ")} – {novo.end.slice(11, 16)}</p>
            <label className="ag202-searchlabel">PESQUISAR PACIENTE
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nome, código ou telefone" />
            </label>
            <ul className="ag202-results">
              {foundPatients.map((patient) => (
                <li key={patient.id}><button type="button" onClick={() => setChosenPatient(patient.id)}>{patient.name} · {patient.code} {patient.phone}</button></li>
              ))}
            </ul>
            <div className="ag202-modal-actions">
              <button type="button" className="purple" onClick={() => { setCompromisso(novo); setNovo(null); }}>Criar Compromisso</button>
              <button type="button" onClick={() => setNovo(null)}>Fechar</button>
            </div>
            {chosenPatient ? (
              <ActionForm action={saveAppointment} submitLabel="Agendar" onSuccess={() => setNovo(null)}>
                <input type="hidden" name="patientId" value={chosenPatient} />
                <input type="hidden" name="professionalId" value={novo.professionalId} />
                <input type="hidden" name="start" value={novo.start} />
                <input type="hidden" name="end" value={novo.end} />
                <Field label="Consultório">
                  <select name="roomId" className={controlClass}>{rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}</select>
                </Field>
                <Field label="Tipo">
                  <select name="type" className={controlClass} defaultValue="avaliacao">{APPOINTMENT_TYPES.map((type) => <option key={type} value={type}>{APPOINTMENT_TYPE_LABEL[type]}</option>)}</select>
                </Field>
                <Field label="Observação"><input name="notes" className={controlClass} /></Field>
              </ActionForm>
            ) : null}
          </div>
        </div>
      ) : null}

      {tip ? (
        <div className="ag202-tip" style={{ left: tip.x, top: tip.y }}>
          {tip.lines.map((line) => <p key={line}>{line}</p>)}
        </div>
      ) : null}

      {compromisso ? (
        <div className="ag-modal" role="dialog" aria-modal="true">
          <div className="ag-dialog">
            <h2 className="co-title text-[22px]">Criar Compromisso</h2>
            <p>Sem paciente. O horário fica bloqueado na agenda.</p>
            <ActionForm action={saveAgendaBlock} submitLabel="Salvar compromisso" onSuccess={() => setCompromisso(null)}>
              <input type="hidden" name="professionalId" value={compromisso.professionalId} />
              <input type="hidden" name="start" value={compromisso.start} />
              <input type="hidden" name="end" value={compromisso.end} />
              <Field label="Título"><input name="title" className={controlClass} placeholder="reunião de equipe" required /></Field>
            </ActionForm>
            <button type="button" onClick={() => setCompromisso(null)}>Fechar</button>
          </div>
        </div>
      ) : null}

      {linkOpen ? (
        <div className="ag-modal" role="dialog" aria-modal="true">
          <div className="ag-dialog">
            <h2 className="co-title text-[22px]">Gerar link público</h2>
            <p>A página mostra só os horários livres. Nenhum nome de paciente aparece.</p>
            {publicHref ? <a className="text-[#0F4A9A]" href={publicHref}>{publicHref}</a> : <p>O link desta clínica ainda não foi publicado.</p>}
            <button type="button" onClick={() => setLinkOpen(false)}>Fechar</button>
          </div>
        </div>
      ) : null}

      {edit ? (
        <div className="ag-modal" role="dialog" aria-modal="true">
          <div className="ag-dialog">
            <h2 className="co-title text-[22px]">Alterar Compromisso</h2>
            <p>{professionals.find((person) => person.id === edit.professionalId)?.name} · {toDateTimeLocal(new Date(edit.start)).replace("T", " ")} – {toDateTimeLocal(new Date(edit.end)).slice(11, 16)}</p>
            <ActionForm action={saveAppointment} submitLabel="Salvar">
              <input type="hidden" name="id" value={edit.id} />
              <input type="hidden" name="patientId" value={edit.patientId} />
              <Field label="Título / observação"><input name="notes" defaultValue={edit.notes ?? ""} className={controlClass} /></Field>
              <Field label="Profissional">
                <select name="professionalId" defaultValue={edit.professionalId} className={controlClass}>{professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select>
              </Field>
              <Field label="Consultório">
                <select name="roomId" defaultValue={edit.roomId ?? ""} className={controlClass}>{rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}</select>
              </Field>
              <Field label="Início"><input type="datetime-local" name="start" defaultValue={toDateTimeLocal(new Date(edit.start))} className={controlClass} /></Field>
              <Field label="Fim"><input type="datetime-local" name="end" defaultValue={toDateTimeLocal(new Date(edit.end))} className={controlClass} /></Field>
              <Field label="Tipo">
                <select name="type" defaultValue={edit.type} className={controlClass}>{APPOINTMENT_TYPES.map((type) => <option key={type} value={type}>{APPOINTMENT_TYPE_LABEL[type]}</option>)}</select>
              </Field>
              <input type="hidden" name="status" value={edit.status === "cancelado" ? "agendado" : edit.status} />
            </ActionForm>
            <div className="ag202-modal-actions">
              <button type="button" className="danger" onClick={() => remove(edit)}>Excluir</button>
              <button type="button" onClick={() => setEdit(null)}>Fechar</button>
            </div>
            <details>
              <summary>Concluir ou registrar falta</summary>
              <ActionForm action={concludeAppointment} submitLabel="Concluir atendimento">
                <input type="hidden" name="appointmentId" value={edit.id} />
                <Field label="Dar baixa nestes procedimentos">
                  <select name="itemIds" className={controlClass} defaultValue="">
                    <option value="">Nenhum item de contrato</option>
                    {items.filter((item) => item.patientId === edit.patientId).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </Field>
                <Field label="Ou vincular do catálogo">
                  <select name="catalogId" className={controlClass} defaultValue=""><option value="">Não vincular</option>{catalog.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
                </Field>
                <Field label="Próximo início"><input type="datetime-local" name="nextStart" className={controlClass} /></Field>
                <Field label="Próximo fim"><input type="datetime-local" name="nextEnd" className={controlClass} /></Field>
                <Field label="Profissional do próximo">
                  <select name="nextProfessionalId" defaultValue={edit.professionalId} className={controlClass}>{professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select>
                </Field>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="discharge" value="sim" /> Alta do tratamento</label>
              </ActionForm>
              <ActionForm action={markAbsence} submitLabel="Registrar falta">
                <input type="hidden" name="appointmentId" value={edit.id} />
                <Field label="Contato realizado"><input name="contactNote" className={controlClass} /></Field>
                <Field label="Novo início"><input type="datetime-local" name="nextStart" className={controlClass} /></Field>
                <Field label="Novo fim"><input type="datetime-local" name="nextEnd" className={controlClass} /></Field>
                <Field label="Profissional">
                  <select name="nextProfessionalId" defaultValue={edit.professionalId} className={controlClass}>{professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select>
                </Field>
              </ActionForm>
            </details>
          </div>
        </div>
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
