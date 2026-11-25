"use client";

import { useMemo, useState } from "react";
import { Modal } from "@/components/modal";
import { clinicInstant, formatIsoDate, toDateTimeLocal } from "@/lib/format";
import { CONVENIOS, PAYMENT_METHODS, QUICK_TAGS, coarseType, visitGroups } from "@/lib/visit-kinds";
import { createAppointmentLink, createQuickPatient, saveAgendaBlock, saveAppointment } from "@/server/actions/clinical";

export type AgendaPatient = {
  id: string;
  name: string;
  phone: string;
  phone2: string;
  email: string;
  birthDate: string;
  code: string;
  insurance: string;
  active: boolean;
  phoneAlert: string;
  incomplete?: boolean;
};

export type AgendaEvent = {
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

type Person = { id: string; name: string };
type Room = { id: string; name: string };
type Item = { id: string; patientId: string; name: string; status: string };
type ReturnRow = { id: string; patientId: string; patientName: string; dueDate: string; reason: string; status: string };
type MoneyRow = { id: string; patientId: string; title: string; status: string; kind: "orcamento" | "contrato" };
type PaymentRow = { id: string; patientId: string; appointmentId: string | null; amountCents: number; method: string; status: string };
type ReminderRow = { appointmentId: string | null; body: string; when: string };

const WEEK: [number, string][] = [
  [1, "Seg"],
  [2, "Ter"],
  [3, "Qua"],
  [4, "Qui"],
  [5, "Sex"],
  [6, "Sáb"],
  [0, "Dom"],
];

function splitLocal(value: string) {
  const [date, time] = value.split("T");
  return { date: date || "", time: (time || "08:00").slice(0, 5) };
}

function joinLocal(date: string, time: string) {
  return `${date}T${time}`;
}

function toIso(local: string) {
  const { date, time } = splitLocal(local);
  const [hour, minute] = time.split(":").map(Number);
  return clinicInstant(date, hour || 0, minute || 0).toISOString();
}

function addMonth(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + 1, day));
  return date.toISOString().slice(0, 10);
}

