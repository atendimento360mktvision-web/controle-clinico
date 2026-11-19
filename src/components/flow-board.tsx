"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { concludeAppointment, moveFlow } from "@/server/actions/clinical";
import { ActionForm } from "./action-form";
import { Field, Panel, controlClass } from "./fields";
import { StatusBadge } from "./status-badge";

const COLUMNS = [
  { title: "Aguardando Para Hoje", statuses: ["agendado", "confirmado"], next: "chegou", nextLabel: "Chegou" },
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
  const router = useRouter();
  const [list, setList] = useState(false);
  const [dropColumn, setDropColumn] = useState<string | null>(null);
  const dragId = useRef("");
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
  const now = new Date(Date.now() - 3 * 60 * 60 * 1000);
  const nowMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();
  const nowLabel = `${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")}`;
  async function dropOn(columnTitle: string, id: string) {
    const dragged = id || dragId.current;
    const row = rows.find((item) => item.id === dragged);
    const target = columnTitle.startsWith("Aguardando") ? "confirmado" : columnTitle.startsWith("Em Espera") ? "chegou" : "em_atendimento";
    const same = columnTitle.startsWith("Aguardando")
      ? row && ["agendado", "confirmado"].includes(row.status)
      : row?.status === target;
    if (!row || same) return;
    const data = new FormData();
    data.set("id", dragged);
    data.set("status", target);
    await moveFlow(data);
    router.refresh();
  }

  return (
    <div className="grid gap-4">
      <button type="button" className="flow-menu" aria-label="Menu do fluxo"><span className="ms">menu</span></button>
      <div className="kpi-row">
        <article className="kpi" style={{ borderColor: (rows.length ? Math.round((busy / rows.length) * 100) : 0) < 50 ? "#cc1233" : "#3bac4d" }}><span className="ms">percent</span><b>{rows.length ? Math.round((busy / rows.length) * 100) : 0}%</b><span>Taxa de Ocupação</span></article>
        <article className="kpi"><span className="ms">hourglass_empty</span><b>{waitAvg} min</b><span>Tempo Médio Espera</span></article>
        <article className="kpi"><span className="ms">stethoscope</span><b>{consultAvg} min</b><span>Tempo Médio Consulta</span></article>
        <article className="kpi" style={{ borderColor: "#e39b3b" }}><span className="ms">speed</span><b>{done}/h</b><span>Produtividade</span></article>
        <article className="kpi" style={{ borderColor: "#cc1233" }}><span className="ms">priority_high</span><b>{late}</b><span>Atrasados &gt; 1h</span></article>
      </div>
      <div className="flex gap-2">
        <button type="button" className={`h-9 rounded-lg px-3 text-sm ${!list ? "bg-[#2267B8] text-white" : "bg-white text-[#0B244C]"}`} onClick={() => setList(false)}>Kanban</button>
        <button type="button" className={`h-9 rounded-lg px-3 text-sm ${list ? "bg-[#2267B8] text-white" : "bg-white text-[#0B244C]"}`} onClick={() => setList(true)}>Listas</button>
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
            <section
              key={column.title}
              className={`flow-col ${column.title.startsWith("Aguardando") ? "is-scroll" : ""} ${dropColumn === column.title ? "is-drop" : ""}`}
              onDragOver={(event) => { event.preventDefault(); setDropColumn(column.title); }}
              onDragLeave={() => setDropColumn((current) => current === column.title ? null : current)}
              onDrop={(event) => {
                event.preventDefault();
                setDropColumn(null);
                const fromCard = event.dataTransfer.getData("application/x-appointment-id") || event.dataTransfer.getData("text/plain");
                void dropOn(column.title, fromCard || dragId.current);
              }}
            >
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
                {(() => {
                  const visible = rows.filter((row) => {
                    if (!column.statuses.includes(row.status)) return false;
                    if (professionalFilter !== "todos" && row.professionalName !== professionalFilter) return false;
                    if (!column.title.startsWith("Aguardando")) return true;
                    if (waitQuery.trim() && !row.patientName.toLowerCase().includes(waitQuery.trim().toLowerCase())) return false;
                    return true;
                  }).filter((row, index, listRows) => !column.title.startsWith("Aguardando") || listRows.findIndex((item) => item.patientId === row.patientId && item.time === row.time) === index)
                    .sort((a, b) => a.time.localeCompare(b.time));
                  let marked = false;
                  const cards = visible.flatMap((row) => {
                    const minutes = Number(row.time.slice(0, 2)) * 60 + Number(row.time.slice(3, 5));
                    const marker = !marked && column.title.startsWith("Aguardando") && minutes >= nowMinutes
                      ? <div key="agora" className="flow-now">Agora {nowLabel}</div>
                      : null;
                    if (marker) marked = true;
                    return [
                      marker,
                      <article
                        key={row.id}
                        className="flow-card text-sm"
                        data-appointment-id={row.id}
                        draggable
                        onDragStart={(event) => {
                          const id = event.currentTarget.dataset.appointmentId ?? "";
                          dragId.current = id;
                          event.dataTransfer.setData("application/x-appointment-id", id);
                          event.dataTransfer.setData("text/plain", id);
                          event.dataTransfer.effectAllowed = "move";
                          event.stopPropagation();
                        }}
                      >
                        <div>
                          <span className={row.status === "confirmado" ? "seal-ok" : row.status === "faltou" || row.status === "cancelado" ? "seal-bad" : "seal-wait"}>{row.status === "confirmado" ? "Confirmado" : row.status === "agendado" ? "Agendado" : row.status === "chegou" ? "Em espera" : row.status === "em_atendimento" ? "Em atendimento" : row.status === "concluido" ? "Atendido" : row.status === "faltou" ? "Faltou" : "Desmarcado"}</span>
                          <p className="font-medium text-[#173942]">{row.time}</p>
                          <p>{row.patientName}</p>
                          <p className="text-[#5C6B78]">{row.professionalName}</p>
                          <p className="text-[#2267B8]">{row.procedureName}</p>
                        </div>
                        <div className="flow-side flow-outline" draggable={false}>
                          <a className="round" href="/fluxo" aria-label="Entrar" draggable={false}><span className="ms">login</span></a>
                          <button type="button" className="round" aria-label="Imprimir" draggable={false} onClick={() => window.print()}><span className="ms">print</span></button>
                          <a className="round" href="/conversas" aria-label="Conversas" draggable={false}><span className="ms">chat</span></a>
                          {row.status !== "concluido" && !column.next ? (
                            <button type="button" className="flow-next" onClick={() => setConcludeId(row.id)}>Concluir</button>
                          ) : null}
                          {column.next ? (
                            <form action={async (formData) => { await moveFlow(formData); }}>
                              <input type="hidden" name="id" value={row.id} />
                              <input type="hidden" name="status" value={column.next} />
                              <button className="flow-next" type="submit">{column.nextLabel}</button>
                            </form>
                          ) : null}
                        </div>
                      </article>,
                    ];
                  });
                  if (!marked && column.title.startsWith("Aguardando")) cards.push(<div key="agora" className="flow-now">Agora {nowLabel}</div>);
                  return cards;
                })()}
                {rows.filter((row) => column.statuses.includes(row.status)).length === 0 ? (
                  <p className="px-2 py-4 text-xs text-[#5C6B78]">{column.title.startsWith("Aguardando") ? "Nenhum agendamento neste filtro" : column.title.startsWith("Em Espera") ? "Nenhum Paciente em Espera" : "Nenhum Paciente sendo Atendido"}</p>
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
