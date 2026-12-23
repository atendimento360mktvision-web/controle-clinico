import { FileInput } from "@/components/file-input";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { loadBundle } from "@/server/queries";
import { ROLE_LABEL, ROLES, SPECIALTIES, SPECIALTY_LABEL } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { saveCatalogRecord, saveListItem, saveMember, saveProfessional, saveRoomRecord, saveUnit, setMemberPassword, updateClinic, updateMember } from "@/server/actions/admin";
import { ActionForm } from "@/components/action-form";
import { importMonthlySheet, importVisitReport } from "@/server/actions/import";
import { MONTHS_PT } from "@/lib/monthly-sheet";
import { Field, PageHeader, Panel, controlClass } from "@/components/fields";

const LIST_KINDS = [
  ["tipo", "Tipos de atendimento"],
  ["convenio", "Convênios"],
  ["pagamento", "Formas de pagamento"],
  ["fornecedor", "Fornecedores"],
  ["origem", "Captação"],
  ["tag", "Tags"],
  ["feriado", "Feriados"],
] as const;

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ aba?: string; q?: string; kind?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role || !can(ctx.role, "auditoria")) return null;
  const params = await searchParams;
  const aba = params.aba ?? "clinica";
  const query = (params.q ?? "").trim().toLowerCase();
  const kind = LIST_KINDS.some(([id]) => id === params.kind) ? params.kind! : "convenio";
  const bundle = await loadBundle(ctx.clinic.id);
  const lists = await db.select().from(schema.clinicLists).where(eq(schema.clinicLists.clinicId, ctx.clinic.id));
  const members = await db
    .select({ id: schema.clinicMembers.id, userId: schema.user.id, name: schema.user.name, email: schema.user.email, role: schema.clinicMembers.role, active: schema.clinicMembers.active })
    .from(schema.clinicMembers)
    .innerJoin(schema.user, eq(schema.clinicMembers.userId, schema.user.id))
    .where(eq(schema.clinicMembers.clinicId, ctx.clinic.id));
  const tabs = [
    ["clinica", "Clínica"],
    ["profissionais", "Profissionais"],
    ["salas", "Consultórios"],
    ["equipe", "Usuários"],
    ["catalogo", "Procedimentos"],
    ["tabelas", "Tabelas"],
    ["importar", "Importar"],
    ["auditoria", "Auditoria"],
  ] as const;
  const matches = (value: string) => !query || value.toLowerCase().includes(query);
  return (
    <div>
      <PageHeader icon="settings" title="Administração" description="Unidades, profissionais, salas, perfis e tabelas da clínica." />
      <form className="mb-3"><input name="q" defaultValue={params.q ?? ""} placeholder="Buscar" className={controlClass} /><input type="hidden" name="aba" value={aba} /></form>
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map(([id, label]) => (
          <a key={id} href={`/admin?aba=${id}`} className={`rounded-full px-3 py-1 text-sm ${aba === id ? "bg-[#2267B8] text-white" : "bg-white text-[#0B244C]"}`}>{label}</a>
        ))}
      </div>
      {aba === "clinica" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel>
            <ActionForm action={updateClinic} submitLabel="Salvar clínica">
              <Field label="Nome"><input name="name" defaultValue={ctx.clinic.name} className={controlClass} /></Field>
              <Field label="Cidade"><input name="city" defaultValue={ctx.clinic.city} className={controlClass} /></Field>
              <Field label="Telefone"><input name="phone" defaultValue={ctx.clinic.phone} className={controlClass} /></Field>
              <div className="grid gap-1">
                {SPECIALTIES.map((specialty) => (
                  <label key={specialty} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="specialties" value={specialty} defaultChecked={ctx.clinic?.specialties.includes(specialty)} />
                    {SPECIALTY_LABEL[specialty]}
                  </label>
                ))}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="odontogramEnabled" defaultChecked={ctx.clinic.odontogramEnabled} />
                Ativar odontograma nesta unidade
              </label>
              <Field label="Cor principal">
                <div className="flex flex-wrap gap-2 mb-2">
                  {[
                    "#2267B8","#1A56A0","#0E7490","#047857","#7C3AED","#B45309","#BE185D","#374151",
                    "#60A5FA","#34D399","#A78BFA","#F472B6","#FBBF24","#FB923C","#38BDF8","#86EFAC",
                    "#C4B5FD","#FDA4AF","#FCD34D","#6EE7B7","#BAE6FD","#DDD6FE","#FDE68A","#FBCFE8",
                  ].map((color) => (
                    <label key={color} title={color} style={{ display: "inline-flex", cursor: "pointer" }}>
                      <input type="radio" name="primaryColor" value={color} defaultChecked={ctx.clinic.primaryColor === color} style={{ position: "absolute", opacity: 0, width: 0 }} />
                      <span style={{ display: "block", width: 28, height: 28, borderRadius: "50%", background: color, border: ctx.clinic.primaryColor === color ? "3px solid #0B244C" : "2px solid #ccc" }} />
                    </label>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-sm text-[#5C6B78]">
                  Cor personalizada: <input type="color" name="primaryColor" defaultValue={ctx.clinic.primaryColor} className="h-8 w-14 cursor-pointer rounded border p-0" />
                </label>
              </Field>
              <Field label="Logo da clínica">
                {ctx.clinic.logo ? (
                  <div className="mb-2 flex items-center gap-3">
                    <img src={ctx.clinic.logo} alt="Logo atual" className="h-12 max-w-[160px] rounded object-contain" />
                    <label className="flex items-center gap-1 text-sm text-red-600 cursor-pointer">
                      <input type="checkbox" name="removeLogo" /> Remover logo
                    </label>
                  </div>
                ) : null}
                <FileInput name="logo" accept="image/png,image/jpeg,image/svg+xml,image/webp" label="Escolher logo" />
                <p className="mt-1 text-xs text-[#5C6B78]">PNG, JPG, SVG ou WebP · máx. 512 KB · preferencialmente fundo transparente</p>
              </Field>
            </ActionForm>
          </Panel>
          <Panel>
            <h2 className="mb-2 font-semibold">Nova unidade</h2>
            <ActionForm action={saveUnit} submitLabel="Criar unidade">
              <Field label="Nome"><input name="name" className={controlClass} /></Field>
              <Field label="Cidade"><input name="city" className={controlClass} /></Field>
              <Field label="Telefone"><input name="phone" className={controlClass} /></Field>
            </ActionForm>
          </Panel>
        </div>
      ) : null}
      {aba === "profissionais" ? (
        <div className="grid gap-3">
          {bundle.professionals.filter((person) => matches(person.name)).map((person) => {
            const windows = bundle.hours.filter((hour) => hour.professionalId === person.id);
            return (
              <Panel key={person.id}>
                <ActionForm action={saveProfessional} submitLabel="Salvar profissional">
                  <input type="hidden" name="id" value={person.id} />
                  <Field label="Nome"><input name="name" defaultValue={person.name} className={controlClass} /></Field>
                  <Field label="Especialidade"><select name="specialty" defaultValue={person.specialty} className={controlClass}>{SPECIALTIES.map((specialty) => <option key={specialty} value={specialty}>{SPECIALTY_LABEL[specialty]}</option>)}</select></Field>
                  <Field label="Registro no conselho"><input name="council" defaultValue={person.council ?? ""} className={controlClass} /></Field>
                  <Field label="Cor na agenda"><input name="color" type="color" defaultValue={person.color} className={controlClass} /></Field>
                  <Field label="Comissão %"><input name="commission" type="number" defaultValue={person.commissionPercent} className={controlClass} /></Field>
                  <Field label="Comissão sobre">
                    <select name="commissionBasis" defaultValue={person.commissionBasis || "recebido"} className={controlClass}>
                      <option value="recebido">Recebido</option>
                      <option value="produzido">Produzido</option>
                    </select>
                  </Field>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={person.active} /> Ativo</label>
                  <Field label="Usuário vinculado">
                    <select name="userId" defaultValue={person.userId ?? ""} className={controlClass}>
                      <option value="">Sem usuário</option>
                      {members.map((member) => <option key={member.userId} value={member.userId}>{member.name}</option>)}
                    </select>
                  </Field>
                  {[0, 1, 2, 3, 4, 5, 6].map((weekday) => {
                    const day = windows.filter((hour) => hour.weekday === weekday).sort((a, b) => a.startMin - b.startMin);
                    return (
                      <label key={weekday} className="flex flex-wrap items-center gap-2 text-sm">
                        <input type="checkbox" name={`day-${weekday}`} defaultChecked={day.length > 0} />
                        {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][weekday]}
                        <input name={`start-${weekday}`} type="number" defaultValue={day[0] ? day[0].startMin / 60 : 8} className="w-16 rounded border px-1" />
                        às
                        <input name={`end-${weekday}`} type="number" defaultValue={day.at(-1) ? day.at(-1)!.endMin / 60 : 18} className="w-16 rounded border px-1" />
                        intervalo
                        <input name={`breakStart-${weekday}`} type="number" defaultValue={day.length > 1 ? day[0].endMin / 60 : 0} className="w-16 rounded border px-1" />
                        <input name={`breakEnd-${weekday}`} type="number" defaultValue={day.length > 1 ? day[1].startMin / 60 : 0} className="w-16 rounded border px-1" />
                      </label>
                    );
                  })}
                </ActionForm>
              </Panel>
            );
          })}
          <Panel>
            <h2 className="mb-2 font-semibold">Novo profissional</h2>
            <ActionForm action={saveProfessional} submitLabel="Cadastrar">
              <Field label="Nome"><input name="name" className={controlClass} /></Field>
              <Field label="Especialidade"><select name="specialty" className={controlClass}>{SPECIALTIES.map((specialty) => <option key={specialty} value={specialty}>{SPECIALTY_LABEL[specialty]}</option>)}</select></Field>
              <Field label="Conselho"><input name="council" className={controlClass} /></Field>
              <Field label="Cor"><input name="color" defaultValue="#2267B8" className={controlClass} /></Field>
              <Field label="Comissão %"><input name="commission" type="number" defaultValue={0} className={controlClass} /></Field>
              <Field label="Comissão sobre">
                <select name="commissionBasis" defaultValue="recebido" className={controlClass}>
                  <option value="recebido">Recebido</option>
                  <option value="produzido">Produzido</option>
                </select>
              </Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked /> Ativo</label>
              <input type="hidden" name="day-1" value="on" />
              <input type="hidden" name="start-1" value="8" />
              <input type="hidden" name="end-1" value="12" />
            </ActionForm>
          </Panel>
        </div>
      ) : null}
      {aba === "salas" ? (
        <div className="grid gap-3">
          {bundle.rooms.filter((room) => matches(room.name)).map((room) => (
            <Panel key={room.id}>
              <ActionForm action={saveRoomRecord} submitLabel="Salvar sala">
                <input type="hidden" name="id" value={room.id} />
                <Field label="Nome"><input name="name" defaultValue={room.name} className={controlClass} /></Field>
                <Field label="Cor"><input name="color" type="color" defaultValue={room.color} className={controlClass} /></Field>
                <Field label="Equipamentos"><input name="equipment" defaultValue={room.equipment} className={controlClass} /></Field>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={room.active} /> Ativa</label>
              </ActionForm>
            </Panel>
          ))}
          <Panel>
            <ActionForm action={saveRoomRecord} submitLabel="Nova sala">
              <Field label="Nome"><input name="name" className={controlClass} /></Field>
              <Field label="Cor"><input name="color" defaultValue="#2267B8" className={controlClass} /></Field>
              <Field label="Equipamentos"><input name="equipment" className={controlClass} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked /> Ativa</label>
            </ActionForm>
          </Panel>
        </div>
      ) : null}
      {aba === "equipe" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel>
            <h2 className="mb-2 font-semibold">Quem acessa</h2>
            <ul className="grid gap-2 text-sm">
              {members.filter((member) => matches(member.name)).map((member) => (
                <li key={member.id}>
                  <ActionForm action={updateMember} submitLabel="Salvar perfil">
                    <input type="hidden" name="id" value={member.id} />
                    <input type="hidden" name="userId" value={member.userId} />
                    <p>{member.name}</p>
                    <p className="text-[#5C6B78]">{member.email}</p>
                    <select name="role" defaultValue={member.role} className={controlClass}>{ROLES.map((role) => <option key={role} value={role}>{ROLE_LABEL[role]}</option>)}</select>
                    <select name="professionalId" defaultValue={bundle.professionals.find((person) => person.userId === member.userId)?.id ?? ""} className={controlClass}>
                      <option value="">Sem profissional</option>
                      {bundle.professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                    </select>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={member.active} /> Ativo</label>
                  </ActionForm>
                  <ActionForm action={setMemberPassword} submitLabel="Definir senha">
                    <input type="hidden" name="userId" value={member.userId} />
                    <Field label="Nova senha"><input name="password" type="password" minLength={8} autoComplete="new-password" className={controlClass} /></Field>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="force" defaultChecked /> Exigir troca no próximo acesso</label>
                  </ActionForm>
                </li>
              ))}
              <li className="text-sm text-[#5C6B78]">Administrador vê tudo. Gestor opera a clínica sem o caixa exclusivo. Recepção agenda e cadastra. Profissional atende e dá baixa. Financeiro vê valores e não a agenda clínica.</li>
            </ul>
            <ul className="mt-3 grid gap-1 text-sm text-[#5C6B78]">
              {bundle.professionals.map((person) => <li key={person.id}>{person.name} · {SPECIALTY_LABEL[person.specialty as keyof typeof SPECIALTY_LABEL] ?? person.specialty}</li>)}
            </ul>
          </Panel>
          <Panel>
            <h2 className="mb-2 font-semibold">Novo acesso</h2>
            <ActionForm action={saveMember} submitLabel="Criar acesso">
              <Field label="Nome"><input name="name" className={controlClass} /></Field>
              <Field label="E-mail"><input name="email" type="email" className={controlClass} /></Field>
              <Field label="Senha inicial"><input name="password" type="password" minLength={8} className={controlClass} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="force" defaultChecked /> Exigir troca no próximo acesso</label>
              <Field label="Perfil">
                <select name="role" className={controlClass}>
                  {ROLES.map((role) => <option key={role} value={role}>{ROLE_LABEL[role]}</option>)}
                </select>
              </Field>
              <Field label="Especialidade, se profissional">
                <select name="specialty" className={controlClass}>
                  {SPECIALTIES.map((specialty) => <option key={specialty} value={specialty}>{SPECIALTY_LABEL[specialty]}</option>)}
                </select>
              </Field>
              <Field label="Registro no conselho"><input name="council" className={controlClass} /></Field>
            </ActionForm>
          </Panel>
        </div>
      ) : null}
      {aba === "catalogo" ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Panel className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#E8EEF6] text-left"><tr><th className="px-2 py-2">Procedimento</th><th className="px-2 py-2">Preço</th><th className="px-2 py-2">Região</th></tr></thead>
              <tbody>
                {bundle.catalog.filter((item) => matches(item.name)).map((item) => (
                  <tr key={item.id} className="border-t">
                    <td className="px-2 py-2" colSpan={3}>
                      <ActionForm action={saveCatalogRecord} submitLabel="Salvar">
                        <input type="hidden" name="id" value={item.id} />
                        <input name="name" defaultValue={item.name} className={controlClass} />
                        <input name="priceReais" defaultValue={item.priceCents ? (item.priceCents / 100).toFixed(2) : ""} placeholder="A definir" className={controlClass} />
                        <input name="durationMin" type="number" defaultValue={item.durationMin} className={controlClass} />
                        <input type="hidden" name="specialty" value={item.specialty} />
                        <label className="text-sm"><input type="checkbox" name="requiresRegion" defaultChecked={item.requiresRegion} /> Exige região</label>
                        <label className="text-sm"><input type="checkbox" name="active" value="on" defaultChecked={item.active} /> Ativo</label>
                      </ActionForm>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
          <Panel>
            <ActionForm action={saveCatalogRecord} submitLabel="Incluir no catálogo">
              <Field label="Nome"><input name="name" className={controlClass} /></Field>
              <Field label="Especialidade">
                <select name="specialty" className={controlClass}>
                  {SPECIALTIES.map((specialty) => <option key={specialty} value={specialty}>{SPECIALTY_LABEL[specialty]}</option>)}
                </select>
              </Field>
              <Field label="Preço"><input name="priceReais" placeholder="Em branco: definido no orçamento" className={controlClass} /></Field>
              <Field label="Duração em minutos"><input name="durationMin" type="number" defaultValue={30} className={controlClass} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="requiresRegion" /> Exige região</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked /> Ativo</label>
            </ActionForm>
          </Panel>
        </div>
      ) : null}
      {aba === "tabelas" ? (
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-2">
            {LIST_KINDS.map(([id, label]) => <a key={id} href={`/admin?aba=tabelas&kind=${id}`} className={`rounded-full px-3 py-1 text-sm ${kind === id ? "bg-[#2267B8] text-white" : "bg-white"}`}>{label}</a>)}
          </div>
          {lists.filter((item) => item.kind === kind && matches(item.name)).map((item) => (
            <Panel key={item.id}>
              <ActionForm action={saveListItem} submitLabel="Salvar">
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="kind" value={item.kind} />
                <Field label="Nome"><input name="name" defaultValue={item.name} className={controlClass} /></Field>
                <Field label={item.kind === "feriado" ? "Data" : "Detalhe"}><input name="detail" defaultValue={item.detail} className={controlClass} /></Field>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={item.active} /> Ativo</label>
              </ActionForm>
            </Panel>
          ))}
          <Panel>
            <ActionForm action={saveListItem} submitLabel="Incluir">
              <input type="hidden" name="kind" value={kind} />
              <Field label="Nome"><input name="name" className={controlClass} /></Field>
              <Field label={kind === "feriado" ? "Data aaaa-mm-dd" : "Detalhe"}><input name="detail" className={controlClass} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked /> Ativo</label>
            </ActionForm>
          </Panel>
        </div>
      ) : null}
      {aba === "importar" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel>
            <h2 className="mb-1 text-base font-semibold text-[#173942]">Relatório de visitas (XML)</h2>
            <p className="mb-3 text-sm text-[#5C6B78]">
              Relatório exportado do sistema anterior, com as colunas Núm, Paciente, Dt. Visita, Vlr. Pagar, Vlr. Pago, Atendimento, Cidade e Marcado.
              Pacientes entram pelo número do prontuário, os atendimentos vão para a agenda e os valores pagos entram como recebidos.
            </p>
            <ActionForm action={importVisitReport} submitLabel="Importar relatório">
              <FileInput name="file" accept=".xml,text/xml,application/xml" label="Escolher XML" testId="importar-arquivo" />
              <Field label="O que significa cada sigla do relatório">
                <textarea name="labels" rows={3} defaultValue="R=Retorno; C=Consulta" className={controlClass} />
              </Field>
              <p className="-mt-2 text-xs text-[#5C6B78]">Uma por item, separadas por ponto e vírgula. Combinações também valem, por exemplo C/CI=Consulta cirúrgica.</p>
              <Field label="Profissional dos atendimentos">
                <select name="professionalId" className={controlClass} defaultValue="">
                  <option value="">Profissional não informado</option>
                  {bundle.professionals.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </Field>
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Exceto a sigla (opcional)"><input name="ruleCode" placeholder="Ex.: A/I" className={controlClass} /></Field>
                <Field label="que vai para">
                  <select name="ruleProfessionalId" className={controlClass} defaultValue="">
                    <option value="">Escolha</option>
                    {bundle.professionals.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </Field>
              </div>
            </ActionForm>
          </Panel>
          <Panel>
            <h2 className="mb-1 text-base font-semibold text-[#173942]">Fechamento mensal (planilha Receita e Despesa)</h2>
            <p className="mb-3 text-sm text-[#5C6B78]">
              Planilha .xlsx com uma aba por mês: RECEBIMENTOS, DESPESAS e o bloco PACIENTES com faturamento, hospital e anestesia.
              Receitas entram no caixa, o faturamento de cada paciente vai para o cadastro dele e hospital, anestesia e despesas entram como contas pagas.
            </p>
            <ActionForm action={importMonthlySheet} submitLabel="Importar fechamento">
              <FileInput name="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" label="Escolher planilha" testId="importar-planilha" />
              <div className="grid gap-2 sm:grid-cols-2">
                <Field label="Mês">
                  <select name="month" className={controlClass} defaultValue={String(new Date().getMonth())}>
                    {MONTHS_PT.map((label, index) => <option key={label} value={index}>{label.charAt(0) + label.slice(1).toLowerCase()}</option>)}
                  </select>
                </Field>
                <Field label="Ano"><input name="year" type="number" defaultValue={new Date().getFullYear()} className={controlClass} /></Field>
              </div>
            </ActionForm>
          </Panel>
          <Panel>
            <h2 className="mb-2 text-base font-semibold text-[#173942]">Como a importação funciona</h2>
            <ul className="grid gap-2 text-sm text-[#33414d]">
              <li>• Pode enviar o mesmo arquivo de novo: o que já foi importado não é duplicado.</li>
              <li>• Atendimentos com data passada entram como concluídos; os de hoje em diante, como agendados.</li>
              <li>• Sem horário no relatório, o atendimento fica às 12:00 com o aviso &quot;horário não informado&quot;.</li>
              <li>• As siglas viram tipos de atendimento em Tabelas, com o nome que você informar.</li>
              <li>• Valores entram com a forma de pagamento &quot;Não informada&quot;, para corrigir depois no financeiro.</li>
              <li>• No fechamento, despesas sem data entram no último dia do mês (ou hoje, se o mês ainda não acabou).</li>
            </ul>
          </Panel>
        </div>
      ) : null}
      {aba === "auditoria" ? (
        <Panel>
          <ul className="divide-y text-sm">
            {bundle.audits.map((log) => (
              <li key={log.id} className="py-2">
                <p>{log.summary}</p>
                <p className="text-xs text-[#5C6B78]">{formatDateTime(log.createdAt)} · {log.action}</p>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}
