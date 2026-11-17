import Link from "next/link";
import { notFound } from "next/navigation";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { ORIGIN_LABEL, type Origin } from "@/lib/constants";
import { formatCents, formatDateTime, formatPhone } from "@/lib/format";
import { ActionForm } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Panel, controlClass } from "@/components/fields";
import { PatientFields } from "@/components/patient-fields";
import { OdontogramPanel } from "@/components/odontogram-panel";
import { StatusBadge } from "@/components/status-badge";
import { saveNote, savePatient, saveQuestionnaire } from "@/server/actions/clinical";

export default async function PatientChartPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ aba?: string }>;
}) {
  const { id } = await params;
  const { aba = "dados" } = await searchParams;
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

  return (
    <div>
      <PageHeader title={patient.fullName} description={`${patient.city ?? "Cidade não informada"} · ${patient.origin ? ORIGIN_LABEL[patient.origin as Origin] : "sem origem"}`}>
        <Link href="/pacientes" className="text-sm text-[#0F4A9A]">Voltar à pesquisa</Link>
      </PageHeader>
      <div className="co-tabs">
        <Link href={`/pacientes/${id}`} className={aba === "dados" ? "is-on" : ""}>Dados cadastrais</Link>
        <Link href={`/pacientes/${id}?aba=clinicos`} className={aba === "clinicos" ? "is-on" : ""}>Dados clínicos</Link>
        <Link href={`/pacientes/${id}?aba=crm`} className={aba === "crm" ? "is-on" : ""}>CRM</Link>
      </div>
      {alerts.length ? (
        <div className="mb-4 grid gap-2">
          {alerts.map((alert, index) => (
            <p key={`${alert.code}-${index}`} className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">
              <strong>{alert.title}.</strong> {alert.message}
            </p>
          ))}
        </div>
      ) : null}
      {aba === "crm" ? null : <div className="grid gap-4 xl:grid-cols-2">
        <Panel>
          <h2 className="mb-3 font-semibold text-[#0B244C]">Dados cadastrais</h2>
          <p className="mb-3 text-sm text-[#5C6B78]">Telefone {patient.phone ? formatPhone(patient.phone) : "não informado"}</p>
          <ActionForm action={savePatient} submitLabel="Salvar cadastro">
            <PatientFields patient={patient} />
          </ActionForm>
        </Panel>
        <div className="grid gap-4">
          <Panel>
            <h2 className="mb-3 font-semibold text-[#0B244C]">Evolução</h2>
            {notes.length === 0 ? <EmptyState title="Sem evoluções" body="Registre o que foi observado no atendimento." /> : null}
            <ul className="mb-3 grid gap-2">
              {notes.map((note) => (
                <li key={note.id} className="rounded-lg bg-[#F7F8FA] p-3 text-sm">
                  <p className="text-xs text-[#5C6B78]">{note.authorName} · {formatDateTime(note.createdAt)}</p>
                  <p className="mt-1">{note.body}</p>
                </li>
              ))}
            </ul>
            <ActionForm action={saveNote} submitLabel="Registrar evolução">
              <input type="hidden" name="patientId" value={patient.id} />
              <textarea name="body" className={`${controlClass} h-24 py-2`} placeholder="Evolução clínica" />
            </ActionForm>
          </Panel>
          <Panel>
            <h2 className="mb-3 font-semibold text-[#0B244C]">Questionário</h2>
            {forms.length === 0 ? <p className="mb-3 text-sm text-[#5C6B78]">Nenhuma anamnese preenchida.</p> : (
              <ul className="mb-3 grid gap-2 text-sm">
                {forms.map((form) => (
                  <li key={form.id} className="rounded-lg bg-[#F7F8FA] p-3">
                    <p className="text-xs text-[#5C6B78]">{formatDateTime(form.createdAt)} · {form.kind === "anamnese_odonto" ? "Anamnese odontológica" : "Anamnese geral"}</p>
                    <p className="mt-1">Queixa: {form.answers.queixa}</p>
                  </li>
                ))}
              </ul>
            )}
            <ActionForm action={saveQuestionnaire} submitLabel="Salvar questionário">
              <input type="hidden" name="patientId" value={patient.id} />
              {["alergia", "cronica", "medicacao", "gestante"].map((key) => (
                <Field key={key} label={{ alergia: "Alergia a medicamento?", cronica: "Doença crônica?", medicacao: "Medicação contínua?", gestante: "Gestante?" }[key] ?? key}>
                  <select name={key} className={controlClass} defaultValue="">
                    <option value="">Selecione</option>
                    <option value="Não">Não</option>
                    <option value="Sim">Sim</option>
                  </select>
                </Field>
              ))}
              <Field label="Queixa principal">
                <input name="queixa" className={controlClass} />
              </Field>
              {ctx.clinic?.odontogramEnabled ? (
                <Field label="Sangramento gengival?">
                  <input name="sangramento" className={controlClass} />
                </Field>
              ) : <input type="hidden" name="sangramento" value="" />}
            </ActionForm>
          </Panel>
        </div>
      </div>}
      <div className={`mt-4 grid gap-4 lg:grid-cols-2 ${aba === "crm" ? "" : ""}`} id="orcamentos">
        <Panel>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="co-title text-lg">Orçamentos</h2>
            <Link href="/orcamentos/novo" className="co-btn">Elaborar</Link>
          </div>
          {budgets.length === 0 ? <EmptyState title="Sem orçamentos" body="Abra um orçamento a partir do catálogo da clínica." /> : (
            <ul className="grid gap-2 text-sm">
              {budgets.map((budget) => {
                const items = bundle.items.filter((item) => item.budgetId === budget.id);
                return (
                  <li key={budget.id}>
                    <Link href={`/orcamentos/${budget.id}`} className="font-medium text-[#0F4A9A]">#{budget.number} {budget.title}</Link>
                    <div className="mt-1 flex flex-wrap gap-2">
                      <StatusBadge value={budget.status} />
                      {items.map((item) => (
                        <span key={item.id}>{item.name}{item.regionCode ? ` · ${item.regionCode}` : ""} · {formatCents(item.priceCents)}</span>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel>
          <h2 className="mb-3 font-semibold text-[#0B244C]">Atendimentos</h2>
          {visits.length === 0 ? <EmptyState title="Sem horários" body="Este paciente ainda não passou pela agenda." /> : (
            <ul className="grid gap-2 text-sm">
              {visits.map((visit) => (
                <li key={visit.id} className="flex items-center justify-between gap-2">
                  <span>{formatDateTime(visit.startAt)} · {professional.get(visit.professionalId)}</span>
                  <StatusBadge value={visit.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      {ctx.clinic.odontogramEnabled ? (
        <Panel className="mt-4">
          <h2 className="mb-3 font-semibold text-[#0B244C]">Odontograma</h2>
          <OdontogramPanel patientId={patient.id} initial={(chart?.chart as Record<string, unknown> | undefined) ?? null} />
        </Panel>
      ) : (
        <Panel className="mt-4">
          <h2 className="font-semibold text-[#0B244C]">Odontograma desativado</h2>
          <p className="mt-1 text-sm text-[#5C6B78]">Esta unidade não usa dentes. O gráfico só entra quando a especialidade odontológica está ligada na administração.</p>
        </Panel>
      )}
    </div>
  );
}
