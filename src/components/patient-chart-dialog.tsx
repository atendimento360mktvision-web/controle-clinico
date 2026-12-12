import Link from "next/link";
import { notFound } from "next/navigation";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { ORIGIN_LABEL, type Origin } from "@/lib/constants";
import { can } from "@/lib/permissions";
import { ageLabel, displayChartNumber, formatCents, formatDateTime, formatIsoDate, formatPhone, todayISO } from "@/lib/format";
import { ActionForm } from "@/components/action-form";
import { ChartEditor } from "@/components/chart-editor";
import { EmptyState, Field, Panel, controlClass } from "@/components/fields";
import { PatientFields } from "@/components/patient-fields";
import { OdontogramPanel } from "@/components/odontogram-panel";
import { StatusBadge } from "@/components/status-badge";
import { saveNote, savePatient, saveQuestionnaire } from "@/server/actions/clinical";
import { markProcedure } from "@/server/actions/flows";
import { BudgetDraft } from "@/components/budget-draft";
import { Modal } from "@/components/modal";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { DEFAULT_TEMPLATES, DOCUMENT_LABEL, fillTemplate, type DocumentKind } from "@/lib/documents";
import { DocumentIssuer } from "@/components/document-issuer";
import { FileUploader } from "@/components/file-uploader";

const TAB_ICON: Record<string, string> = {
  cadastrais: "badge",
  clinicos: "stethoscope",
  crm: "handshake",
  historico: "history",
  financeiro: "payments",
};

const SEC_ICON: Record<string, string> = {
  principais: "person",
  documentacao: "description",
  naturalidade: "public",
  socioeconomico: "groups",
  formacao: "school",
  telefones: "call",
  enderecos: "home_pin",
  relacionamentos: "diversity_3",
  convenios: "health_and_safety",
  acesso: "key",
  adicionais: "note_add",
  prontuario: "folder_shared",
  situacao: "info",
  lgpd: "policy",
  caracteristicas: "face",
  anotacoes: "edit_note",
  anamnese: "assignment",
  "anamnese-propria": "edit",
  odontograma: "hub",
  arquivos: "folder",
  confidenciais: "lock",
  albuns: "photo_library",
  negocios: "handshake",
  orcamentos: "request_quote",
  contratos: "contract",
  correspondencias: "mail",
  consentimentos: "draw",
  indicacoes: "campaign",
  seo: "language",
  captacao: "ads_click",
  sms: "sms",
  whatsapp: "chat",
  visitas: "event",
  desenvolvimento: "trending_up",
  guias: "receipt",
  procedimentos: "medical_services",
  proteses: "medical_services",
  exames: "biotech",
  prescricoes: "medication",
  atestados: "description",
  retornos: "replay",
  agenda: "calendar_month",
  titulos: "payments",
  recebimentos: "paid",
  faturar: "receipt_long",
  notas: "receipt",
  excluidos: "delete",
  recibos: "description",
  contas: "account_balance",
  serasa: "search",
  credito: "credit_score",
};

const DOC_SEC: Record<string, DocumentKind | undefined> = {
  prescricoes: "prescricao",
  atestados: "atestado",
  exames: "exame",
  consentimentos: "consentimento",
};

const TABS = [
  ["cadastrais", "Dados cadastrais"],
  ["clinicos", "Dados clínicos"],
  ["crm", "CRM"],
  ["historico", "Histórico"],
  ["financeiro", "Financeiro"],
] as const;

