import Link from "next/link";
import { notFound } from "next/navigation";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { ORIGIN_LABEL, type Origin } from "@/lib/constants";
import { can } from "@/lib/permissions";
import { ageLabel, displayChartNumber, formatCents, formatDateTime, formatIsoDate, formatPhone } from "@/lib/format";
import { ActionForm } from "@/components/action-form";
import { ChartEditor } from "@/components/chart-editor";
import { EmptyState, Field, Panel, controlClass } from "@/components/fields";
import { PatientFields } from "@/components/patient-fields";
import { OdontogramPanel } from "@/components/odontogram-panel";
import { StatusBadge } from "@/components/status-badge";
import { saveNote, savePatient, saveQuestionnaire } from "@/server/actions/clinical";
import { markProcedure } from "@/server/actions/flows";
import { BudgetDraft } from "@/components/budget-draft";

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
  odontograma: "dentistry",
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
  procedimentos: "dentistry",
  proteses: "dentistry",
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
    ["odontograma", "Situação Bucal"],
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
  const aba = rawAba === "financeiro" && !finance ? "cadastrais" : (MENUS[rawAba ?? ""] ? rawAba! : "cadastrais");
  const menu = MENUS[aba] ?? MENUS.cadastrais;
  const sec = menu.some(([key]) => key === rawSec) ? rawSec! : menu[0][0];
  const bundle = await loadBundle(ctx.clinic.id);
  const patient = bundle.patients.find((item) => item.id === id);
  if (!patient) notFound();
  const alerts = bundle.alerts.filter((alert) => alert.patientId === id);
  const budgets = bundle.budgets.filter((budget) => budget.patientId === id);
  const notes = bundle.notes.filter((note) => note.patientId === id);
  const forms = bundle.questionnaires.filter((form) => form.patientId === id);
  const visits = bundle.appointments.filter((appointment) => appointment.patientId === id);
  const lastVisit = [...visits].reverse().find((appointment) => appointment.startAt.getTime() <= Date.now()) ?? null;
  const payments = finance ? bundle.payments.filter((payment) => payment.patientId === id) : [];
  const contracts = bundle.contracts.filter((contract) => contract.patientId === id);
  const patientReturns = bundle.returns.filter((item) => item.patientId === id);
  const professional = new Map(bundle.professionals.map((person) => [person.id, person.name]));
  const chart = bundle.charts.find((item) => item.patientId === id);
  const initials = patient.fullName.split(" ").filter((part) => part.length > 2).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const sex = { feminino: "Feminino", masculino: "Masculino", outro: "Outro" }[patient.sex ?? ""] ?? "—";
  const form = (
    <ActionForm action={savePatient} submitLabel="Salvar cadastro">
      <PatientFields patient={patient} />
    </ActionForm>
  );
  const href = (nextAba: string, nextSec: string) => `/pacientes/${id}?aba=${nextAba}&sec=${nextSec}`;

  return (
    <>
      <div className="chart-dim" />
      <div className="chart-float" role="dialog" aria-modal="true" aria-label={`Prontuário de ${patient.fullName}`}>
        <div className="chart-windowbar">
          <strong>{patient.nickname || patient.fullName}</strong>
          <div>
            <Link href={`/pacientes/${id}?aba=${aba}&sec=${sec}`}><span className="ms">refresh</span> Atualizar</Link>
            <Link href={`/pacientes/${id}`}><span className="ms">open_in_full</span> Mover pra área principal</Link>
            <Link href="/pacientes"><span className="ms">close</span> Fechar</Link>
          </div>
        </div>
        <div className="chart">
          <div className="chart-head chart-idcard" style={{ gridColumn: "1 / -1" }}>
            <div className="chart-id">
              <i>{initials}</i>
              <div>
                <h1 className="co-title">
                  {patient.fullName}
                  {alerts.length > 0 ? (
                    <span className="chart-alert-count" title={alerts.map((alert) => alert.title).join(", ")}>
                      <span className="ms">warning</span>
                      {alerts.length}
                    </span>
                  ) : null}
                </h1>
                <p>{displayChartNumber(patient.chartNumber, patient.id)} {patient.nickname ? `· ${patient.nickname}` : ""}</p>
                <p>{patient.birthDate ? `${formatIsoDate(patient.birthDate)} · ${ageLabel(patient.birthDate)}` : "—"}</p>
                <p className="finance-seal">Responsável Financeiro: {patient.guardianName || patient.fullName}</p>
              </div>
            </div>
            <div className="chart-round">
              <Link href="/agenda" className="round blue" aria-label="Links"><span className="ms">link</span></Link>
              <Link href={`/pacientes/${id}?aba=${aba}&sec=${sec}`} className="round blue" aria-label="Imprimir"><span className="ms">print</span></Link>
              <Link href={href("historico", "visitas")} className="round blue" aria-label="Histórico"><span className="ms">history</span></Link>
              <Link href="/agenda" className="round blue" aria-label="Agenda"><span className="ms">calendar_month</span></Link>
              <Link href="/conversas" className="round green" aria-label="Conversas"><span className="ms">chat</span></Link>
            </div>
            <p className="chart-last">Último Atendimento: {lastVisit ? `${formatDateTime(lastVisit.startAt)} · ${professional.get(lastVisit.professionalId) ?? ""}` : "—"} <span className="chart-last-actions"><Link href={href("historico", "visitas")}>Acessar</Link><Link href="/agenda">+</Link></span></p>
          </div>
          <div className="chart-tabs">
            {TABS.filter(([key]) => key !== "financeiro" || finance).map(([key, label]) => (
              <Link key={key} href={href(key, MENUS[key][0][0])} className={aba === key ? "is-on" : ""}><span className="ms">{TAB_ICON[key]}</span>{label}</Link>
            ))}
          </div>
          <nav>
            {menu.map(([key, label]) => (
              <Link key={key} href={href(aba, key)} className={sec === key ? "is-on" : ""}><span className="ms">{SEC_ICON[key] ?? "label"}</span>{label}</Link>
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
                <ReadRows rows={[["Convênio", patient.origin === "plano" ? "Plano informado na origem" : "Particular"]]} />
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
                <ReadRows rows={[["Consentimento", patient.lgpdConsent ? "Registrado" : "Pendente"], ["Origem", patient.origin ? ORIGIN_LABEL[patient.origin as Origin] : ""], ["Alertas", String(alerts.length)]]} />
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
              ) : <Panel><h2 className="font-semibold">Odontograma desativado</h2><p className="mt-1 text-sm text-[#5C6B78]">Esta unidade não usa dentes.</p></Panel>
            ) : null}
            {sec === "orcamentos" ? (
              <Panel>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-semibold">Orçamentos</h2>
                  <Link href={`/pacientes/${id}?aba=crm&sec=orcamentos&novo=1`} className="co-btn">Elaborar</Link>
                </div>
                {budgets.length === 0 ? <EmptyState title="Nenhum orçamento neste filtro" body="Elabore um orçamento a partir do catálogo." /> : budgets.map((budget) => (
                  <div key={budget.id} className="record">
                    <div>
                      <Link href={`/orcamentos/${budget.id}`} className="font-extrabold text-[#0F4A9A]">#{budget.number} {budget.title}</Link>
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
            {sec === "anamnese" || sec === "exames" || sec === "arquivos" ? (
              <Panel>
                <h2 className="mb-2 font-semibold">{menu.find(([key]) => key === sec)?.[1]}</h2>
                <p className="text-sm text-[#5e6278]">Estrutura básica desta seção. A anamnese respondida fica no questionário; exames e arquivos ainda não têm repositório próprio.</p>
                {sec === "anamnese" ? forms.map((item) => <p key={item.id} className="mt-2 text-sm">Queixa: {item.answers.queixa || "—"}</p>) : null}
              </Panel>
            ) : null}
            {sec === "negocios" ? (
              <Panel>
                <h2 className="mb-3 font-semibold">Pastas de negócios</h2>
                {budgets.length === 0 ? <EmptyState title="Nenhuma pasta" body="Cada orçamento desta ficha aparece como uma pasta de negócio." /> : budgets.map((budget) => (
                  <p key={budget.id} className="mb-2 text-sm"><Link href={`/orcamentos/${budget.id}`} className="text-[#0F4A9A]">#{budget.number} {budget.title}</Link> · <StatusBadge value={budget.status} /></p>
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
            {["caracteristicas", "confidenciais", "albuns", "correspondencias", "consentimentos", "indicacoes", "seo", "captacao", "sms", "whatsapp", "desenvolvimento", "guias", "proteses", "exames", "prescricoes", "atestados", "recebimentos", "faturar", "notas", "excluidos", "contas", "serasa", "credito", "lgpd"].includes(sec) ? (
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
            patientId={patient.id}
            patients={bundle.patients.map((item) => ({ id: item.id, label: item.fullName }))}
            professionals={bundle.professionals.map((item) => ({ id: item.id, label: item.name }))}
            catalog={bundle.catalog.map((item) => ({ id: item.id, label: item.name }))}
            specialties={ctx.clinic.specialties}
            defaultSpecialty={ctx.clinic.specialties[0] ?? ""}
          />
        ) : null}
      </div>
    </>
  );
}
