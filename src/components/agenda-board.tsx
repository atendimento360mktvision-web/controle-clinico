"use client";

import { parseClinicDateTime, toDateTimeLocal } from "@/lib/format";
import { APPOINTMENT_TYPE_LABEL, APPOINTMENT_TYPES, type AppointmentType } from "@/lib/constants";
import { useEffect, useState } from "react";
import { intervalsOverlap, withinWorkingHours } from "@/lib/rules";
import { addWaiting, concludeAppointment, markAbsence, saveAppointment } from "@/server/actions/clinical";
import { ActionForm } from "./action-form";
import { Field, controlClass } from "./fields";
import { StatusBadge } from "./status-badge";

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
  type: string;
  notes: string | null;
};

type Draft = {
  id?: string;
  start: string;
  end: string;
  professionalId: string;
  patientId: string;
  roomId: string;
  type: string;
  status: string;
  notes: string;
};

const START_MIN = 8 * 60;
const END_MIN = 19 * 60;
const HOUR = 118;
const WEEK = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MONTH = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function shift(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const next = date.toISOString().slice(0, 10);
  return { iso: next, num: next.slice(8), week: WEEK[date.getUTCDay()], mon: MONTH[date.getUTCMonth()], dow: date.getUTCDay() };
}

function saoPaulo(iso: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso)).map((part) => [part.type, part.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

function clock(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function AgendaBoard({
  professionals,
  rooms,
  patients,
  hours,
  events,
  waiting,
  items,
  catalog,
  initialDay,
}: {
  professionals: { id: string; name: string; color: string }[];
  rooms: { id: string; name: string }[];
  patients: { id: string; name: string }[];
  hours: { professionalId: string; weekday: number; startMin: number; endMin: number }[];
  events: EventDto[];
  waiting: { id: string; patientId: string; patientName: string; notes: string | null; preferredDate: string | null; status: string }[];
  items: { id: string; patientId: string; name: string; regionCode: string | null }[];
  catalog: { id: string; name: string }[];
  initialDay: string;
}) {
  const [professionalId, setProfessionalId] = useState("todos");
  const [roomId, setRoomId] = useState("todos");
  const [view, setView] = useState<"dia" | "semana" | "mapa" | "fila" | "sala" | "simples">("dia");
  const [day, setDay] = useState(initialDay);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [mode, setMode] = useState<"editar" | "concluir" | "falta">("editar");
  const [filterOpen, setFilterOpen] = useState(false);

  useEffect(() => {
    if (professionalId !== "todos") setView("semana");
  }, [professionalId]);

  const visible = events.filter((event) => {
    if (professionalId !== "todos" && event.professionalId !== professionalId) return false;
    if (roomId !== "todos" && event.roomId !== roomId) return false;
    return event.status !== "cancelado";
  });

  function openDraft(partial: Partial<Draft>) {
    setMode("editar");
    setDraft({
      start: partial.start ?? `${day}T08:00`,
      end: partial.end ?? `${day}T08:30`,
      professionalId: partial.professionalId || (professionalId !== "todos" ? professionalId : professionals[0]?.id || ""),
      patientId: partial.patientId || "",
      roomId: partial.roomId || rooms[0]?.id || "",
      type: partial.type || "avaliacao",
      status: partial.status || "agendado",
      notes: partial.notes || "",
      id: partial.id,
    });
  }

  const strip = Array.from({ length: 21 }, (_, index) => shift(day, index - 8));
  const weekStart = shift(day, shift(day, 0).dow === 0 ? -6 : 1 - shift(day, 0).dow);
  const week = [0, 1, 2, 3, 4].map((offset) => shift(weekStart.iso, offset));
  const people = professionalId === "todos" ? professionals : professionals.filter((person) => person.id === professionalId);
  const columns = view === "semana"
    ? week.map((item) => ({ key: item.iso, title: `${item.week} ${item.num}`, personId: people[0]?.id ?? "", roomId: "", iso: item.iso }))
    : view === "sala"
      ? rooms.map((room) => ({ key: room.id, title: room.name, personId: "", roomId: room.id, iso: day }))
      : people.map((person) => ({ key: person.id, title: person.name, personId: person.id, roomId: "", iso: day }));

  function cardsFor(column: { personId: string; roomId: string; iso: string }) {
    return visible.filter((event) => {
      if (saoPaulo(event.start).date !== column.iso) return false;
      if (column.roomId) return event.roomId === column.roomId;
      return event.professionalId === column.personId;
    });
  }

  function blockRanges(personId: string, iso: string) {
    if (!personId) return [] as { start: number; end: number }[];
    const dow = new Date(`${iso}T12:00:00Z`).getUTCDay();
    const windows = hours
      .filter((hour) => hour.professionalId === personId && hour.weekday === dow)
      .map((hour) => ({ start: Math.max(START_MIN, hour.startMin), end: Math.min(END_MIN, hour.endMin) }))
      .filter((hour) => hour.end > hour.start)
      .sort((a, b) => a.start - b.start);
    if (windows.length === 0) return [{ start: START_MIN, end: END_MIN }];
    const gaps: { start: number; end: number }[] = [];
    let cursor = START_MIN;
    for (const window of windows) {
      if (window.start > cursor) gaps.push({ start: cursor, end: window.start });
      cursor = Math.max(cursor, window.end);
    }
    if (cursor < END_MIN) gaps.push({ start: cursor, end: END_MIN });
    return gaps;
  }

  function initials(name: string) {
    const parts = name.split(" ").filter((part) => part.length > 2);
    return parts.slice(0, 2).map((part) => part[0]).join("").toUpperCase() || name.slice(0, 2).toUpperCase();
  }

  const queue = waiting.filter((entry) => entry.status === "aguardando");
  const slots = Array.from({ length: (END_MIN - START_MIN) / 30 }, (_, index) => START_MIN + index * 30);

  return (
    <div className="ag">
      <div className="ag-strip" data-testid="faixa-dias">
        {strip.map((item) => (
          <button key={item.iso} type="button" onClick={() => setDay(item.iso)} className={item.iso === day ? "is-on" : ""}>
            <strong>{Number(item.num)}</strong>
            <span>{item.week}</span>
            <em>{item.mon}</em>
          </button>
        ))}
      </div>
      <div className="ag-tabs">
        <button type="button" className={view === "dia" || view === "semana" ? "is-on" : ""} onClick={() => setView(professionalId === "todos" ? "dia" : "semana")}>Por Profissional</button>
        <button type="button" className={view === "sala" ? "is-on" : ""} onClick={() => setView("sala")}>Por Consultório</button>
        <button type="button" className={view === "fila" ? "is-on" : ""} onClick={() => setView("fila")}>Fila de Espera</button>
        <button type="button" className={view === "simples" ? "is-on" : ""} onClick={() => setView("simples")}>Simplificado</button>
        <button type="button" onClick={() => setFilterOpen((value) => !value)}>Filtrar</button>
        <button type="button" className="ag-new" onClick={() => openDraft({})}>Novo agendamento</button>
      </div>
      {filterOpen ? (
        <div className="ag-filter">
          <select value={roomId} onChange={(event) => setRoomId(event.target.value)} aria-label="Consultório">
            <option value="todos">Todos os consultórios</option>
            {rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
          </select>
          <select className="sr-only" value={professionalId} onChange={(event) => setProfessionalId(event.target.value)} aria-label="Profissional">
            <option value="todos">Todos os profissionais</option>
            {professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
        </div>
      ) : null}
      <div className="ag-body">
        <aside className="ag-pros">
          <button type="button" className={view === "mapa" ? "is-on" : ""} onClick={() => setView("mapa")}>
            <span className="ms">grid_view</span> Mapa de disponibilidade
          </button>
          <button type="button" className={professionalId === "todos" && view !== "mapa" ? "is-on" : ""} onClick={() => { setProfessionalId("todos"); setView("dia"); }}>
            <span className="ms">groups</span> Todos os profissionais
          </button>
          {professionals.map((person) => {
            const count = events.filter((event) => event.professionalId === person.id && saoPaulo(event.start).date === day && event.status !== "cancelado").length;
            const initial = person.name.replace(/^(Dr\.|Dra\.)\s*/i, "").slice(0, 1);
            return (
              <button key={person.id} type="button" className={professionalId === person.id ? "is-on" : ""} onClick={() => setProfessionalId(person.id)}>
                <i style={{ background: person.color }}>{initial}</i>
                <span>{person.name}</span>
                {count > 0 ? <b>{count}</b> : null}
              </button>
            );
          })}
        </aside>
        <div className="ag-main">
          {view === "fila" ? (
            <section className="ag-fila">
              <h2>Fila de espera</h2>
              {queue.length === 0 ? <p>Ninguém esperando vaga.</p> : queue.map((entry) => (
                <article key={entry.id}>
                  <strong>{entry.patientName}</strong>
                  <p>{entry.notes} {entry.preferredDate ? `· preferência ${entry.preferredDate.split("-").reverse().join("/")}` : ""}</p>
                  <button type="button" onClick={() => openDraft({ patientId: entry.patientId, type: "encaixe" })}>Encaixar</button>
                </article>
              ))}
              <ActionForm action={addWaiting} submitLabel="Colocar na fila">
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
                <Field label="Data preferida"><input type="date" name="preferredDate" className={controlClass} /></Field>
                <Field label="Observação"><input name="notes" className={controlClass} /></Field>
              </ActionForm>
            </section>
          ) : view === "simples" ? (
            <div className="ag-simple">
              <h2>{professionalId === "todos" ? "Todos os Profissionais" : people[0]?.name} · simplificado</h2>
              {columns.map((column) => (
                <section key={column.key}>
                  <header>{column.title}</header>
                  {cardsFor(column).map((event) => {
                    const start = saoPaulo(event.start);
                    const end = saoPaulo(event.end);
                    return (
                      <button key={event.id} type="button" className="ag-band" onClick={() => openDraft({
                        id: event.id, start: toDateTimeLocal(new Date(event.start)), end: toDateTimeLocal(new Date(event.end)),
                        professionalId: event.professionalId, patientId: event.patientId, roomId: event.roomId ?? "", type: event.type, status: event.status, notes: event.notes ?? "",
                      })}>
                        <i>{initials(event.patientName)}</i>
                        <strong>{clock(start.minutes)}–{clock(end.minutes)}</strong>
                        <span>{event.patientName}</span>
                      </button>
                    );
                  })}
                </section>
              ))}
            </div>
          ) : view === "mapa" ? (
            <div className="ag-map">
              <h2>Mapa de disponibilidade</h2>
              <table>
                <thead>
                  <tr>
                    <th>Horário</th>
                    {people.map((person) => <th key={person.id}>{person.name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {slots.map((minutes) => (
                    <tr key={minutes}>
                      <td>{clock(minutes)}</td>
                      {people.map((person) => {
                        const start = parseClinicDateTime(`${day}T${clock(minutes)}`);
                        const end = start ? new Date(start.getTime() + 30 * 60 * 1000) : null;
                        const open = start && end ? withinWorkingHours(hours.filter((hour) => hour.professionalId === person.id), start, end) : false;
                        const busy = start && end ? visible.some((event) => event.professionalId === person.id && intervalsOverlap(start, end, new Date(event.start), new Date(event.end))) : false;
                        return (
                          <td key={person.id}>
                            <button type="button" disabled={!open || busy || !start || !end} onClick={() => start && end && openDraft({ start: toDateTimeLocal(start), end: toDateTimeLocal(end), professionalId: person.id })} className={!open ? "off" : busy ? "busy" : "free"}>
                              {!open ? "Fora" : busy ? "Ocupado" : "Livre"}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="ag-board">
              <div className="ag-board-title">{professionalId === "todos" ? "Todos os Profissionais" : people[0]?.name}</div>
              <div className="ag-grid" style={{ gridTemplateColumns: `64px repeat(${Math.max(columns.length, 1)}, minmax(440px, 1fr))` }}>
                <div className="ag-gutter">
                  {Array.from({ length: (END_MIN - START_MIN) / 60 + 1 }, (_, index) => (
                    <span key={index} style={{ top: index * HOUR }}>{clock(START_MIN + index * 60)}</span>
                  ))}
                </div>
                {columns.map((column) => (
                  <section key={column.key} className="ag-col">
                    <header><strong>{column.title}</strong></header>
                    <div className="ag-split">
                    <div>
                    <p className="ag-subhead">Atendimentos</p>
                    <div className="ag-track" style={{ height: ((END_MIN - START_MIN) / 60) * HOUR }} onClick={(event) => {
                      if ((event.target as HTMLElement).closest(".ag-card")) return;
                      const bounds = (event.currentTarget as HTMLDivElement).getBoundingClientRect();
                      const minutes = START_MIN + Math.floor((event.clientY - bounds.top) / HOUR * 60 / 30) * 30;
                      const start = parseClinicDateTime(`${column.iso}T${clock(minutes)}`);
                      const end = start ? new Date(start.getTime() + 30 * 60 * 1000) : null;
                      if (start && end) openDraft({ start: toDateTimeLocal(start), end: toDateTimeLocal(end), professionalId: column.personId });
                    }}>
                      {cardsFor(column).map((event) => {
                        const start = saoPaulo(event.start);
                        const end = saoPaulo(event.end);
                        const top = ((start.minutes - START_MIN) / 60) * HOUR;
                        const height = Math.max(78, ((end.minutes - start.minutes) / 60) * HOUR - 6);
                        return (
                          <button key={event.id} type="button" className="ag-card" style={{ top, height }} onClick={() => openDraft({
                            id: event.id,
                            start: toDateTimeLocal(new Date(event.start)),
                            end: toDateTimeLocal(new Date(event.end)),
                            professionalId: event.professionalId,
                            patientId: event.patientId,
                            roomId: event.roomId ?? "",
                            type: event.type,
                            status: event.status,
                            notes: event.notes ?? "",
                          })}>
                            <i className="ag-avatar">{initials(event.patientName)}</i>
                            <span className="ag-card-copy">
                              <strong>{clock(start.minutes)} a {clock(end.minutes)}</strong>
                              <span>{event.patientName}</span>
                              <em>{APPOINTMENT_TYPE_LABEL[event.type as AppointmentType] ?? "Consulta"}</em>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    </div>
                    <div>
                      <p className="ag-subhead">Bloqueios</p>
                      <div className="ag-track ag-blocks" style={{ height: ((END_MIN - START_MIN) / 60) * HOUR }}>
                        {blockRanges(column.personId, column.iso).map((block) => (
                          <div
                            key={`${block.start}-${block.end}`}
                            className="ag-block"
                            style={{ top: ((block.start - START_MIN) / 60) * HOUR, height: Math.max(36, ((block.end - block.start) / 60) * HOUR - 4) }}
                          >
                            {clock(block.start)}–{clock(block.end)}
                          </div>
                        ))}
                      </div>
                    </div>
                    </div>
                  </section>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      {draft ? (
        <div className="ag-modal" role="dialog" aria-modal="true">
          <div className="ag-dialog">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="co-title text-[22px]">{draft.id ? "Alterar agendamento" : "Novo agendamento"}</h2>
              <button type="button" aria-label="Fechar" onClick={() => setDraft(null)}><span className="ms">close</span></button>
            </div>
            {draft.status ? <StatusBadge value={draft.status} /> : null}
            {draft.id ? (
              <div className="my-3 flex gap-3 text-sm">
                {(["editar", "concluir", "falta"] as const).map((option) => (
                  <button key={option} type="button" className={mode === option ? "font-bold text-[#0F4A9A]" : "text-[#5C6B78]"} onClick={() => setMode(option)}>
                    {option === "editar" ? "Dados" : option === "concluir" ? "Concluir" : "Falta"}
                  </button>
                ))}
              </div>
            ) : null}
            {mode === "editar" ? (
              <ActionForm action={saveAppointment} submitLabel={draft.id ? "Salvar alteração" : "Agendar"}>
                {draft.id ? <input type="hidden" name="id" value={draft.id} /> : null}
                <Field label="Paciente">
                  <select name="patientId" defaultValue={draft.patientId} className={controlClass} required>
                    <option value="">Selecione</option>
                    {patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.name}</option>)}
                  </select>
                </Field>
                <Field label="Profissional">
                  <select name="professionalId" defaultValue={draft.professionalId} className={controlClass}>
                    {professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                  </select>
                </Field>
                <Field label="Consultório">
                  <select name="roomId" defaultValue={draft.roomId} className={controlClass}>
                    {rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
                  </select>
                </Field>
                <Field label="Início"><input type="datetime-local" name="start" defaultValue={draft.start} className={controlClass} /></Field>
                <Field label="Fim"><input type="datetime-local" name="end" defaultValue={draft.end} className={controlClass} /></Field>
                <Field label="Tipo">
                  <select name="type" defaultValue={draft.type} className={controlClass}>
                    {APPOINTMENT_TYPES.map((type) => <option key={type} value={type}>{APPOINTMENT_TYPE_LABEL[type]}</option>)}
                  </select>
                </Field>
                {draft.id ? (
                  <Field label="Situação">
                    <select name="status" defaultValue={draft.status} className={controlClass}>
                      <option value="agendado">Agendado</option>
                      <option value="confirmado">Confirmado</option>
                      <option value="chegou">Chegou</option>
                      <option value="em_atendimento">Em atendimento</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                  </Field>
                ) : null}
                <Field label="Observação"><input name="notes" defaultValue={draft.notes} className={controlClass} /></Field>
              </ActionForm>
            ) : null}
            {mode === "concluir" && draft.id ? (
              <ActionForm action={concludeAppointment} submitLabel="Concluir atendimento">
                <input type="hidden" name="appointmentId" value={draft.id} />
                <Field label="Dar baixa nestes procedimentos">
                  <select name="itemIds" className={controlClass} defaultValue="">
                    <option value="">Nenhum item de contrato</option>
                    {items.filter((item) => item.patientId === draft.patientId).map((item) => (
                      <option key={item.id} value={item.id}>{item.name}{item.regionCode ? ` · ${item.regionCode}` : ""}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Ou vincular do catálogo">
                  <select name="catalogId" className={controlClass} defaultValue="">
                    <option value="">Não vincular</option>
                    {catalog.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </Field>
                <Field label="Próximo início"><input type="datetime-local" name="nextStart" className={controlClass} /></Field>
                <Field label="Próximo fim"><input type="datetime-local" name="nextEnd" className={controlClass} /></Field>
                <Field label="Profissional do próximo">
                  <select name="nextProfessionalId" defaultValue={draft.professionalId} className={controlClass}>
                    {professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                  </select>
                </Field>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="discharge" value="sim" /> Alta do tratamento</label>
              </ActionForm>
            ) : null}
            {mode === "falta" && draft.id ? (
              <ActionForm action={markAbsence} submitLabel="Registrar falta">
                <input type="hidden" name="appointmentId" value={draft.id} />
                <Field label="Contato realizado"><input name="contactNote" className={controlClass} placeholder="Ligou, não atendeu, reagendou..." /></Field>
                <Field label="Novo início"><input type="datetime-local" name="nextStart" className={controlClass} /></Field>
                <Field label="Novo fim"><input type="datetime-local" name="nextEnd" className={controlClass} /></Field>
                <Field label="Profissional">
                  <select name="nextProfessionalId" defaultValue={draft.professionalId} className={controlClass}>
                    {professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                  </select>
                </Field>
              </ActionForm>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
