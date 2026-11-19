"use client";

import { useState } from "react";
import { concludeAppointment, moveFlow } from "@/server/actions/clinical";
import { ActionForm } from "./action-form";
import { Field, Panel, controlClass } from "./fields";
import { StatusBadge } from "./status-badge";

const COLUMNS = [
  { title: "Aguardando para Hoje", statuses: ["agendado", "confirmado"], next: "chegou", nextLabel: "Chegou" },
  { title: "Em Espera", statuses: ["chegou"], next: "em_atendimento", nextLabel: "Chamar" },
  { title: "Em Atendimento", statuses: ["em_atendimento"], next: "", nextLabel: "" },
];

export function FlowBoard({
  rows,
  items,
  catalog,
  professionals,
}: {
  rows: { id: string; patientName: string; professionalName: string; roomName: string; time: string; status: string; patientId: string; budgetTitle: string; procedureName: string; procedureValue: string; durationMin: number; waitMin: number; late: boolean; phone: string }[];
  items: { id: string; patientId: string; name: string; regionCode: string | null }[];
  catalog: { id: string; name: string }[];
  professionals: { id: string; name: string }[];
}) {
  const [list, setList] = useState(false);
  const [concludeId, setConcludeId] = useState<string | null>(null);
  const [professionalFilter, setProfessionalFilter] = useState("todos");
  const [waitQuery, setWaitQuery] = useState("");
  const current = rows.find((row) => row.id === concludeId);
  const busy = rows.filter((row) => ["em_atendimento", "chegou", "concluido"].includes(row.status)).length;
  const waiting = rows.filter((row) => row.status === "chegou");
  const waitAvg = waiting.length ? Math.round(waiting.reduce((sum, row) => sum + row.waitMin, 0) / waiting.length) : 0;
  const consults = rows.filter((row) => row.durationMin > 0);
  const consultAvg = consults.length ? Math.round(consults.reduce((sum, row) => sum + row.durationMin, 0) / consults.length) : 0;
  const done = rows.filter((row) => row.status === "concluido").length;
  const late = rows.filter((row) => row.late).length;

  return (
    <div className="grid gap-4">
      <button type="button" className="flow-menu" aria-label="Menu do fluxo"><span className="ms">menu</span></button>
      <div className="kpi-row">
        <article className="kpi" style={{ borderColor: (rows.length ? Math.round((busy / rows.length) * 100) : 0) < 50 ? "#cc1233" : "#3bac4d" }}><span className="ms">percent</span><b>{rows.length ? Math.round((busy / rows.length) * 100) : 0}%</b><span>Taxa de ocupação</span></article>
        <article className="kpi"><span className="ms">hourglass_empty</span><b>{waitAvg} min</b><span>Tempo médio espera</span></article>
        <article className="kpi"><span className="ms">stethoscope</span><b>{consultAvg} min</b><span>Tempo médio consulta</span></article>
        <article className="kpi"><span className="ms">speed</span><b>{rows.length ? Math.round((done / rows.length) * 100) : 0}%</b><span>Produtividade</span></article>
        <article className="kpi" style={{ borderColor: "#cc1233" }}><span className="ms">priority_high</span><b>{late}</b><span>Atrasados</span></article>
      </div>
      <div className="flex gap-2">
        <button type="button" className={`h-9 rounded-lg px-3 text-sm ${!list ? "bg-[#2267B8] text-white" : "bg-white text-[#0B244C]"}`} onClick={() => setList(false)}>Kanban</button>
        <button type="button" className={`h-9 rounded-lg px-3 text-sm ${list ? "bg-[#2267B8] text-white" : "bg-white text-[#0B244C]"}`} onClick={() => setList(true)}>Lista</button>
      </div>
      {list ? (
        <Panel className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead className="bg-[#E8EEF6] text-left text-[#0B244C]">
              <tr>
                <th className="px-3 py-2">Horário</th>
                <th className="px-3 py-2">Paciente</th>
                <th className="px-3 py-2">Profissional</th>
                <th className="px-3 py-2">Sala</th>
                <th className="px-3 py-2">Situação</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t border-[#EEF1F4]">
                  <td className="px-3 py-2">{row.time}</td>
                  <td className="px-3 py-2">{row.patientName}</td>
                  <td className="px-3 py-2">{row.professionalName}</td>
                  <td className="px-3 py-2">{row.roomName}</td>
                  <td className="px-3 py-2"><StatusBadge value={row.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      ) : (
        <div className="flow-cols">
          {COLUMNS.map((column) => (
            <section key={column.title} className={`flow-col ${column.title.startsWith("Aguardando") ? "is-scroll" : ""}`}>
              <h2>{column.title} <span className="count-seal">{rows.filter((row) => column.statuses.includes(row.status)).length}</span></h2>
              {column.title.startsWith("Aguardando") ? (
                <div className="flow-tools">
                  <input value={waitQuery} onChange={(event) => setWaitQuery(event.target.value)} placeholder="Buscar paciente" aria-label="Buscar na coluna aguardando" />
                  <button type="button" className={professionalFilter === "todos" ? "is-on" : ""} onClick={() => setProfessionalFilter("todos")}>Todos</button>
                  {professionals.map((person) => (
                    <button key={person.id} type="button" className={professionalFilter === person.name ? "is-on" : ""} onClick={() => setProfessionalFilter(person.name)}>{person.name}</button>
                  ))}
                </div>
              ) : null}
              <div className="flow-scroll">
                {rows.filter((row) => {
                  if (!column.statuses.includes(row.status)) return false;
                  if (professionalFilter !== "todos" && row.professionalName !== professionalFilter) return false;
                  if (!column.title.startsWith("Aguardando")) return true;
                  if (waitQuery.trim() && !row.patientName.toLowerCase().includes(waitQuery.trim().toLowerCase())) return false;
                  return true;
                }).filter((row, index, list) => !column.title.startsWith("Aguardando") || list.findIndex((item) => item.patientId === row.patientId && item.time === row.time) === index).map((row) => (
                  <article key={row.id} className="flow-card text-sm">
                    <div>
                      {row.status === "confirmado" ? <span className="seal-ok">Confirmado</span> : null}
                      <p className="font-medium text-[#173942]">{row.time} · {row.patientName}</p>
                      <p className="text-[#5C6B78]">{row.professionalName} · {row.roomName}</p>
                      <p className="text-[#2267B8]">{row.procedureName}{row.procedureValue ? ` · ${row.procedureValue}` : ""}</p>
                      <p className="text-[#5e6278]">{row.budgetTitle}</p>
                    </div>
                    <div className="flow-side">
                      <a className="round blue" href="/fluxo" aria-label="Entrar"><span className="ms">login</span></a>
                      <a className="round blue" href="/conversas" aria-label="Conversas"><span className="ms">chat</span></a>
                      <a className="round blue" href={row.phone ? `tel:${row.phone}` : "#"} aria-label="Faltou"><span className="ms">event_busy</span></a>
                      <button type="button" className="round blue" aria-label="Imprimir" onClick={() => window.print()}><span className="ms">print</span></button>
                      {column.next ? (
                        <form action={async (formData) => { await moveFlow(formData); }}>
                          <input type="hidden" name="id" value={row.id} />
                          <input type="hidden" name="status" value={column.next} />
                          <button className="round green" type="submit" aria-label={column.nextLabel}><span className="ms">arrow_forward</span></button>
                        </form>
                      ) : null}
                      {row.status !== "concluido" && !column.next ? (
                        <button type="button" className="round teal" aria-label="Concluir" onClick={() => setConcludeId(row.id)}><span className="ms">check</span></button>
                      ) : null}
                    </div>
                  </article>
                ))}
                {rows.filter((row) => column.statuses.includes(row.status)).length === 0 ? (
                  <p className="px-2 py-4 text-xs text-[#5C6B78]">Ninguém nesta etapa.</p>
                ) : null}
              </div>
            </section>
          ))}
        </div>
      )}
      {current ? (
        <Panel>
          <h2 className="mb-2 font-semibold text-[#0B244C]">Concluir {current.patientName}</h2>
          <ActionForm action={concludeAppointment} submitLabel="Concluir com procedimento">
            <input type="hidden" name="appointmentId" value={current.id} />
            <Field label="Procedimento contratado para baixa">
              <select name="itemIds" className={controlClass} defaultValue="">
                <option value="">Nenhum</option>
                {items.filter((item) => item.patientId === current.patientId).map((item) => (
                  <option key={item.id} value={item.id}>{item.name}{item.regionCode ? ` · ${item.regionCode}` : ""}</option>
                ))}
              </select>
            </Field>
            <Field label="Procedimento do catálogo">
              <select name="catalogId" className={controlClass} defaultValue="">
                <option value="">Não vincular</option>
                {catalog.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </Field>
            <Field label="Próximo início"><input type="datetime-local" name="nextStart" className={controlClass} /></Field>
            <Field label="Próximo fim"><input type="datetime-local" name="nextEnd" className={controlClass} /></Field>
            <Field label="Profissional">
              <select name="nextProfessionalId" className={controlClass}>
                {professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="discharge" value="sim" /> Alta do tratamento</label>
          </ActionForm>
        </Panel>
      ) : null}
    </div>
  );
}