function weekdayOf(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function eachDate(start: string, until: string, days: number[]) {
  const found: string[] = [];
  const [year, month, day] = start.split("-").map(Number);
  for (let index = 0; index < 62; index += 1) {
    const date = new Date(Date.UTC(year, month - 1, day + index));
    const iso = date.toISOString().slice(0, 10);
    if (iso > until) break;
    if (days.includes(date.getUTCDay())) found.push(iso);
  }
  return found;
}

export function AppointmentDialog({
  patients,
  professionals,
  rooms,
  items,
  returns,
  money,
  payments,
  reminders,
  events,
  canFinance,
  dental,
  start,
  end,
  professionalId,
  roomId,
  patientId,
  returnId,
  event,
  block,
  onClose,
  onPatient,
  onSaved,
  onMany,
}: {
  patients: AgendaPatient[];
  professionals: Person[];
  rooms: Room[];
  items: Item[];
  returns: ReturnRow[];
  money: MoneyRow[];
  payments: PaymentRow[];
  reminders: ReminderRow[];
  events: AgendaEvent[];
  canFinance: boolean;
  dental: boolean;
  start: string;
  end: string;
  professionalId: string;
  roomId: string;
  patientId?: string;
  returnId?: string;
  event?: AgendaEvent | null;
  block?: boolean;
  onClose: () => void;
  onPatient: (patient: AgendaPatient) => void;
  onSaved: (event: AgendaEvent, notice?: string) => void;
  onMany: (events: AgendaEvent[]) => void;
}) {
  const initialPatient = patients.find((patient) => patient.id === (patientId || event?.patientId));
  const [step, setStep] = useState<"busca" | "form" | "rapido" | "compromisso">(block ? "compromisso" : initialPatient ? "form" : "busca");
  const [query, setQuery] = useState("");
  const [patient, setPatient] = useState<AgendaPatient | null>(initialPatient ?? null);
  const [tab, setTab] = useState<"agenda" | "contato" | "financeiro" | "obs">("agenda");
  const [blockTab, setBlockTab] = useState<"dados" | "recorrencia" | "obs">("dados");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [link, setLink] = useState("");
  const [moreItems, setMoreItems] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [showCapture, setShowCapture] = useState(false);
  const [quick, setQuick] = useState(Boolean(patient && !patient.code));
  const when = splitLocal(start);
  const finish = splitLocal(end);
  const [date, setDate] = useState(when.date);
  const [startTime, setStartTime] = useState(when.time);
  const [endTime, setEndTime] = useState(finish.time);
  const [person, setPerson] = useState(professionalId);
  const [room, setRoom] = useState(roomId || rooms[0]?.id || "");
  const [visitKind, setVisitKind] = useState(event?.visitKind || "avaliacao_clinico");
  const [related, setRelated] = useState(returnId || "");
  const [itemId, setItemId] = useState("");
  const [convenio, setConvenio] = useState(initialPatient?.insurance && initialPatient.insurance !== "" ? initialPatient.insurance : "Particular");
  const [skip, setSkip] = useState(false);
  const [email, setEmail] = useState(initialPatient?.email ?? "");
  const [phone, setPhone] = useState(initialPatient?.phone ?? "");
  const [phone2, setPhone2] = useState(initialPatient?.phone2 ?? "");
  const [phoneAlert, setPhoneAlert] = useState(initialPatient?.phoneAlert === "nao_avisar" ? "nao" : "avisar");
  const [phone2Alert, setPhone2Alert] = useState("avisar");
  const [birth, setBirth] = useState(initialPatient?.birthDate ?? "");
  const [notes, setNotes] = useState(event?.notes ?? "");
  const [capture, setCapture] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("pix");
  const [financeLink, setFinanceLink] = useState("");
  const existingReminder = reminders.find((item) => item.appointmentId === event?.id);
  const [remind, setRemind] = useState(Boolean(existingReminder));
  const [remindText, setRemindText] = useState(existingReminder?.body ?? "");
  const [remindWhen, setRemindWhen] = useState(existingReminder ? toDateTimeLocal(new Date(existingReminder.when)) : start);
  const [title, setTitle] = useState(event?.block ? event.notes || event.title : "");
  const [allDay, setAllDay] = useState(Boolean(event?.allDay));
  const [blockNotes, setBlockNotes] = useState(event?.block ? "" : "");
  const [until, setUntil] = useState(addMonth(when.date));
  const [days, setDays] = useState<number[]>([weekdayOf(when.date)]);
  const [repeat, setRepeat] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickPhone, setQuickPhone] = useState("");
  const [quickBirth, setQuickBirth] = useState("");
  const [quickPlan, setQuickPlan] = useState("Particular");

  const found = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (text.length < 1) return [];
    const digits = text.replace(/\D/g, "");
    return patients.filter((item) => {
      const blob = `${item.name} ${item.code} ${item.phone} ${item.phone2}`.toLowerCase();
      return blob.includes(text) || (digits.length >= 2 && `${item.phone}${item.phone2}${item.code}`.replace(/\D/g, "").includes(digits));
    }).slice(0, 8);
  }, [patients, query]);

  const mine = events.filter((item) => patient && item.patientId === patient.id && !item.block);
  const cancelled = mine.filter((item) => item.status === "cancelado").length;
  const missed = mine.filter((item) => item.status === "faltou").length;
  const presence = mine.length ? Math.round(((mine.length - cancelled - missed) / mine.length) * 100) : 100;
  const openItems = items.filter((item) => patient && item.patientId === patient.id && item.status !== "realizado" && item.status !== "cancelado");
  const doneItems = items.filter((item) => patient && item.patientId === patient.id && item.status === "realizado");
  const shownItems = moreItems ? openItems : openItems.slice(0, 4);
  const patientReturns = returns.filter((item) => patient && item.patientId === patient.id && item.status !== "resolvido");
  const patientMoney = money.filter((item) => patient && item.patientId === patient.id && !["cancelado", "recusado", "encerrado"].includes(item.status));
  const pendingPay = payments.filter((item) => patient && item.patientId === patient.id && item.status !== "recebido");
  const dates = eachDate(date, until, days);
  const personName = professionals.find((item) => item.id === person)?.name ?? "";
  const headerWhen = `${date.split("-").reverse().join("/")} · ${allDay && step === "compromisso" ? "Dia todo" : `${startTime} – ${endTime}`}`;

  function choose(next: AgendaPatient) {
    setPatient(next);
    setEmail(next.email);
    setPhone(next.phone);
    setPhone2(next.phone2);
    setBirth(next.birthDate);
    setConvenio(next.insurance || "Particular");
    setPhoneAlert(next.phoneAlert === "nao_avisar" ? "nao" : "avisar");
    setStep("form");
  }

  async function createPatient() {
    setPending(true);
    setError("");
    const data = new FormData();
    data.set("fullName", quickName);
    data.set("phone", quickPhone);
    data.set("birthDate", quickBirth);
    data.set("convenio", quickPlan);
    const result = await createQuickPatient(data);
    setPending(false);
    if (!result.ok || !result.id) {
      setError(result.ok ? "Não foi possível criar o paciente." : result.error);
      return;
    }
    const created: AgendaPatient = {
      id: result.id,
      name: quickName,
      phone: quickPhone,
      phone2: "",
      email: "",
      birthDate: quickBirth,
      code: "novo",
      insurance: quickPlan,
      active: true,
      phoneAlert: "avisar",
      incomplete: true,
    };
    onPatient(created);
    setQuick(true);
    choose(created);
  }

  async function saveForm() {
    if (!patient) return;
    setPending(true);
    setError("");
    const data = new FormData();
    if (event && !event.block) data.set("id", event.id);
    data.set("patientId", patient.id);
    data.set("professionalId", person);
    data.set("roomId", room);
    data.set("start", joinLocal(date, startTime));
    data.set("end", joinLocal(date, endTime));
    data.set("visitKind", visitKind);
    data.set("returnId", related);
    data.set("itemId", itemId);
    data.set("convenio", convenio);
    data.set("skipAvailability", skip ? "1" : "0");
    data.set("email", email);
    data.set("phone", phone);
    data.set("phone2", phone2);
    data.set("phoneAlert", phoneAlert);
    data.set("phone2Alert", phone2Alert);
    data.set("birthDate", birth);
    data.set("notes", notes);
    data.set("captacao", capture);
    data.set("status", event?.status && !["cancelado", "concluido", "faltou"].includes(event.status) ? event.status : "agendado");
    if (quick) data.set("agendaRapida", "1");
    if (remind) {
      data.set("lembrete", "1");
      data.set("lembreteTexto", remindText);
      data.set("lembreteQuando", remindWhen);
    }
    if (canFinance && amount) {
      data.set("amount", amount);
      data.set("method", method);
      data.set("financeLink", financeLink);
    }
    const result = await saveAppointment(data);
    setPending(false);
    if (!result.ok || !result.id) {
      setError(result.ok ? "Não foi possível salvar." : result.error);
      return;
    }
    const procedure = items.find((item) => item.id === itemId)?.name ?? event?.procedure ?? "";
    onSaved({
      id: result.id,
      title: patient.name,
      start: toIso(joinLocal(date, startTime)),
      end: toIso(joinLocal(date, endTime)),
      professionalId: person,
      roomId: room || null,
      status: event?.status && !["cancelado"].includes(event.status) ? event.status : "agendado",
      patientId: patient.id,
      patientName: patient.name,
      phone,
      code: patient.code,
      type: coarseType(visitKind),
      notes,
      convenio: convenio !== "Particular",
      procedure,
      block: false,
      visitKind,
    }, result.message);
  }

  async function saveBlock() {
    setPending(true);
    setError("");
    const data = new FormData();
    if (event?.block) data.set("id", event.id);
    data.set("title", title);
    data.set("professionalId", person);
    data.set("notes", blockNotes);
    data.set("allDay", allDay ? "1" : "0");
    data.set("repeat", repeat && !event?.block ? "1" : "0");
    const occurrences = (repeat && !event?.block ? dates : [date]).map((day) => {
      const from = allDay ? "08:00" : startTime;
      const to = allDay ? "23:00" : endTime;
      return `${joinLocal(day, from)}|${joinLocal(day, to)}`;
    });
    data.set("occurrences", occurrences.join("\n"));
    const result = await saveAgendaBlock(data);
    setPending(false);
    if (!result.ok || !result.ids?.length) {
      setError(result.ok ? "Não foi possível salvar." : result.error);
      return;
    }
    onMany(result.ids.map((id, index) => {
      const [from, to] = occurrences[index].split("|");
      return {
        id,
        title,
        start: toIso(from),
        end: toIso(to),
        professionalId: person,
        roomId: null,
        status: "confirmado",
        patientId: "",
        patientName: "",
        phone: "",
        code: "",
        type: "compromisso",
        notes: title,
        convenio: false,
        procedure: "",
        block: true,
        allDay,
      };
    }));
  }

  async function makeLink() {
    if (!event?.id || event.block) return;
    const data = new FormData();
    data.set("id", event.id);
    const result = await createAppointmentLink(data);
    if (!result.ok || !result.href) {
      setError(result.ok ? "Link indisponível." : result.error);
      return;
    }
    setLink(result.href);
  }

  const band = `${["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][weekdayOf(date)]}, ${date.slice(8)}/${date.slice(5, 7)} · ${startTime} – ${endTime}`;

  return (
    <Modal label={step === "compromisso" ? "Novo Compromisso" : event && !event.block ? "Agendamento" : "Novo Agendamento"} onClose={onClose} panelClassName="ag-dialog ag-dialog-wide">
        <header className="ag-dialog-head">
          <h2>{step === "compromisso" ? "Novo Compromisso" : event && !event.block ? "Agendamento" : "Novo Agendamento"}</h2>
          <p data-testid="ag-when">{personName} · {step === "busca" ? band : headerWhen}</p>
        </header>

        {step === "busca" ? (
          <>
            <label className="ag202-searchlabel">Pesquisar paciente
              <input data-testid="ag-search" value={query} onChange={(input) => setQuery(input.target.value)} placeholder="Nome, código ou telefone..." />
            </label>
            <ul className="ag202-results">
              {found.map((item) => (
                <li key={item.id}><button type="button" onClick={() => choose(item)}>{item.name} · {item.code} {item.phone}</button></li>
              ))}
            </ul>
            <div className="ag202-modal-actions">
              <button type="button" className="purple" onClick={() => setStep("compromisso")}>Criar Compromisso</button>
              <button type="button" onClick={() => setStep("rapido")}>Paciente Novo</button>
              <button type="button" onClick={onClose}>Fechar</button>
            </div>
          </>
        ) : null}

        {step === "rapido" ? (
          <div className="ag-form">
            <h3>Paciente novo</h3>
            <label>Nome<input value={quickName} onChange={(input) => setQuickName(input.target.value)} /></label>
            <label>Telefone<input value={quickPhone} onChange={(input) => setQuickPhone(input.target.value)} placeholder="11999990000" /></label>
            <label>Nascimento<input type="date" value={quickBirth} onChange={(input) => setQuickBirth(input.target.value)} /></label>
            <label>Convênio
              <select value={quickPlan} onChange={(input) => setQuickPlan(input.target.value)}>{CONVENIOS.map((item) => <option key={item}>{item}</option>)}</select>
            </label>
            <div className="ag202-modal-actions">
              <button type="button" onClick={() => setStep("busca")}>Voltar</button>
              <button type="button" className="is-primary" disabled={pending} onClick={() => void createPatient()}>Criar e continuar</button>
            </div>
          </div>
        ) : null}

        {step === "form" && patient ? (
          <>
            <div className="ag-patient">
              <a className="ag-avatar" href={`/pacientes/${patient.id}`}>{patient.name.split(" ").slice(0, 2).map((part) => part[0]).join("")}</a>
              <div>
                <span className="seal-ok">{patient.active ? "Paciente ativo" : "Inativo"}</span>
                {patient.incomplete ? <p className="ag202-note" role="status">Cadastro incompleto. Falta CPF, origem ou consentimento. Dá para agendar e editar; complete a ficha depois.</p> : null}
                <strong>{patient.name}</strong>
                <p>{patient.code} · {birth ? formatIsoDate(birth) : "sem nascimento"} · {phone}</p>
              </div>
              <button type="button" onClick={() => { setPatient(null); setStep("busca"); }}>Trocar</button>
              <b title={`${cancelled} Cancelou dos ${mine.length} Agendamentos`}>{presence}%</b>
            </div>
            <div className="ag-tabs">
              <button type="button" className={tab === "agenda" ? "is-on" : ""} onClick={() => setTab("agenda")}>Agendamento</button>
              <button type="button" className={tab === "contato" ? "is-on" : ""} onClick={() => setTab("contato")}>Contato</button>
              <button type="button" className={tab === "financeiro" ? "is-on" : ""} onClick={() => setTab("financeiro")}>Financeiro {canFinance ? "" : "🔒"}</button>
              <button type="button" className={tab === "obs" ? "is-on" : ""} onClick={() => setTab("obs")}>Observações</button>
            </div>
            {tab === "agenda" ? (
              <div className="ag-form">
                <label>Data<input type="date" value={date} onChange={(input) => setDate(input.target.value)} /></label>
                <label>Início<input type="time" value={startTime} onChange={(input) => setStartTime(input.target.value)} /></label>
                <label>Fim<input type="time" value={endTime} onChange={(input) => setEndTime(input.target.value)} /></label>
                <label>Retorno relacionado
                  <select value={related} onChange={(input) => setRelated(input.target.value)}>
                    <option value="">Nenhum</option>
                    {patientReturns.map((item) => <option key={item.id} value={item.id}>{item.dueDate.split("-").reverse().join("/")} {item.reason}</option>)}
                  </select>
                </label>
                <label>Tipo de atendimento
                  <select value={visitKind} onChange={(input) => setVisitKind(input.target.value)}>
                    {visitGroups(dental).map((group) => (
                      <optgroup key={group.label} label={group.label}>
                        {group.items.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </label>
                <label>Profissional
                  <select value={person} onChange={(input) => setPerson(input.target.value)}>
                    {professionals.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </label>
                <label>Consultório
                  <select data-testid="ag-room" value={room} onChange={(input) => setRoom(input.target.value)}>
                    {rooms.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </label>
                <div className="ag-chips">
                  <span>Próximos procedimentos</span>
                  {shownItems.map((item, index) => (
                    <button type="button" key={item.id} className={itemId === item.id ? "is-on" : ""} onClick={() => setItemId(item.id)}>{index + 1}. {item.name}</button>
                  ))}
                  {openItems.length > 4 ? <button type="button" onClick={() => setMoreItems((value) => !value)}>Ver mais (+{openItems.length - 4})</button> : null}
                  <button type="button" onClick={() => setShowDone((value) => !value)}>Concluídos ({doneItems.length})</button>
                  {showDone ? doneItems.map((item) => <em key={item.id}>{item.name}</em>) : null}
                </div>
                <button type="button" onClick={() => setShowCapture((value) => !value)}>+ Indicar captação</button>
                {showCapture ? <label>Origem ou indicação<input value={capture} onChange={(input) => setCapture(input.target.value)} /></label> : null}
                <label>Convênio do paciente
                  <select value={convenio} onChange={(input) => setConvenio(input.target.value)}>{(convenio && !CONVENIOS.includes(convenio) ? [convenio, ...CONVENIOS] : CONVENIOS).map((item) => <option key={item}>{item}</option>)}</select>
                </label>
                <label className="ag-check"><input data-testid="ag-skip" type="checkbox" checked={skip} onChange={(input) => setSkip(input.target.checked)} /> Não validar disponibilidade</label>
              </div>
            ) : null}
            {tab === "contato" ? (
              <div className="ag-form">
                <label>Email<input type="email" value={email} onChange={(input) => setEmail(input.target.value)} /></label>
                <label>Cartão do convênio<input value={convenio === "Particular" ? "" : convenio} onChange={(input) => setConvenio(input.target.value || "Particular")} /></label>
                <label>Telefone 1
                  <span className="ag-inline">
                    <select defaultValue="55"><option value="55">Brasil +55</option><option>Bolívia</option><option>EUA</option><option>Moçambique</option><option>Nova Zelândia</option><option>Paraguai</option><option>Peru</option><option>Portugal</option><option>Outros</option></select>
                    <input value={phone} onChange={(input) => setPhone(input.target.value)} />
                    <select value={phoneAlert} onChange={(input) => setPhoneAlert(input.target.value)}><option value="avisar">Avisar</option><option value="nao">Não avisar</option></select>
                  </span>
                </label>
                <label>Telefone 2
                  <span className="ag-inline">
                    <select defaultValue="55"><option value="55">Brasil +55</option><option>Outros</option></select>
                    <input value={phone2} onChange={(input) => setPhone2(input.target.value)} />
                    <select value={phone2Alert} onChange={(input) => setPhone2Alert(input.target.value)}><option value="avisar">Avisar</option><option value="nao">Não avisar</option></select>
                  </span>
                </label>
                <label>Nascimento<input type="date" value={birth} onChange={(input) => setBirth(input.target.value)} /></label>
              </div>
            ) : null}
            {tab === "financeiro" ? (
              canFinance ? (
                <div className="ag-form">
                  <label>Valor<input value={amount} onChange={(input) => setAmount(input.target.value)} placeholder="150,00" /></label>
                  <label>Forma de pagamento
                    <select value={method} onChange={(input) => setMethod(input.target.value)}>{PAYMENT_METHODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
                  </label>
                  <label>Orçamento ou contrato
                    <select value={financeLink} onChange={(input) => setFinanceLink(input.target.value)}>
                      <option value="">Sem vínculo</option>
                      {patientMoney.map((item) => <option key={item.id} value={item.id}>{item.kind === "orcamento" ? "Orçamento" : "Contrato"} {item.title}</option>)}
                    </select>
                  </label>
                  <ul>{pendingPay.map((item) => <li key={item.id}>Pendente {(item.amountCents / 100).toFixed(2)} · {item.method}</li>)}</ul>
                  {pendingPay.length === 0 ? <p>Nenhum pagamento pendente deste paciente.</p> : null}
                </div>
              ) : <p className="ag-lock">Financeiro bloqueado para este perfil.</p>
            ) : null}
            {tab === "obs" ? (
              <div className="ag-form">
                <label>Descrição complementar<textarea value={notes} onChange={(input) => setNotes(input.target.value)} /></label>
                <div className="ag-chips">
                  {QUICK_TAGS.map((tag) => <button type="button" key={tag} onClick={() => setNotes((current) => current.includes(tag) ? current : `${current}${current ? "\n" : ""}${tag}`)}>{tag}</button>)}
                </div>
              </div>
            ) : null}
            <footer className="ag-foot">
              <div>
                <button type="button" onClick={() => setRemind(true)}>Lembrete</button>
                {event && !event.block ? <button type="button" onClick={() => void makeLink()}>Link</button> : null}
              </div>
              <div>
                <button type="button" onClick={onClose}>Fechar</button>
                <button type="button" className="is-primary" data-testid="ag-save" disabled={pending} onClick={() => void saveForm()}>{pending ? "Salvando..." : "Salvar"}</button>
              </div>
            </footer>
            {remind ? (
              <div className="ag-form">
                <label>Texto do lembrete<textarea value={remindText} onChange={(input) => setRemindText(input.target.value)} /></label>
                <label>Quando<input type="datetime-local" value={remindWhen} onChange={(input) => setRemindWhen(input.target.value)} /></label>
              </div>
            ) : null}
            {link ? <p><a href={link}>{link}</a></p> : null}
          </>
        ) : null}

        {step === "compromisso" ? (
          <>
            <div className="ag-tabs">
              <button type="button" className={blockTab === "dados" ? "is-on" : ""} onClick={() => setBlockTab("dados")}>Compromisso profissional</button>
              <button type="button" className={blockTab === "recorrencia" ? "is-on" : ""} onClick={() => setBlockTab("recorrencia")}>Recorrência</button>
              <button type="button" className={blockTab === "obs" ? "is-on" : ""} onClick={() => setBlockTab("obs")}>Observações</button>
            </div>
            {blockTab === "dados" ? (
              <div className="ag-form">
                <label>Título<input data-testid="ag-title" value={title} onChange={(input) => setTitle(input.target.value)} placeholder="Ex: Reunião, Bloqueio, Intervalo..." /></label>
                <div className="ag-tabs">
                  <button type="button" className={!allDay ? "is-on" : ""} onClick={() => setAllDay(false)}>Horário</button>
                  <button type="button" data-testid="ag-all-day" className={allDay ? "is-on" : ""} onClick={() => setAllDay(true)}>Dia todo</button>
                </div>
                <label>Data<input type="date" value={date} onChange={(input) => { setDate(input.target.value); setDays([weekdayOf(input.target.value)]); }} /></label>
                {allDay ? null : (
                  <>
                    <label>Início<input type="time" value={startTime} onChange={(input) => setStartTime(input.target.value)} /></label>
                    <label>Fim<input type="time" value={endTime} onChange={(input) => setEndTime(input.target.value)} /></label>
                  </>
                )}
                <label>Profissional
                  <select value={person} onChange={(input) => setPerson(input.target.value)}>{professionals.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
                </label>
              </div>
            ) : null}
            {blockTab === "recorrencia" ? (
              <div className="ag-form">
                <label className="ag-check"><input data-testid="ag-repeat" type="checkbox" checked={repeat} onChange={(input) => setRepeat(input.target.checked)} /> Repetir nos dias marcados</label>
                <div className="ag-chips">
                  {WEEK.map(([value, label]) => (
                    <button type="button" key={label} className={days.includes(value) ? "is-on" : ""} onClick={() => setDays((current) => current.includes(value) ? current.filter((day) => day !== value) : [...current, value])}>{label}</button>
                  ))}
                </div>
                <label>Até<input type="date" value={until} onChange={(input) => setUntil(input.target.value)} /></label>
                <p data-testid="ag-count">{repeat ? dates.length : 1} compromissos</p>
                <p>{repeat ? "Ao salvar, o compromisso será criado para cada dia selecionado no período." : "Sem repetir, fica só o dia escolhido."}</p>
              </div>
            ) : null}
            {blockTab === "obs" ? (
              <label className="ag-form">Informação complementar<textarea value={blockNotes} onChange={(input) => setBlockNotes(input.target.value)} /></label>
            ) : null}
            <footer className="ag-foot">
              <span />
              <div>
                <button type="button" onClick={onClose}>Fechar</button>
                <button type="button" className="is-primary" data-testid="ag-save-block" disabled={pending} onClick={() => void saveBlock()}>{pending ? "Salvando..." : "Salvar"}</button>
              </div>
            </footer>
          </>
        ) : null}
        {error ? <p role="alert" data-testid="form-error">{error}</p> : null}
    </Modal>
  );
}
