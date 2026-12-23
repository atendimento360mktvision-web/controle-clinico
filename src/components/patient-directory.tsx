import { can } from "@/lib/permissions";
import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { ORIGIN_LABEL } from "@/lib/constants";
import { addDaysISO, clinicParts, displayChartNumber, formatCents, formatCpf, formatDay, formatIsoDate, todayISO, toIsoDate } from "@/lib/format";
import { EmptyState, PageHeader, Panel } from "@/components/fields";
import { Button } from "@/components/ui/button";
import { ScreenTools } from "@/components/screen-tools";
import { PatientSuggest } from "@/components/patient-suggest";
import { TemplateBoard } from "@/components/template-board";
import { db, schema } from "@/db";
import { asc, eq } from "drizzle-orm";

function yearsOld(iso: string) {
  const now = clinicParts(new Date());
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const before = now.month < month || (now.month === month && now.day < day);
  return Math.max(0, now.year - year - (before ? 1 : 0));
}

const GROUPS = [
  ["A", "A"], ["B", "B"], ["C", "C"], ["D", "D"], ["E", "E"], ["F", "F"], ["G", "G"],
  ["H a I", "HI"], ["J a L", "JKL"], ["M", "M"], ["N a Q", "NOPQ"], ["R", "R"],
  ["S ou T", "ST"], ["U ou V", "UV"], ["W a Z", "WXYZ"],
] as const;