const MENUS: Record<string, [string, string][]> = {
  cadastrais: [
    ["principais", "Dados principais"],
    ["documentacao", "Documentação"],
    ["naturalidade", "Naturalidade"],
    ["socioeconomico", "Socioeconômico"],
    ["formacao", "Formação"],
    ["telefones", "Telefones"],
    ["enderecos", "Endereços"],
    ["relacionamentos", "Relacionamentos"],
    ["convenios", "Convênios"],
    ["acesso", "Dados de acesso"],
    ["adicionais", "Dados adicionais"],
    ["prontuario", "Dados do prontuário"],
    ["situacao", "Situação do cadastro"],
    ["lgpd", "LGPD"],
  ],
  clinicos: [
    ["caracteristicas", "Características"],
    ["anotacoes", "Anotações"],
    ["anamnese", "Anamnese Padrão"],
    ["anamnese-propria", "Anamnese Própria"],
    ["odontograma", "Odontograma"],
    ["arquivos", "Arquivos e Documentos"],
    ["confidenciais", "Documentos Confidenciais"],
    ["albuns", "Álbuns de Fotografias"],
  ],
  crm: [
    ["negocios", "Pastas de Negócios"],
    ["orcamentos", "Orçamentos"],
    ["contratos", "Contratos"],
    ["correspondencias", "Correspondências"],
    ["consentimentos", "Consentimentos"],
    ["indicacoes", "Indicações"],
    ["seo", "Integrações SEO"],
    ["captacao", "Dados Captação"],
    ["sms", "SMS"],
    ["whatsapp", "WhatsApp"],
  ],
  historico: [
    ["visitas", "Atendimentos"],
    ["desenvolvimento", "Desenvolvimento Clínico"],
    ["guias", "Guias Convênios"],
    ["procedimentos", "Procedimentos"],
    ["proteses", "Solicitações de Próteses"],
    ["exames", "Solicitações de Exames"],
    ["prescricoes", "Prescrições"],
    ["atestados", "Atestados"],
    ["retornos", "Retornos"],
    ["agenda", "Agendamentos"],
  ],
  financeiro: [
    ["titulos", "Em Aberto"],
    ["recebimentos", "Recebimentos"],
    ["faturar", "A Faturar"],
    ["notas", "Notas Fiscais"],
    ["excluidos", "Títulos Excluídos"],
    ["recibos", "Recibos Emitidos"],
    ["contas", "Contas Bancárias"],
    ["serasa", "Consultas Serasa"],
    ["credito", "Análise de Crédito"],
  ],
};

function ReadRows({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="read-grid">
      {rows.map(([label, value]) => (
        <div key={label}><dt>{label}</dt><dd>{value || "—"}</dd></div>
      ))}
    </dl>
  );
}

