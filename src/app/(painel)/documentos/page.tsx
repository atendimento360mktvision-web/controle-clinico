import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { DEFAULT_TEMPLATES, DOCUMENT_KINDS, PLACEHOLDERS, isDocumentKind } from "@/lib/documents";
import { saveDocumentTemplate } from "@/server/actions/documents";
import { ActionForm } from "@/components/action-form";
import { Field, PageHeader, Panel, controlClass } from "@/components/fields";

export default async function DocumentTemplatesPage({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role || !can(ctx.role, "clinico")) return null;
  const params = await searchParams;
  const kind = params.tipo && isDocumentKind(params.tipo) ? params.tipo : "prescricao";
  const templates = await db
    .select()
    .from(schema.documentTemplates)
    .where(and(eq(schema.documentTemplates.clinicId, ctx.clinic.id), eq(schema.documentTemplates.kind, kind)))
    .orderBy(schema.documentTemplates.name);
  return (
    <div>
      <PageHeader icon="description" title="Modelos de documentos" description="Prescrição, atestado, pedido de exame e termo de consentimento. Emita pelo prontuário do paciente (Histórico ou CRM)." />
      <div className="co-tabs">
        {DOCUMENT_KINDS.map(([id, label]) => <Link prefetch={false} key={id} href={`/documentos?tipo=${id}`} className={kind === id ? "is-on" : ""}>{label}</Link>)}
      </div>
      <p className="mb-3 text-sm text-[#5C6B78]">Campos automáticos: {PLACEHOLDERS.map((key) => `{{${key}}}`).join(" · ")}</p>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {templates.map((template) => (
          <Panel key={template.id}>
            <ActionForm action={saveDocumentTemplate} submitLabel="Salvar modelo">
              <input type="hidden" name="id" value={template.id} />
              <input type="hidden" name="kind" value={kind} />
              <Field label="Nome"><input name="name" defaultValue={template.name} className={controlClass} /></Field>
              <Field label="Texto"><textarea name="body" defaultValue={template.body} className={`${controlClass} h-64 py-2 font-mono text-[13px]`} /></Field>
            </ActionForm>
          </Panel>
        ))}
        <Panel>
          <h2 className="mb-2 font-semibold text-[#0B244C]">Novo modelo</h2>
          <ActionForm action={saveDocumentTemplate} submitLabel="Criar modelo">
            <input type="hidden" name="kind" value={kind} />
            <Field label="Nome"><input name="name" required defaultValue={templates.length ? "" : DEFAULT_TEMPLATES[kind].name} data-testid="modelo-nome" className={controlClass} /></Field>
            <Field label="Texto"><textarea name="body" required defaultValue={DEFAULT_TEMPLATES[kind].body} data-testid="modelo-texto" className={`${controlClass} h-64 py-2 font-mono text-[13px]`} /></Field>
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
