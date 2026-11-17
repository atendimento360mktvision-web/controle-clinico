import Link from "next/link";
import { notFound } from "next/navigation";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { ORIGIN_LABEL, type Origin } from "@/lib/constants";
import { formatDateTime, formatPhone } from "@/lib/format";
import { ActionForm } from "@/components/action-form";
import { ChartActions } from "@/components/chart-actions";
import { EmptyState, Field, Panel, controlClass } from "@/components/fields";
import { PatientFields } from "@/components/patient-fields";
import { OdontogramPanel } from "@/components/odontogram-panel";
import { StatusBadge } from "@/components/status-badge";
import { saveNote, savePatient, saveQuestionnaire } from "@/server/actions/clinical";

const SECTIONS = [
  ["principais", "Dados principais"],
  ["documentacao", "Documentação"],
  ["telefones", "Telefones"],
  ["clinicos", "Dados clínicos"],
  ["crm", "Orçamentos"],
  ["historico", "Histórico"],
] as const;

export default async function PatientChartPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string }>;
}) {
  const { id } = await params;
  const raw = (await searchParams).aba ?? "principais";
  const aba = raw === "dados" ? "principais" : raw === "crm" ? "crm" : raw;
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const patient = bundle.patients.find((item) => item.id === id);
  if (!patient) notFound();
  const alerts = bundle.alerts.filter((alert) => alert.patientId === id);
  const budgets = bundle.budgets.filter((budget) => budget.patientId === id);
  const notes = bundle.notes.filter((note) => note.patientId === id);
  const forms = bundle.questionnaires.filter((form) => form.patientId === id);
  const visits = bundle.appointments.filter((appointment) => appointment.patientId === id);
  const professional = new Map(bundle.professionals.map((person) => [person.id, person.name]));
  const chart = bundle.charts.find((item) => item.patientId === id);
  const initials = patient.fullName.split(" ").filter((part) => part.length > 2).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

  const others = bundle.patients.filter((item) => item.id !== patient.id).slice(0, 12);
  return (
    <div className="chart-stage">
      <div className="chart-under" aria-hidden="true">
        <p className="co-title">Prontuários</p>
        {others.map((item) => <p key={item.id}>{item.fullName}</p>)}
      </div>
      <div className="chart-dim" />
      <div className="chart-float" role="dialog" aria-modal="true" aria-label={`Prontuário de ${patient.fullName}`}>
        <Link href="/pacientes" className="chart-close" aria-label="Fechar prontuário"><span className="ms">close</span></Link>
    <div className="chart">
      <div className="chart-head" style={{ gridColumn: "1 / -1" }}>
        <div className="chart-id">
          <i>{initials}</i>
          <div>
            <p className="text-sm text-[#7c7f8d]">Prontuário</p>
            <h1 className="co-title">{patient.fullName}</h1>
            <p className="text-sm text-[#5e6278]">{patient.city ?? "Cidade não informada"} · {patient.origin ? ORIGIN_LABEL[patient.origin as Origin] : "sem origem"}</p>
          </div>
        </div>
        <ChartActions patientId={patient.id} />
      </div>
      <nav>
        {SECTIONS.map(([key, label]) => (
          <Link key={key} href={`/pacientes/${id}?aba=${key}`} className={aba === key ? "is-on" : ""}>{label}</Link>
        ))}
        <Link href="/pacientes">Voltar à pesquisa</Link>
      </nav>
      <div className="chart-body">
        {alerts.length ? alerts.map((alert, index) => (
          <p key={`${alert.code}-${index}`} className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-sm">{alert.title}. {alert.message}</p>
        )) : null}
        {aba === "principais" ? (
          <Panel>
            <h2 className="mb-3 font-semibold">Dados principais</h2>
            <ActionForm action={savePatient} submitLabel="Salvar cadastro">
              <PatientFields patient={patient} />
            </ActionForm>
          </Panel>
        ) : null}
        {aba === "documentacao" ? (
          <Panel>
            <h2 className="mb-3 font-semibold">Documentação</h2>
            <p>CPF {patient.cpf ?? "não informado"}</p>
            <p>Nascimento {patient.birthDate?.split("-").reverse().join("/") ?? "não informado"}</p>
            <p>Origem {patient.origin ? ORIGIN_LABEL[patient.origin as Origin] : "não informada"}</p>
            <p>Consentimento {patient.lgpdConsent ? "registrado" : "pendente"}</p>
          </Panel>
        ) : null}
        {aba === "telefones" ? (
          <Panel>
            <h2 className="mb-3 font-semibold">Telefones</h2>
            <p>Paciente {patient.phone ? formatPhone(patient.phone) : "não informado"} · titular {patient.phoneOwner}</p>
            <p>Responsável {patient.guardianName ?? "não informado"} · {patient.guardianPhone ? formatPhone(patient.guardianPhone) : "sem telefone"}</p>
          </Panel>
        ) : null}
        {aba === "clinicos" ? (
          <div className="grid gap-4">
            <Panel>
              <h2 className="mb-3 font-semibold">Evolução</h2>
              {notes.length === 0 ? <EmptyState title="Sem evoluções" body="Registre o que foi observado no atendimento." /> : notes.map((note) => (
                <p key={note.id} className="mb-2 text-sm">{note.authorName} · {formatDateTime(note.createdAt)} · {note.body}</p>
              ))}
              <ActionForm action={saveNote} submitLabel="Registrar evolução">
                <input type="hidden" name="patientId" value={patient.id} />
                <textarea name="body" className={`${controlClass} h-24 py-2`} placeholder="Evolução clínica" />
              </ActionForm>
            </Panel>
            <Panel>
              <h2 className="mb-3 font-semibold">Questionário</h2>
              {forms.map((form) => <p key={form.id} className="mb-2 text-sm">Queixa: {form.answers.queixa}</p>)}
              <ActionForm action={saveQuestionnaire} submitLabel="Salvar questionário">
                <input type="hidden" name="patientId" value={patient.id} />
                {["alergia", "cronica", "medicacao", "gestante"].map((key) => (
                  <Field key={key} label={{ alergia: "Alergia a medicamento?", cronica: "Doença crônica?", medicacao: "Medicação contínua?", gestante: "Gestante?" }[key] ?? key}>
                    <select name={key} className={controlClass} defaultValue=""><option value="">Selecione</option><option value="Não">Não</option><option value="Sim">Sim</option></select>
                  </Field>
                ))}
                <Field label="Queixa principal"><input name="queixa" className={controlClass} /></Field>
                {ctx.clinic.odontogramEnabled ? <Field label="Sangramento gengival?"><input name="sangramento" className={controlClass} /></Field> : <input type="hidden" name="sangramento" value="" />}
              </ActionForm>
            </Panel>
            {ctx.clinic.odontogramEnabled ? (
              <Panel><h2 className="mb-3 font-semibold">Odontograma</h2><OdontogramPanel patientId={patient.id} initial={(chart?.chart as Record<string, unknown> | undefined) ?? null} /></Panel>
            ) : <Panel><h2 className="font-semibold">Odontograma desativado</h2><p className="mt-1 text-sm text-[#5C6B78]">Esta unidade não usa dentes.</p></Panel>}
          </div>
        ) : null}
        {aba === "crm" ? (
          <Panel>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="co-title text-[22px]">Orçamentos</h2>
              <Link href="/orcamentos/novo" className="co-btn">Elaborar</Link>
            </div>
            {budgets.length === 0 ? <EmptyState title="Nenhum orçamento neste filtro" body="Elabore um orçamento a partir do catálogo." /> : budgets.map((budget) => (
              <div key={budget.id} className="record">
                <div>
                  <Link href={`/orcamentos/${budget.id}`} className="font-extrabold text-[#0F4A9A]">#{budget.number} {budget.title}</Link>
                  <p>{bundle.items.filter((item) => item.budgetId === budget.id).map((item) => item.name).join(", ") || "Sem itens"}</p>
                </div>
                <StatusBadge value={budget.status} />
              </div>
            ))}
          </Panel>
        ) : null}
        {aba === "historico" ? (
          <Panel>
            <h2 className="mb-3 font-semibold">Histórico</h2>
            {visits.length === 0 ? <EmptyState title="Sem horários" body="Este paciente ainda não passou pela agenda." /> : visits.map((visit) => (
              <p key={visit.id} className="mb-2 flex justify-between text-sm"><span>{formatDateTime(visit.startAt)} · {professional.get(visit.professionalId)}</span><StatusBadge value={visit.status} /></p>
            ))}
          </Panel>
        ) : null}
      </div>
    </div>
      </div>
    </div>
  );
}