export async function PatientChartDialog({ id, aba: rawAba, sec: rawSec, novo }: { id: string; aba?: string; sec?: string; novo?: string }) {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role) return null;
  const finance = can(ctx.role, "financeiro");
  const clinical = can(ctx.role, "clinico");
  const aba = (rawAba === "financeiro" && !finance) || (rawAba === "clinicos" && !clinical) ? "cadastrais" : (MENUS[rawAba ?? ""] ? rawAba! : "cadastrais");
  const dental = ctx.clinic.odontogramEnabled;
  const menu = (MENUS[aba] ?? MENUS.cadastrais).filter(([key]) => dental || (key !== "odontograma" && key !== "proteses"));
  const sec = menu.some(([key]) => key === rawSec) ? rawSec! : menu[0][0];
  const bundle = await loadBundle(ctx.clinic.id);
  const patient = bundle.patients.find((item) => item.id === id);
  if (!patient) notFound();
  const budgets = bundle.budgets.filter((budget) => budget.patientId === id);
  const notes = clinical ? bundle.notes.filter((note) => note.patientId === id) : [];
  const forms = clinical ? bundle.questionnaires.filter((form) => form.patientId === id) : [];
  const visits = bundle.appointments.filter((appointment) => appointment.patientId === id);
  const lastVisit = [...visits].reverse().find((appointment) => appointment.startAt.getTime() <= Date.now()) ?? null;
  const payments = finance ? bundle.payments.filter((payment) => payment.patientId === id) : [];
  const contracts = bundle.contracts.filter((contract) => contract.patientId === id);
  const patientReturns = bundle.returns.filter((item) => item.patientId === id);
  const professional = new Map(bundle.professionals.map((person) => [person.id, person.name]));
  const chart = bundle.charts.find((item) => item.patientId === id);
  const initials = patient.fullName.split(" ").filter((part) => part.length > 2).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const sex = { feminino: "Feminino", masculino: "Masculino", outro: "Outro" }[patient.sex ?? ""] ?? "—";
  const docKind = DOC_SEC[sec];
  const wantsFiles = sec === "arquivos" || sec === "albuns";
  const [documents, clinicTemplates, files, insurances] = await Promise.all([
    clinical && docKind
      ? db.select().from(schema.patientDocuments).where(and(eq(schema.patientDocuments.patientId, id), eq(schema.patientDocuments.clinicId, ctx.clinic.id), eq(schema.patientDocuments.kind, docKind))).orderBy(desc(schema.patientDocuments.createdAt))
      : Promise.resolve([]),
    clinical && docKind
      ? db.select().from(schema.documentTemplates).where(and(eq(schema.documentTemplates.clinicId, ctx.clinic.id), eq(schema.documentTemplates.kind, docKind), eq(schema.documentTemplates.active, true))).orderBy(schema.documentTemplates.name)
      : Promise.resolve([]),
    clinical && wantsFiles
      ? db.select({ id: schema.patientFiles.id, name: schema.patientFiles.name, mime: schema.patientFiles.mime, sizeBytes: schema.patientFiles.sizeBytes, authorName: schema.patientFiles.authorName, createdAt: schema.patientFiles.createdAt })
          .from(schema.patientFiles).where(and(eq(schema.patientFiles.patientId, id), eq(schema.patientFiles.clinicId, ctx.clinic.id))).orderBy(desc(schema.patientFiles.createdAt))
      : Promise.resolve([]),
    db.select({ name: schema.clinicLists.name }).from(schema.clinicLists).where(and(eq(schema.clinicLists.clinicId, ctx.clinic.id), eq(schema.clinicLists.kind, "convenio"), eq(schema.clinicLists.active, true))).orderBy(schema.clinicLists.name),
  ]);
  const fillValues = {
    paciente: patient.socialName || patient.fullName,
    cpf: patient.cpf ? patient.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4") : "",
    nascimento: patient.birthDate ? formatIsoDate(patient.birthDate) : "",
    data: formatIsoDate(todayISO()),
    profissional: ctx.professional?.name ?? "",
    conselho: ctx.professional?.council ?? "",
    clinica: ctx.clinic.name,
    cidade: ctx.clinic.city,
  };
  const templates = docKind
    ? [...clinicTemplates.map((item) => ({ id: item.id, name: item.name, body: fillTemplate(item.body, fillValues) })),
       { id: "padrao", name: `${DEFAULT_TEMPLATES[docKind].name} (padrão)`, body: fillTemplate(DEFAULT_TEMPLATES[docKind].body, fillValues) }]
    : [];
  const form = (
    <ActionForm action={savePatient} submitLabel="Salvar cadastro">
      <PatientFields patient={patient} insurances={insurances.map((item) => item.name)} />
    </ActionForm>
  );
  const href = (nextAba: string, nextSec: string) => `/pacientes/${id}?aba=${nextAba}&sec=${nextSec}`;

  return (
    <Modal label={`Prontuário de ${patient.fullName}`} fallbackHref="/pacientes" panelClassName="chart-float">
        <div className="chart-windowbar">
          <strong>{patient.nickname || patient.fullName}</strong>
          <div>
            <Link prefetch={false} href={`/pacientes/${id}?aba=${aba}&sec=${sec}`}><span className="ms">refresh</span> Atualizar</Link>
            <Link prefetch={false} href={`/pacientes/${id}`}><span className="ms">open_in_full</span> Mover pra área principal</Link>
            <Link prefetch={false} href="/pacientes" replace><span className="ms">close</span> Fechar</Link>
          </div>
        </div>
        <div className="chart">
          <div className="chart-head chart-idcard" style={{ gridColumn: "1 / -1" }}>
            <div className="chart-id">
              <i>{initials}</i>
              <div>
                <h1 className="co-title">{patient.fullName}</h1>
                <p>{displayChartNumber(patient.chartNumber, patient.id)} {patient.nickname ? `· ${patient.nickname}` : ""}</p>
                <p>{patient.birthDate ? `${formatIsoDate(patient.birthDate)} · ${ageLabel(patient.birthDate)}` : "—"}</p>
                <p className="finance-seal">Responsável Financeiro: {patient.guardianName || patient.fullName}</p>
              </div>
            </div>
            <div className="chart-round">
              <Link prefetch={false} href="/agenda" className="round blue" aria-label="Links"><span className="ms">link</span></Link>
              <Link prefetch={false} href={`/pacientes/${id}?aba=${aba}&sec=${sec}`} className="round blue" aria-label="Imprimir"><span className="ms">print</span></Link>
              <Link prefetch={false} href={href("historico", "visitas")} replace className="round blue" aria-label="Histórico"><span className="ms">history</span></Link>
              <Link prefetch={false} href="/agenda" className="round blue" aria-label="Agenda"><span className="ms">calendar_month</span></Link>
              <Link prefetch={false} href="/conversas" className="round green" aria-label="Conversas"><span className="ms">chat</span></Link>
            </div>
            <p className="chart-last">Último Atendimento: {lastVisit ? `${formatDateTime(lastVisit.startAt)} · ${professional.get(lastVisit.professionalId) ?? ""}` : "—"} <span className="chart-last-actions"><Link prefetch={false} href={href("historico", "visitas")} replace>Acessar</Link><Link prefetch={false} href="/agenda">+</Link></span></p>
          </div>
          <div className="chart-tabs">
            {TABS.filter(([key]) => (key !== "financeiro" || finance) && (key !== "clinicos" || clinical)).map(([key, label]) => (
              <Link prefetch={false} key={key} href={href(key, MENUS[key][0][0])} replace className={aba === key ? "is-on" : ""}><span className="ms">{TAB_ICON[key]}</span>{label}</Link>
            ))}
          </div>
          <nav>
            {menu.map(([key, label]) => (
              <Link prefetch={false} key={key} href={href(aba, key)} replace className={sec === key ? "is-on" : ""}><span className="ms">{SEC_ICON[key] ?? "label"}</span>{label}</Link>
            ))}
          </nav>
          <div className="chart-body">
            {sec === "principais" ? (
              <ChartEditor title="Dados principais" form={form}>
                <ReadRows rows={[
                  ["Apelido", "—"],
                  ["Nome completo", patient.fullName],
                  ["Nome social", "—"],
                  ["Sexo", sex],
                  ["Gênero", "—"],
                  ["Raça/cor", "—"],
                  ["E-mail", patient.email ?? ""],
                ]} />
              </ChartEditor>
            ) : null}
            {sec === "especialidade" ? (
              <ChartEditor title="Especialidade" form={form}>
                <ReadRows rows={[["Especialidade de interesse", "—"], ["Como chegou", patient.origin ? ORIGIN_LABEL[patient.origin as Origin] : ""]]} />
              </ChartEditor>
            ) : null}
            {sec === "enderecos" ? (
              <ChartEditor title="Endereços" form={form}>
                <ReadRows rows={[["Cidade", patient.city ?? ""], ["Logradouro", "—"], ["Bairro", "—"]]} />
              </ChartEditor>
            ) : null}
            {sec === "telefones" ? (
              <ChartEditor title="Telefones" form={form}>
                <ReadRows rows={[
                  ["Telefone do paciente", patient.phone ? formatPhone(patient.phone) : ""],
                  ["De quem é", patient.phoneOwner === "familiar" ? "Familiar" : "Paciente"],
                  ["Telefone do responsável", patient.guardianPhone ? formatPhone(patient.guardianPhone) : ""],
                ]} />
              </ChartEditor>
            ) : null}
            {sec === "documentacao" ? (
              <ChartEditor title="Documentação" form={form}>
                <ReadRows rows={[["CPF", patient.cpf ?? ""], ["Nascimento", patient.birthDate?.split("-").reverse().join("/") ?? ""]]} />
              </ChartEditor>
            ) : null}
            {sec === "relacionamentos" ? (
              <ChartEditor title="Relacionamentos" form={form}>
                <ReadRows rows={[["Responsável", patient.guardianName ?? ""], ["Telefone", patient.guardianPhone ? formatPhone(patient.guardianPhone) : ""]]} />
              </ChartEditor>
            ) : null}
            {sec === "naturalidade" ? (
              <ChartEditor title="Naturalidade" form={form}>
                <ReadRows rows={[["Cidade", patient.city ?? ""], ["Naturalidade", "—"], ["Nacionalidade", "—"]]} />
              </ChartEditor>
            ) : null}
            {sec === "socioeconomico" ? (
              <ChartEditor title="Socioeconômico" form={form}>
                <ReadRows rows={[["Profissão", "—"], ["Estado civil", "—"]]} />
              </ChartEditor>
            ) : null}
            {sec === "formacao" ? (
              <ChartEditor title="Formação" form={form}>
                <ReadRows rows={[["Escolaridade", "—"]]} />
              </ChartEditor>
            ) : null}
            {sec === "convenios" ? (
              <ChartEditor title="Convênios" form={form}>
                <ReadRows rows={[["Convênio", patient.insurance || "Particular"]]} />
              </ChartEditor>
            ) : null}
            {sec === "acesso" ? (
              <ChartEditor title="Dados de acesso" form={form}>
                <ReadRows rows={[["E-mail", patient.email ?? ""], ["Consentimento", patient.lgpdConsent ? "Registrado" : "Pendente"]]} />
              </ChartEditor>
            ) : null}
            {sec === "adicionais" ? (
              <ChartEditor title="Dados adicionais" form={form}>
                <ReadRows rows={[["Observações", patient.notes ?? ""]]} />
              </ChartEditor>
            ) : null}
            {sec === "prontuario" ? (
              <ChartEditor title="Dados do prontuário" form={form}>
                <ReadRows rows={[["Código", patient.id], ["Origem", patient.origin ? ORIGIN_LABEL[patient.origin as Origin] : ""]]} />
              </ChartEditor>
            ) : null}
            {sec === "situacao" ? (
              <ChartEditor title="Situação do cadastro" form={form}>
                <ReadRows rows={[["Consentimento", patient.lgpdConsent ? "Registrado" : "Pendente"], ["Origem", patient.origin ? ORIGIN_LABEL[patient.origin as Origin] : ""]]} />
              </ChartEditor>
            ) : null}
            {sec === "anotacoes" || sec === "evolucao" ? (
              <ChartEditor title="Evolução" form={(
                <ActionForm action={saveNote} submitLabel="Registrar evolução">
                  <input type="hidden" name="patientId" value={patient.id} />
                  <textarea name="body" className={`${controlClass} h-24 py-2`} placeholder="Evolução clínica" />
                </ActionForm>
              )}>
                {notes.length === 0 ? <p className="text-sm text-[#5e6278]">Sem evoluções.</p> : notes.map((note) => (
                  <p key={note.id} className="mb-2 text-sm">{note.authorName} · {formatDateTime(note.createdAt)} · {note.body}</p>
                ))}
              </ChartEditor>
            ) : null}
            {sec === "anamnese" || sec === "anamnese-propria" || sec === "questionario" ? (
              <ChartEditor title="Questionário" form={(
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
              )}>
                {forms.length === 0 ? <p className="text-sm text-[#5e6278]">Nenhuma anamnese preenchida.</p> : forms.map((item) => (
                  <p key={item.id} className="text-sm">Queixa: {item.answers.queixa}</p>
                ))}
              </ChartEditor>
            ) : null}
            {sec === "odontograma" ? (
              ctx.clinic.odontogramEnabled ? (
                <Panel><h2 className="mb-3 font-semibold">Odontograma</h2><OdontogramPanel patientId={patient.id} initial={(chart?.chart as Record<string, unknown> | undefined) ?? null} /></Panel>
              ) : <Panel><h2 className="font-semibold">Odontograma desativado</h2><p className="mt-1 text-sm text-[#5C6B78]">Esta unidade não ativou o odontograma.</p></Panel>
            ) : null}
            {sec === "orcamentos" ? (
              <Panel>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Orçamentos</h2>
                  <Link prefetch={false} href={`/pacientes/${id}?aba=crm&sec=orcamentos&novo=1`} replace className="co-btn">Elaborar</Link>
                </div>
                {budgets.length === 0 ? <EmptyState title="Nenhum orçamento neste filtro" body="Elabore um orçamento a partir do catálogo." /> : budgets.map((budget) => (
                  <div key={budget.id} className="record">
                    <div>
                      <Link prefetch={false} href={`/orcamentos/${budget.id}`} className="font-extrabold text-[#0F4A9A]">#{budget.number} {budget.title}</Link>
                      <p>{bundle.items.filter((item) => item.budgetId === budget.id).map((item) => `${item.name} · ${formatCents(item.priceCents)}`).join(", ") || "Sem itens"}</p>
                    </div>
                    <StatusBadge value={budget.status} />
                  </div>
                ))}
              </Panel>
            ) : null}
            {sec === "visitas" || sec === "agenda" ? (
              <Panel>
                <h2 className="mb-3 font-semibold">Atendimentos</h2>
                <div className="dash-cards">
                  <article className="is-red"><b>{visits.filter((visit) => visit.startAt < new Date() && ["agendado", "confirmado"].includes(visit.status)).length}</b><span>Atraso médio</span></article>
                  <article className="is-red"><b>{visits.filter((visit) => visit.status === "chegou").length}</b><span>Sala de espera</span></article>
                  <article className="is-olive"><b>{visits.length ? Math.round(visits.reduce((sum, visit) => sum + (visit.endAt.getTime() - visit.startAt.getTime()) / 60000, 0) / visits.length) : 0}</b><span>Duração média</span></article>
                  <article className="is-warn"><b>{visits.filter((visit) => visit.status === "concluido").length}</b><span>APEX</span></article>
                </div>
                {visits.length === 0 ? <EmptyState title="Sem horários" body="Este paciente ainda não passou pela agenda." /> : visits.map((visit) => (
                  <p key={visit.id} className="mb-2 flex justify-between text-sm"><span>{formatDateTime(visit.startAt)} · {professional.get(visit.professionalId)}</span><StatusBadge value={visit.status} /></p>
                ))}
              </Panel>
            ) : null}
            {docKind ? (
              clinical ? (
                <div className="grid gap-3" data-testid="doc-secao">
                  <Panel>
                    <h2 className="mb-3 font-semibold">{DOCUMENT_LABEL[docKind]}s emitidos</h2>
                    {documents.length === 0 ? <p className="text-sm text-[#5e6278]">Nenhum documento emitido ainda.</p> : (
                      <ul className="grid gap-1 text-sm">
                        {documents.map((doc) => (
                          <li key={doc.id} className="flex flex-wrap justify-between gap-2 border-b border-[#eef0f3] py-1.5" data-testid="doc-emitido">
                            <span>{formatDateTime(doc.createdAt)} · {doc.title} · {doc.authorName}</span>
                            <Link prefetch={false} href={`/imprimir/documento/${doc.id}`} className="text-[#0F4A9A]">Abrir e imprimir</Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Panel>
                  <Panel>
                    <h2 className="mb-3 font-semibold">Emitir {DOCUMENT_LABEL[docKind].toLowerCase()}</h2>
                    <DocumentIssuer
                      patientId={patient.id}
                      kind={docKind}
                      label={DOCUMENT_LABEL[docKind]}
                      templates={templates}
                      professionals={bundle.professionals.filter((item) => item.active).map((item) => ({ id: item.id, name: item.name }))}
                      defaultProfessionalId={ctx.professional?.id ?? ""}
                    />
                    <p className="mt-2 text-xs text-[#5e6278]">Os modelos da clínica ficam em <Link prefetch={false} href="/documentos" className="text-[#0F4A9A]">Modelos de documentos</Link>.</p>
                  </Panel>
                </div>
              ) : <Panel><p className="text-sm">Documentos clínicos ficam restritos à equipe clínica.</p></Panel>
            ) : null}
            {wantsFiles ? (
              <div className="grid gap-3" data-testid="arquivos-secao">
                <Panel>
                  <h2 className="mb-3 font-semibold">{sec === "albuns" ? "Álbum de fotografias" : "Arquivos e documentos"}</h2>
                  {(sec === "albuns" ? files.filter((file) => file.mime.startsWith("image/")) : files).length === 0 ? <p className="text-sm text-[#5e6278]">Nenhum arquivo anexado.</p> : (
                    <div className={sec === "albuns" ? "grid grid-cols-2 gap-2 sm:grid-cols-4" : "grid gap-1"}>
                      {(sec === "albuns" ? files.filter((file) => file.mime.startsWith("image/")) : files).map((file) => sec === "albuns" ? (
                        <a key={file.id} href={`/api/arquivos/${file.id}`} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`/api/arquivos/${file.id}`} alt={file.name} className="h-32 w-full object-cover" />
                          <span className="block truncate px-2 py-1 text-xs">{file.name}</span>
                        </a>
                      ) : (
                        <p key={file.id} className="flex flex-wrap justify-between gap-2 border-b border-[#eef0f3] py-1.5 text-sm" data-testid="arquivo-item">
                          <a href={`/api/arquivos/${file.id}`} target="_blank" rel="noreferrer" className="text-[#0F4A9A]">{file.name}</a>
                          <span className="text-[#5e6278]">{Math.max(1, Math.round(file.sizeBytes / 1024))} KB · {file.authorName} · {formatDateTime(file.createdAt)}</span>
                        </p>
                      ))}
                    </div>
                  )}
                </Panel>
                <Panel>
                  <h2 className="mb-3 font-semibold">Anexar</h2>
                  <FileUploader patientId={patient.id} accept={sec === "albuns" ? "image/*" : "image/*,application/pdf"} />
                </Panel>
              </div>
            ) : null}
            {sec === "anamnese" ? (
              <Panel>
                <h2 className="mb-2 font-semibold">{menu.find(([key]) => key === sec)?.[1]}</h2>
                <p className="text-sm text-[#5e6278]">A anamnese respondida fica no questionário.</p>
                {sec === "anamnese" ? forms.map((item) => <p key={item.id} className="mt-2 text-sm">Queixa: {item.answers.queixa || "—"}</p>) : null}
              </Panel>
            ) : null}
            {sec === "negocios" ? (
              <Panel>
                <h2 className="mb-3 font-semibold">Pastas de negócios</h2>
                {budgets.length === 0 ? <EmptyState title="Nenhuma pasta" body="Cada orçamento desta ficha aparece como uma pasta de negócio." /> : budgets.map((budget) => (
                  <p key={budget.id} className="mb-2 text-sm"><Link prefetch={false} href={`/orcamentos/${budget.id}`} className="text-[#0F4A9A]">#{budget.number} {budget.title}</Link> · <StatusBadge value={budget.status} /></p>
                ))}
              </Panel>
            ) : null}
            {sec === "contratos" ? (
              <Panel>
                <h2 className="mb-3 font-semibold">Contratos</h2>
                {contracts.length === 0 ? <EmptyState title="Nenhum contrato" body="O contrato nasce quando um orçamento é aprovado." /> : contracts.map((contract) => (
                  <p key={contract.id} className="mb-2 text-sm">#{contract.number} · {formatCents(contract.totalCents)} · {contract.signed ? "assinado" : "sem assinatura"} · {contract.status}</p>
                ))}
              </Panel>
            ) : null}
            {sec === "retornos" ? (
              <Panel>
                <h2 className="mb-3 font-semibold">Retornos</h2>
                {patientReturns.length === 0 ? <EmptyState title="Nenhum retorno" body="Os retornos previstos para este paciente aparecem aqui." /> : patientReturns.map((item) => (
                  <p key={item.id} className="mb-2 text-sm">{item.dueDate.split("-").reverse().join("/")} · {item.reason} · {item.status}</p>
                ))}
              </Panel>
            ) : null}
            {sec === "recibos" ? (
              <Panel>
                <h2 className="mb-3 font-semibold">Recibos</h2>
                {payments.filter((payment) => payment.status === "recebido").length === 0 ? <p className="text-sm text-[#5e6278]">Nenhum recebimento confirmado para emitir recibo.</p> : payments.filter((payment) => payment.status === "recebido").map((payment) => (
                  <p key={payment.id} className="mb-2 text-sm">{formatCents(payment.amountCents)} · {payment.notes ?? "Recebimento"}</p>
                ))}
              </Panel>
            ) : null}
            {sec === "titulos" ? (
              finance ? (
                <Panel>
                  <h2 className="mb-3 font-semibold">Títulos</h2>
                  {payments.length === 0 ? <p className="text-sm text-[#5e6278]">Nenhum título deste paciente.</p> : payments.map((payment) => (
                    <p key={payment.id} className="mb-2 flex justify-between text-sm"><span>{formatCents(payment.amountCents)} · {payment.notes ?? "Título"}</span><StatusBadge value={payment.status} /></p>
                  ))}
                </Panel>
              ) : <p className="text-sm">Financeiro bloqueado neste perfil.</p>
            ) : null}
            {sec === "procedimentos" ? (
              <Panel>
                <h2 className="mb-3 font-semibold">Procedimentos</h2>
                {budgets.flatMap((budget) => bundle.items.filter((item) => item.budgetId === budget.id)).map((item) => (
                  <form key={item.id} action={markProcedure} className="mb-2 flex items-center gap-2 text-sm">
                    <input type="hidden" name="itemId" value={item.id} />
                    <input type="checkbox" name="done" defaultChecked={item.status === "realizado"} />
                    <span>{item.name}{item.regionCode ? ` · ${item.regionCode}` : ""} · {item.status}</span>
                    <button className="co-btn ghost" type="submit">Salvar</button>
                  </form>
                ))}
              </Panel>
            ) : null}
            {["caracteristicas", "confidenciais", "correspondencias", "indicacoes", "seo", "captacao", "sms", "whatsapp", "desenvolvimento", "guias", "proteses", "recebimentos", "faturar", "notas", "excluidos", "contas", "serasa", "credito", "lgpd"].includes(sec) ? (
              <Panel>
                <h2 className="mb-2 font-semibold">{menu.find(([key]) => key === sec)?.[1]}</h2>
                <p className="text-sm text-[#5e6278]">—</p>
                <ReadRows rows={[["Registro", "—"], ["Observação", "—"]]} />
              </Panel>
            ) : null}
          </div>
        </div>
        {novo === "1" ? (
          <BudgetDraft
            closeHref={`/pacientes/${id}?aba=crm&sec=orcamentos`}
            patientId={patient.id}
            patients={bundle.patients.map((item) => ({ id: item.id, label: item.fullName }))}
            professionals={bundle.professionals.map((item) => ({ id: item.id, label: item.name }))}
            catalog={bundle.catalog.map((item) => ({ id: item.id, label: item.name }))}
            specialties={ctx.clinic.specialties}
            defaultSpecialty={ctx.clinic.specialties[0] ?? ""}
          />
        ) : null}
    </Modal>
  );
}
