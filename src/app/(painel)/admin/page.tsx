import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { loadBundle } from "@/server/queries";
import { ROLE_LABEL, ROLES, SPECIALTIES, SPECIALTY_LABEL } from "@/lib/constants";
import { formatCents, formatDateTime } from "@/lib/format";
import { saveCatalog, saveMember, saveRoom, updateClinic } from "@/server/actions/admin";
import { ActionForm } from "@/components/action-form";
import { Field, PageHeader, Panel, controlClass } from "@/components/fields";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role || !can(ctx.role, "auditoria")) return null;
  const { aba = "clinica" } = await searchParams;
  const bundle = await loadBundle(ctx.clinic.id);
  const members = await db
    .select({ name: schema.user.name, email: schema.user.email, role: schema.clinicMembers.role })
    .from(schema.clinicMembers)
    .innerJoin(schema.user, eq(schema.clinicMembers.userId, schema.user.id))
    .where(and(eq(schema.clinicMembers.clinicId, ctx.clinic.id), eq(schema.clinicMembers.active, true)));
  const tabs = [
    ["clinica", "Clínica"],
    ["equipe", "Equipe"],
    ["catalogo", "Catálogo"],
    ["auditoria", "Auditoria"],
  ] as const;
  return (
    <div>
      <PageHeader title="Administração" description="Unidade, perfis, catálogo e trilha de auditoria. Ponto, metas e convênios ficam na fase 2." />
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
            </ActionForm>
          </Panel>
          <Panel>
            <h2 className="mb-2 font-semibold">Consultórios</h2>
            <ul className="mb-3 text-sm">{bundle.rooms.map((room) => <li key={room.id}>{room.name}</li>)}</ul>
            <ActionForm action={saveRoom} submitLabel="Adicionar consultório">
              <Field label="Nome"><input name="name" className={controlClass} /></Field>
            </ActionForm>
          </Panel>
        </div>
      ) : null}
      {aba === "equipe" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel>
            <h2 className="mb-2 font-semibold">Quem acessa</h2>
            <ul className="grid gap-2 text-sm">
              {members.map((member) => (
                <li key={member.email}>
                  {member.name} · {ROLE_LABEL[member.role as keyof typeof ROLE_LABEL] ?? member.role}
                  <span className="block text-[#5C6B78]">{member.email}</span>
                </li>
              ))}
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
              <Field label="Senha inicial"><input name="password" type="password" className={controlClass} /></Field>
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
                {bundle.catalog.map((item) => (
                  <tr key={item.id} className="border-t"><td className="px-2 py-2">{item.name}</td><td className="px-2 py-2">{formatCents(item.priceCents)}</td><td className="px-2 py-2">{item.requiresRegion ? "Exige" : "Não"}</td></tr>
                ))}
              </tbody>
            </table>
          </Panel>
          <Panel>
            <ActionForm action={saveCatalog} submitLabel="Incluir no catálogo">
              <Field label="Nome"><input name="name" className={controlClass} /></Field>
              <Field label="Especialidade">
                <select name="specialty" className={controlClass}>
                  {SPECIALTIES.map((specialty) => <option key={specialty} value={specialty}>{SPECIALTY_LABEL[specialty]}</option>)}
                </select>
              </Field>
              <Field label="Preço"><input name="priceReais" className={controlClass} /></Field>
              <Field label="Duração em minutos"><input name="durationMin" type="number" defaultValue={30} className={controlClass} /></Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="requiresRegion" /> Exige dente ou região</label>
            </ActionForm>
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
