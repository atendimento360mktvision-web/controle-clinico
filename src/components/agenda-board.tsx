"use client";

import { parseClinicDateTime, toDateTimeLocal } from "@/lib/format";
import { Calendar, dateFnsLocalizer, type Event } from "react-big-calendar";
import { format, getDay, parse, startOfWeek } from "date-fns";
import { ptBR } from "date-fns/locale";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { APPOINTMENT_TYPE_LABEL, APPOINTMENT_TYPES } from "@/lib/constants";
import { useEffect, useMemo, useState } from "react";
import { intervalsOverlap, withinWorkingHours } from "@/lib/rules";
import { addWaiting, concludeAppointment, markAbsence, saveAppointment } from "@/server/actions/clinical";
import { ActionForm } from "./action-form";
import { Field, Panel, controlClass } from "./fields";
import { StatusBadge } from "./status-badge";

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek: (date: Date) => startOfWeek(date, { weekStartsOn: 0, locale: ptBR }),
  getDay,
  locales: { "pt-BR": ptBR },
});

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
  const [view, setView] = useState<"dia" | "semana" | "mapa">("dia");
  const [day, setDay] = useState(initialDay);
  const [calendarReady, setCalendarReady] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [mode, setMode] = useState<"editar" | "concluir" | "falta">("editar");

  useEffect(() => {
    setCalendarReady(true);
  }, []);

  useEffect(() => {
    if (professionalId !== "todos") setView("semana");
  }, [professionalId]);

  const visible = events.filter((event) => {
    if (professionalId !== "todos" && event.professionalId !== professionalId) return false;
    if (roomId !== "todos" && event.roomId !== roomId) return false;
    return true;
  });
  const calendarEvents: Event[] = visible.map((event) => ({
    ...event,
    start: new Date(event.start),
    end: new Date(event.end),
    resourceId: event.professionalId,
  }));
  const resources = (professionalId === "todos" ? professionals : professionals.filter((person) => person.id === professionalId)).map((person) => ({
    id: person.id,
    title: person.name,
  }));
  const date = useMemo(() => parseClinicDateTime(`${day}T08:00`) ?? new Date(), [day]);

  function openDraft(partial: Partial<Draft>) {
    setMode("editar");
    setDraft({
      start: partial.start ?? `${day}T08:00`,
      end: partial.end ?? `${day}T08:30`,
      professionalId: partial.professionalId || professionals[0]?.id || "",
      patientId: partial.patientId || "",
      roomId: partial.roomId || rooms[0]?.id || "",
      type: partial.type || "avaliacao",
      status: partial.status || "agendado",
      notes: partial.notes || "",
      id: partial.id,
    });
  }

  const slots = Array.from({ length: 22 }, (_, index) => 8 * 60 + index * 30);

  const monthDays = Array.from({ length: 14 }, (_, index) => {
    const base = parseClinicDateTime(`${day}T12:00`) ?? new Date();
    const date = new Date(base.getTime() + (index - 6) * 24 * 60 * 60 * 1000);
    const iso = toDateTimeLocal(date).slice(0, 10);
    return { iso, label: iso.slice(8, 10), week: ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][date.getDay()] };
  });

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Panel>
        <div className="mb-3 flex gap-1 overflow-x-auto" data-testid="faixa-dias">
          {monthDays.map((item) => (
            <button
              key={item.iso}
              type="button"
              onClick={() => setDay(item.iso)}
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-lg text-xs font-semibold ${item.iso === day ? "bg-[#2267B8] text-white" : "bg-[#f0f1f3] text-[#5e6278]"}`}
            >
              <span>{item.label}</span>
              <span className="text-[10px] font-medium">{item.week}</span>
            </button>
          ))}
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          <input type="date" value={day} onChange={(event) => setDay(event.target.value)} className={controlClass + " max-w-44"} />
          <select value={professionalId} onChange={(event) => setProfessionalId(event.target.value)} className={controlClass + " max-w-56"} aria-label="Profissional">
            <option value="todos">Todos os profissionais</option>
            {professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
          </select>
          <select value={roomId} onChange={(event) => setRoomId(event.target.value)} className={controlClass + " max-w-48"} aria-label="Consultório">
            <option value="todos">Todos os consultórios</option>
            {rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
          </select>
          {(["dia", "semana", "mapa"] as const).map((option) => (
            <button key={option} type="button" onClick={() => setView(option)} className={`h-9 rounded-lg px-3 text-sm ${view === option ? "bg-[#2267B8] text-white" : "bg-[#E6EEF7] text-[#0B244C]"}`}>
              {option === "dia" ? "Dia" : option === "semana" ? "Semana" : "Mapa"}
            </button>
          ))}
          <button type="button" className="h-9 rounded-lg bg-[#0F4A9A] px-3 text-sm text-white" onClick={() => openDraft({})}>
            Novo agendamento
          </button>
        </div>
        {view === "mapa" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-xs">
              <thead>
                <tr className="text-left text-[#0B244C]">
                  <th className="p-2">Horário</th>
                  {professionals.filter((person) => professionalId === "todos" || person.id === professionalId).map((person) => (
                    <th key={person.id} className="p-2">{person.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {slots.map((minutes) => {
                  const label = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
                  return (
                    <tr key={minutes}>
                      <td className="p-2 text-[#5C6B78]">{label}</td>
                      {professionals.filter((person) => professionalId === "todos" || person.id === professionalId).map((person) => {
                        const start = parseClinicDateTime(`${day}T${label}`);
                        const end = start ? new Date(start.getTime() + 30 * 60 * 1000) : null;
                        const personHours = hours.filter((hour) => hour.professionalId === person.id);
                        const open = start && end ? withinWorkingHours(personHours, start, end) : false;
                        const busy = start && end ? visible.some((event) => event.professionalId === person.id && intervalsOverlap(start, end, new Date(event.start), new Date(event.end)) && !["cancelado", "faltou"].includes(event.status)) : false;
                        const tone = !open ? "bg-[#F2F3F5] text-[#98A2AB]" : busy ? "bg-[#0F4A9A] text-white" : "bg-emerald-50 text-emerald-900";
                        return (
                          <td key={person.id} className="p-1">
                            <button
                              type="button"
                              disabled={!open || busy || !start || !end}
                              onClick={() => start && end && openDraft({ start: toDateTimeLocal(start), end: toDateTimeLocal(end), professionalId: person.id })}
                              className={`h-8 w-full rounded ${tone}`}
                            >
                              {!open ? "Fora" : busy ? "Ocupado" : "Livre"}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : !calendarReady ? (
          <div className="h-[720px] rounded-lg bg-[#F7F8FA]" aria-hidden="true" />
        ) : (
          <div className="h-[720px]">
            <Calendar
              localizer={localizer}
              culture="pt-BR"
              events={calendarEvents}
              date={date}
              onNavigate={(next) => setDay(toDateTimeLocal(next).slice(0, 10))}
              view={view === "semana" ? "week" : "day"}
              views={["day", "week"]}
              onView={(next) => setView(next === "week" ? "semana" : "dia")}
              step={30}
              timeslots={2}
              min={parseClinicDateTime(`${day}T07:00`) ?? undefined}
              max={parseClinicDateTime(`${day}T20:00`) ?? undefined}
              resources={view === "dia" ? resources : undefined}
              resourceIdAccessor={(resource) => (resource as { id: string }).id}
              resourceTitleAccessor={(resource) => (resource as { title: string }).title}
              selectable
              onSelectSlot={(slot) => openDraft({
                start: toDateTimeLocal(slot.start),
                end: toDateTimeLocal(slot.end),
                professionalId: String(slot.resourceId || professionalId === "todos" ? professionals[0]?.id : professionalId),
              })}
              onSelectEvent={(event) => {
                const current = event as unknown as Event & EventDto;
                openDraft({
                  id: current.id,
                  start: toDateTimeLocal(new Date(current.start)),
                  end: toDateTimeLocal(new Date(current.end)),
                  professionalId: current.professionalId,
                  patientId: current.patientId,
                  roomId: current.roomId ?? "",
                  type: current.type,
                  status: current.status,
                  notes: current.notes ?? "",
                });
              }}
              messages={{ next: "Próximo", previous: "Anterior", today: "Hoje", month: "Mês", week: "Semana", day: "Dia", agenda: "Lista", noEventsInRange: "Nenhum atendimento neste período." }}
              eventPropGetter={(event) => ({ style: { backgroundColor: professionals.find((person) => person.id === (event as unknown as EventDto).professionalId)?.color ?? "#0F4A9A" } })}
            />
          </div>
        )}
      </Panel>
      <div className="grid gap-4 content-start">
        <Panel>
          <h2 className="mb-2 font-semibold text-[#0B244C]">Fila de espera</h2>
          {waiting.filter((entry) => entry.status === "aguardando").length === 0 ? (
            <p className="text-sm text-[#5C6B78]">Ninguém esperando vaga.</p>
          ) : waiting.filter((entry) => entry.status === "aguardando").map((entry) => (
            <div key={entry.id} className="mb-2 rounded-lg bg-[#F7F8FA] p-2 text-sm">
              <p className="font-medium">{entry.patientName}</p>
              <p className="text-[#5C6B78]">{entry.notes} {entry.preferredDate ? `· preferência ${entry.preferredDate.split("-").reverse().join("/")}` : ""}</p>
              <button type="button" className="mt-1 text-[#0F4A9A]" onClick={() => openDraft({ patientId: entry.patientId, type: "encaixe" })}>Encaixar</button>
            </div>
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
            <Field label="Data preferida">
              <input type="date" name="preferredDate" className={controlClass} />
            </Field>
            <Field label="Observação">
              <input name="notes" className={controlClass} />
            </Field>
          </ActionForm>
        </Panel>
        {draft ? (
          <Panel>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-semibold text-[#0B244C]">{draft.id ? "Alterar agendamento" : "Novo agendamento"}</h2>
              {draft.status ? <StatusBadge value={draft.status} /> : null}
            </div>
            {draft.id ? (
              <div className="mb-3 flex gap-2 text-sm">
                {(["editar", "concluir", "falta"] as const).map((option) => (
                  <button key={option} type="button" className={mode === option ? "text-[#0F4A9A]" : "text-[#5C6B78]"} onClick={() => setMode(option)}>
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
                <p className="text-xs text-[#5C6B78]">Se ainda houver tratamento contratado, marque o próximo horário ou a alta.</p>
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
          </Panel>
        ) : null}
      </div>
    </div>
  );
}