export async function PatientDirectory({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const params = await searchParams;
  const aba = params.aba === "aniversariantes" || params.aba === "lgpd" || params.aba === "questionarios" ? params.aba : "pesquisar";
  const advanced = params.modo === "avancada";
  const letter = params.letra ?? "";
  const bundle = await loadBundle(ctx.clinic.id);
  const query = (params.q ?? "").trim().toLowerCase();
  const future = new Set(
    bundle.appointments
      .filter((appointment) => appointment.startAt > new Date() && !["cancelado", "faltou"].includes(appointment.status))
      .map((appointment) => appointment.patientId),
  );
  const alerted = new Set(bundle.alerts.map((alert) => alert.patientId));
  const lastProfessional = new Map<string, string>();
  const lastVisit = new Map<string, Date>();
  for (const appointment of [...bundle.appointments].sort((a, b) => b.startAt.getTime() - a.startAt.getTime())) {
    if (!lastProfessional.has(appointment.patientId)) lastProfessional.set(appointment.patientId, appointment.professionalId);
    if (!lastVisit.has(appointment.patientId)) lastVisit.set(appointment.patientId, appointment.startAt);
  }
  const balanceOf = (patientId: string) => bundle.payments.filter((payment) => payment.patientId === patientId && payment.status === "previsto").reduce((sum, payment) => sum + payment.amountCents, 0);
  const rows = bundle.patients.filter((patient) => {
    const haystack = `${patient.fullName} ${patient.cpf ?? ""} ${patient.phone ?? ""} ${patient.email ?? ""}`.toLowerCase();
    if (query && !haystack.includes(query)) return false;
    if (params.origem && patient.origin !== params.origem) return false;
    if (params.sexo && patient.sex !== params.sexo) return false;
    if (params.cidade && !(patient.city ?? "").toLowerCase().includes(params.cidade.toLowerCase())) return false;
    if (params.nascDe && (!patient.birthDate || patient.birthDate < toIsoDate(params.nascDe))) return false;
    if (params.nascAte && (!patient.birthDate || patient.birthDate > toIsoDate(params.nascAte))) return false;
    if (params.lgpd === "sim" && !patient.lgpdConsent) return false;
    if (params.lgpd === "nao" && patient.lgpdConsent) return false;
    if (params.filtro === "sem-agendamento" && future.has(patient.id)) return false;
    if (params.filtro === "alertas" && !alerted.has(patient.id)) return false;
    if (params.filtro === "sem-telefone" && patient.phone) return false;
    if (params.filtro === "sem-cpf" && patient.cpf) return false;
    if (params.profissional && lastProfessional.get(patient.id) !== params.profissional) return false;
    const group = GROUPS.find(([label]) => label === letter);
    if (group && !group[1].includes(patient.fullName.trim().charAt(0).toUpperCase())) return false;
    if (params.prontuario && !displayChartNumber(patient.chartNumber, patient.id).includes(params.prontuario.replace(/\D/g, ""))) return false;
    if (params.etiqueta && !(patient.tagNumber ?? "").toLowerCase().includes(params.etiqueta.toLowerCase())) return false;
    if (params.cpf && !(patient.cpf ?? "").includes(params.cpf.replace(/\D/g, ""))) return false;
    if (params.email && !(patient.email ?? "").toLowerCase().includes(params.email.toLowerCase())) return false;
    if (params.convenio && (patient.insurance ?? "") !== params.convenio) return false;
    const preferred = params.preferencia || params.dentista;
    if (preferred && patient.preferredProfessionalId !== preferred) return false;
    if (params.campanha && !(patient.campaign ?? "").toLowerCase().includes(params.campanha.toLowerCase())) return false;
    if (params.empresa && !(patient.partnerCompany ?? "").toLowerCase().includes(params.empresa.toLowerCase())) return false;
    if (params.nps && (patient.nps ?? "") !== params.nps) return false;
    if (params.telefone && !(patient.phone ?? "").includes(params.telefone.replace(/\D/g, ""))) return false;
    if (params.agendamentos === "nenhum" && bundle.appointments.some((item) => item.patientId === patient.id && item.type !== "compromisso")) return false;
    if (params.agendamentos === "sem-futuro" && future.has(patient.id)) return false;
    if (params.retornos === "nenhum" && bundle.returns.some((item) => item.patientId === patient.id)) return false;
    if (params.retornos === "sem-futuro" && bundle.returns.some((item) => item.patientId === patient.id && item.dueDate > new Date().toISOString().slice(0, 10) && item.status !== "resolvido")) return false;
    if (params.atendimentos === "sem" && bundle.appointments.some((item) => item.patientId === patient.id && item.status === "concluido")) return false;
    if (params.atendimentos === "sem-avaliacao" && bundle.appointments.some((item) => item.patientId === patient.id && item.type === "avaliacao")) return false;
    if (params.atendimentos === "sem-orcamento" && bundle.budgets.some((item) => item.patientId === patient.id)) return false;
    if (params.atendimentos === "aguardando" && !bundle.budgets.some((item) => item.patientId === patient.id && item.status === "aguardando_aprovacao")) return false;
    if (params.situacaoClinica === "tratamento" && !bundle.items.some((item) => item.status === "contratado" && bundle.budgets.some((budget) => budget.id === item.budgetId && budget.patientId === patient.id))) return false;
    if (params.situacaoClinica === "inicio" && !bundle.budgets.some((item) => item.patientId === patient.id && ["em_aberto", "aguardando_aprovacao"].includes(item.status))) return false;
    if (params.cadastral === "ativos" && patient.active === false) return false;
    if (params.cadastral === "inativos" && patient.active !== false) return false;
    if (params.orto === "sim" && !patient.orthoMaintenance) return false;
    const balance = balanceOf(patient.id);
    if (params.balanca === "negativa" && balance <= 0) return false;
    if (params.balanca === "zerada" && balance !== 0) return false;
    if (params.balanca === "positiva" && balance >= 0) return false;
    if (params.cadDe && clinicParts(patient.createdAt).isoDate < toIsoDate(params.cadDe)) return false;
    if (params.cadAte && clinicParts(patient.createdAt).isoDate > toIsoDate(params.cadAte)) return false;
    return true;
  });
  const today = todayISO();
  const monthNames = ["", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
  const shortMonths = ["", "jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const quando = params.quando ?? "m0";
  const shiftMonth = (delta: number) => {
    const [year, monthPart] = today.split("-").map(Number);
    const date = new Date(Date.UTC(year, monthPart - 1 + delta, 1));
    return date.getUTCMonth() + 1;
  };
  const birthdayTabs = [
    ["ontem", "Ontem"],
    ["hoje", "Hoje"],
    ["amanha", "Amanhã"],
    ["semana", "Na Semana"],
    ["m0", monthNames[Number(today.slice(5, 7))]],
    ["m1", monthNames[shiftMonth(1)]],
    ["m2", monthNames[shiftMonth(2)]],
    ["m3", monthNames[shiftMonth(3)]],
  ] as const;
  const birthdayPeople = bundle.patients.filter((patient) => patient.birthDate);
  const missingBirth = bundle.patients.length - birthdayPeople.length;
  // Todo paciente entra nos aniversariantes, novo ou antigo, ativo ou concluído.
  const firstVisit = new Map<string, Date>();
  for (const appointment of bundle.appointments) {
    if (["cancelado", "faltou"].includes(appointment.status)) continue;
    const seen = firstVisit.get(appointment.patientId);
    if (!seen || appointment.startAt < seen) firstVisit.set(appointment.patientId, appointment.startAt);
  }
  const journey = new Map<string, string>();
  for (const row of bundle.surgeryCases) {
    if (row.status === "cancelado") continue;
    journey.set(row.patientId, row.status === "concluido" ? "Operado na clínica" : row.status === "realizada" ? "Em pós-operatório" : row.status === "marcada" ? "Cirurgia marcada" : "Interesse em cirurgia");
  }
  const yearAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
  const sinceLabel = (patientId: string, createdAt: Date) => {
    const since = firstVisit.get(patientId) ?? createdAt;
    return since >= yearAgo ? "Paciente novo" : `Paciente desde ${since.getUTCFullYear()}`;
  };
  const birthdayShown = birthdayPeople.filter((patient) => {
    const key = patient.birthDate!.slice(5);
    if (quando === "ontem") return key === addDaysISO(today, -1).slice(5);
    if (quando === "hoje") return key === today.slice(5);
    if (quando === "amanha") return key === addDaysISO(today, 1).slice(5);
    if (quando === "semana") return Array.from({ length: 7 }, (_, index) => addDaysISO(today, index).slice(5)).includes(key);
    const delta = Number(quando.replace("m", "")) || 0;
    return patient.birthDate!.slice(5, 7) === String(shiftMonth(delta)).padStart(2, "0");
  });
  const birthdayLabel = birthdayTabs.find(([key]) => key === quando)?.[1] ?? "Hoje";
  const consented = bundle.patients.filter((patient) => patient.lgpdConsent);
  const pendingConsent = bundle.patients.filter((patient) => !patient.lgpdConsent);
  const withoutEmail = bundle.patients.filter((patient) => !patient.email);
  const inTreatment = new Set([
    ...future,
    ...bundle.items.filter((item) => item.status === "contratado").map((item) => bundle.budgets.find((budget) => budget.id === item.budgetId)?.patientId ?? ""),
  ]);
  const forms = ctx.role && can(ctx.role, "clinico") ? bundle.questionnaires : [];
  const templates = await db.select().from(schema.questionnaireTemplates).where(eq(schema.questionnaireTemplates.clinicId, ctx.clinic.id)).orderBy(asc(schema.questionnaireTemplates.title), asc(schema.questionnaireTemplates.id));
  const page = Math.max(1, Number(params.pagina ?? "1") || 1);
  const pageSize = 25;
  const birthdayPage = birthdayShown.slice((page - 1) * pageSize, page * pageSize);
  const birthdayPages = Math.max(1, Math.ceil(birthdayShown.length / pageSize));
  const keep = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value && key !== "aba" && key !== "letra" && key !== "quando") keep.set(key, value);
  const href = (extra: Record<string, string | null>) => {
    const next = new URLSearchParams(keep);
    for (const [key, value] of Object.entries(extra)) {
      if (!value) next.delete(key);
      else next.set(key, value);
    }
    const text = next.toString();
    return text ? `/pacientes?${text}` : "/pacientes";
  };

  return (
    <div>
      <PageHeader icon="folder_shared" title="Prontuários">
        <ScreenTools help="Ambiente 301. A coluna à esquerda escolhe a pesquisa simples, a avançada ou a letra." />
      </PageHeader>
      <Button nativeButton={false} render={<Link prefetch={false} href="/pacientes/novo" />} className="mb-3 h-9 border border-[#d9dadf] bg-white text-[#0B244C] hover:bg-white">
        Cadastrar Paciente
      </Button>
      <div className="co-tabs">
        <Link prefetch={false} href={href({ aba: null })} className={aba === "pesquisar" ? "is-on" : ""}>Pesquisar</Link>
        <Link prefetch={false} href={href({ aba: "aniversariantes" })} className={aba === "aniversariantes" ? "is-on" : ""}>Aniversariantes</Link>
        <Link prefetch={false} href={href({ aba: "lgpd" })} className={aba === "lgpd" ? "is-on" : ""}>LGPD</Link>
        <Link prefetch={false} href={href({ aba: "questionarios" })} className={aba === "questionarios" ? "is-on" : ""}>Questionários</Link>
        {ctx.role === "administrador" ? (
          <Link prefetch={false} href="/em-breve?titulo=Integrações">Integrações</Link>
        ) : (
          <span className="is-locked" title="Somente Usuário Administrador">Integrações</span>
        )}
      </div>
      {aba === "aniversariantes" ? (
        <Panel>
          <div className="co-tabs">
            {birthdayTabs.map(([key, label]) => (
              <Link prefetch={false} key={key} href={href({ aba: "aniversariantes", quando: key, pagina: null })} className={quando === key ? "is-on" : ""}>{label}</Link>
            ))}
          </div>
          <h2 className="co-title">🎂 Aniversariantes de {birthdayLabel}</h2>
          {birthdayShown.length === 0 ? <EmptyState title="Nenhum aniversariante neste período" body="Quando o nascimento cai no intervalo escolhido, a pessoa aparece aqui." /> : birthdayPage.map((patient) => (
            <article key={patient.id} className="bday-row">
              <span className="bday-date"><strong>{patient.birthDate?.slice(8, 10)}</strong><small>{shortMonths[Number(patient.birthDate?.slice(5, 7))]}</small><small>{patient.birthDate?.slice(0, 4)}</small></span>
              <div>
                <Link prefetch={false} href={`/pacientes/${patient.id}`} className="font-extrabold text-[#0F4A9A]">{patient.fullName}</Link>
                <p>{displayChartNumber(patient.chartNumber, patient.id)}{patient.nickname ? ` · ${patient.nickname}` : ""}</p>
                <p>{patient.cpf ? formatCpf(patient.cpf) : "—"} · {patient.birthDate?.slice(8, 10)}/{shortMonths[Number(patient.birthDate?.slice(5, 7))]} ({yearsOld(patient.birthDate ?? "")})</p>
                <p className="bday-tags">
                  <span className={sinceLabel(patient.id, patient.createdAt) === "Paciente novo" ? "is-new" : "is-old"}>{sinceLabel(patient.id, patient.createdAt)}</span>
                  {journey.get(patient.id) ? <span className="is-journey">{journey.get(patient.id)}</span> : null}
                </p>
              </div>
            </article>
          ))}
          {missingBirth > 0 ? (
            <p className="bday-missing"><span className="ms">info</span>{missingBirth} paciente(s) ainda sem data de nascimento no cadastro. Eles entram aqui assim que a data for preenchida.</p>
          ) : null}
          <p className="home-lead">
            {Math.min(page * pageSize, birthdayShown.length)}/{birthdayShown.length} Aniversariantes · 25 registros
            {page > 1 ? <Link prefetch={false} href={href({ aba: "aniversariantes", quando, pagina: String(page - 1) })}> Anterior</Link> : null}
            {page < birthdayPages ? <Link prefetch={false} href={href({ aba: "aniversariantes", quando, pagina: String(page + 1) })}> Próxima</Link> : null}
          </p>
        </Panel>
      ) : null}
      {aba === "lgpd" ? (
        <Panel>
          <div className="lgpd-cards">
            <article className="is-green"><span>CONSENTIDO</span><b>{consented.length}</b></article>
            <article className="is-orange"><span>PENDENTES</span><b>{pendingConsent.length}</b></article>
            <article className="is-red"><span>REVOGADO</span><b>0</b></article>
            <article className="is-blue"><span>TOTAL</span><b>{bundle.patients.length}</b></article>
            <article><span>SEM E-MAIL</span><b>{withoutEmail.length}</b></article>
          </div>
          <h2 className="co-title">Em tratamento sem consentimento</h2>
          {pendingConsent.filter((patient) => inTreatment.has(patient.id)).length === 0 ? <p className="home-lead">Ninguém em tratamento está sem resposta.</p> : pendingConsent.filter((patient) => inTreatment.has(patient.id)).map((patient) => (
            <div key={patient.id} className="record patient-card">
              <Link prefetch={false} href={`/pacientes/${patient.id}?aba=cadastrais&sec=situacao`} className="font-extrabold text-[#0F4A9A]">{patient.fullName}</Link>
              <span className="owner-pill">NÃO RESPONDIDO</span>
            </div>
          ))}
        </Panel>
      ) : null}
      {aba === "questionarios" ? (
        <Panel>
          <TemplateBoard templates={templates.map((template) => ({
            id: template.id,
            title: template.title,
            description: template.description,
            category: template.category,
            questions: template.questions,
          }))} />
          {forms.length === 0 ? null : forms.map((form) => {
            const patient = bundle.patients.find((item) => item.id === form.patientId);
            return (
              <div key={form.id} className="record patient-card">
                <div>
                  <Link prefetch={false} href={`/pacientes/${form.patientId}?aba=clinicos&sec=questionario`} className="font-extrabold text-[#0F4A9A]">{patient?.fullName ?? "Paciente"}</Link>
                  <p className="text-sm text-[#5e6278]">{form.kind} · {form.answers.queixa || "sem queixa"}</p>
                </div>
              </div>
            );
          })}
        </Panel>
      ) : null}
      {aba === "pesquisar" ? (
        <div className="screen-split">
          <nav className="letter-nav" aria-label="Letras">
            <Link prefetch={false} href={href({ modo: null })} className={!advanced ? "is-on" : ""}>Pesquisa simples</Link>
            <Link prefetch={false} href={href({ modo: "avancada" })} className={advanced ? "is-on" : ""}>Pesquisa avançada</Link>
            {GROUPS.map(([label]) => (
              <Link prefetch={false} key={label} href={href({ letra: label })} className={letter === label ? "is-on" : ""}>{label}</Link>
            ))}
          </nav>
          <div>
            <Panel className="mb-4">
              <form className="grid gap-2">
                {advanced ? <input type="hidden" name="modo" value="avancada" /> : null}
                {letter ? <input type="hidden" name="letra" value={letter} /> : null}
                <div className="grid gap-2 md:grid-cols-4">
                  <input name="prontuario" defaultValue={params.prontuario} placeholder="Nº Prontuário" className="h-9 rounded-lg border border-[#C9D0D6] px-2.5 text-sm" />
                  <input name="etiqueta" defaultValue={params.etiqueta} placeholder="Nº Etiqueta" className="h-9 rounded-lg border border-[#C9D0D6] px-2.5 text-sm" />
                  {advanced ? <input name="q" defaultValue={params.q} placeholder="Nome" className="h-9 rounded-lg border border-[#C9D0D6] px-2.5 text-sm" /> : <PatientSuggest name="q" defaultValue={params.q ?? ""} options={bundle.patients.map((patient) => ({ id: patient.id, label: patient.fullName }))} />}
                  <input name="cpf" defaultValue={params.cpf} placeholder="CPF" className="h-9 rounded-lg border border-[#C9D0D6] px-2.5 text-sm" />
                  <input name="email" defaultValue={params.email} placeholder="E-mail" className="h-9 rounded-lg border border-[#C9D0D6] px-2.5 text-sm" />
                  <select name="origem" defaultValue={params.origem ?? ""} className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm">
                    <option value="">Todas as origens</option>
                    {Object.entries(ORIGIN_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <select name="filtro" defaultValue={params.filtro ?? ""} className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm">
                    <option value="">Todos</option>
                    <option value="sem-agendamento">Sem próximo agendamento</option>
                    <option value="alertas">Com alerta de uso</option>
                    <option value="sem-telefone">Sem telefone</option>
                    <option value="sem-cpf">Sem CPF</option>
                  </select>
                  {advanced ? (
                    <>
                      <select name="convenio" defaultValue={params.convenio ?? ""} className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm"><option value="">Convênio</option><option value="particular">Particular</option><option value="plano">Plano</option></select>
                      <select name="preferencia" defaultValue={params.preferencia || params.dentista || ""} className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm"><option value="">Preferência pelo profissional</option>{bundle.professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select>
                      <input name="campanha" defaultValue={params.campanha ?? ""} placeholder="Eventos da Campanha" className="h-9 rounded-lg border border-[#C9D0D6] px-2.5 text-sm" />
                      <input name="empresa" defaultValue={params.empresa ?? ""} placeholder="Empresa Conveniada" className="h-9 rounded-lg border border-[#C9D0D6] px-2.5 text-sm" />
                      <select name="nps" defaultValue={params.nps ?? ""} className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm"><option value="">Pacientes por NPS</option><option value="promotor">Promotor</option><option value="neutro">Neutro</option><option value="detrator">Detrator</option></select>
                      <fieldset className="segmented"><legend>Agendamentos</legend>{[["", "Qualquer"], ["nenhum", "Sem Nenhum"], ["sem-futuro", "Sem Futuro"]].map(([value, label]) => <label key={label}><input type="radio" name="agendamentos" value={value} defaultChecked={(params.agendamentos ?? "") === value} />{label}</label>)}</fieldset>
                      <fieldset className="segmented"><legend>Retornos</legend>{[["", "Qualquer"], ["nenhum", "Sem Nenhum"], ["sem-futuro", "Sem Futuro"]].map(([value, label]) => <label key={label}><input type="radio" name="retornos" value={value} defaultChecked={(params.retornos ?? "") === value} />{label}</label>)}</fieldset>
                      <fieldset className="segmented"><legend>Atendimentos</legend>{[["", "Qualquer"], ["sem", "Sem Atendimento"], ["sem-avaliacao", "Sem Avaliação"], ["sem-orcamento", "Sem Orçamento"], ["aguardando", "Aguardando Aprovar"]].map(([value, label]) => <label key={label}><input type="radio" name="atendimentos" value={value} defaultChecked={(params.atendimentos ?? "") === value} />{label}</label>)}</fieldset>
                      <fieldset className="segmented"><legend>Situação Clínica</legend>{[["", "Nenhum"], ["tratamento", "Em Tratamento"], ["inicio", "Aguardando Início"]].map(([value, label]) => <label key={label}><input type="radio" name="situacaoClinica" value={value} defaultChecked={(params.situacaoClinica ?? "") === value} />{label}</label>)}</fieldset>
                      <fieldset className="segmented"><legend>Sexo</legend>{[["", "★"], ["masculino", "Masculino"], ["feminino", "Feminino"]].map(([value, label]) => <label key={label}><input type="radio" name="sexo" value={value} defaultChecked={(params.sexo ?? "") === value} />{label}</label>)}</fieldset>
                      <fieldset className="segmented"><legend>Situação Cadastral</legend>{[["", "★"], ["ativos", "Ativos"], ["inativos", "Inativos"]].map(([value, label]) => <label key={label}><input type="radio" name="cadastral" value={value} defaultChecked={(params.cadastral ?? "") === value} />{label}</label>)}</fieldset>
                      <fieldset className="segmented"><legend>Balança Financeira</legend>{[["", "★"], ["negativa", "Negativa"], ["zerada", "Zerada"], ["positiva", "Positiva"]].map(([value, label]) => <label key={label}><input type="radio" name="balanca" value={value} defaultChecked={(params.balanca ?? "") === value} />{label}</label>)}</fieldset>
                      <input name="telefone" defaultValue={params.telefone ?? ""} placeholder="Telefone" className="h-9 rounded-lg border border-[#C9D0D6] px-2.5 text-sm" />
                      <select name="situacaoClinica" defaultValue={params.situacaoClinica ?? ""} className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm"><option value="">Situação Clínica</option><option value="tratamento">Em Tratamento</option><option value="inicio">Aguardando Início</option></select>
                      <select name="cadastral" defaultValue={params.cadastral ?? ""} className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm"><option value="">Situação Cadastral</option><option value="ativos">Ativos</option><option value="inativos">Inativos</option></select>
                      <input name="cadDe" placeholder="dd/mm/aaaa" defaultValue={params.cadDe ?? ""} aria-label="Cadastramento a partir de" className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm" />
                      <input name="cadAte" placeholder="dd/mm/aaaa" defaultValue={params.cadAte ?? ""} aria-label="Cadastramento até" className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm" />
                      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="orto" value="sim" defaultChecked={params.orto === "sim"} /> Manutenção periódica</label>
                      <select name="sexo" defaultValue={params.sexo ?? ""} className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm">
                        <option value="">Sexo</option>
                        <option value="feminino">Feminino</option>
                        <option value="masculino">Masculino</option>
                        <option value="outro">Outro</option>
                      </select>
                      <input name="cidade" defaultValue={params.cidade ?? ""} placeholder="Cidade" className="h-9 rounded-lg border border-[#C9D0D6] px-2.5 text-sm" />
                      <input name="nascDe" placeholder="dd/mm/aaaa" defaultValue={params.nascDe ?? ""} aria-label="Nascimento a partir de" className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm" />
                      <input name="nascAte" placeholder="dd/mm/aaaa" defaultValue={params.nascAte ?? ""} aria-label="Nascimento até" className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm" />
                      <select name="lgpd" defaultValue={params.lgpd ?? ""} className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm">
                        <option value="">LGPD</option>
                        <option value="sim">Com consentimento</option>
                        <option value="nao">Pendente</option>
                      </select>
                      <select name="profissional" defaultValue={params.profissional ?? ""} className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm">
                        <option value="">Profissional do último horário</option>
                        {bundle.professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                      </select>
                    </>
                  ) : null}
                  <Button type="submit" className="h-9 bg-[#0F4A9A]">Pesquisar</Button>
                </div>
              </form>
            </Panel>
            <div className="home-welcome-row">
              <h2 className="mb-2 text-lg font-extrabold">{letter ? `Pacientes com letra ${letter}` : "Pacientes"} <span className="count-seal">{rows.length}</span></h2>
              <ScreenTools help="Imprimir, maximizar e recarregar a lista." />
            </div>
            {rows.length === 0 ? (
              <EmptyState title="Nenhum paciente encontrado" body="Ajuste a letra, a pesquisa ou cadastre um novo prontuário." />
            ) : (
              <div className="patient-cards">
                {rows.map((patient) => (
                  <article key={patient.id} className="patient-card is-green">
                    <i>{patient.fullName.split(" ").slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</i>
                    <div>
                      <Link prefetch={false} href={`/pacientes/${patient.id}`} className="font-extrabold text-[#0F4A9A]">{patient.fullName}</Link>
                      <p><span className="count-seal">{displayChartNumber(patient.chartNumber, patient.id)}</span>{patient.nickname ? ` ${patient.nickname}` : ""}</p>
                      <p className="text-sm">{patient.cpf ? formatCpf(patient.cpf) : "sem CPF"} · {formatIsoDate(patient.birthDate)}</p>
                      <p className="age-line">{patient.birthDate ? <>há {yearsOld(patient.birthDate)} anos{patient.birthDate.slice(5, 7) === String(clinicParts(new Date()).month).padStart(2, "0") ? <span className="ms">cake</span> : null}</> : ""}</p>
                      <p className="text-sm italic text-[#c47b12]">{lastVisit.get(patient.id) ? formatDay(lastVisit.get(patient.id)!) : "sem atendimento"}</p>
                    </div>
                    <div className="patient-actions">
                      <Link prefetch={false} href={`/pacientes/${patient.id}`}>Prontuário</Link>
                      {patient.email ? <a href={`mailto:${patient.email}`}>e-mail</a> : null}
                    </div>
                    <div className="ml-auto text-right text-sm font-bold text-[#3BAC4D]">SALDO {formatCents(balanceOf(patient.id))}</div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
