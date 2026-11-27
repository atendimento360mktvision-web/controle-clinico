import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { DOCUMENT_LABEL } from "@/lib/documents";
import { clinicParts, formatPhone } from "@/lib/format";
import { PrintButton } from "@/components/print-button";

export default async function PrintDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext();
  if (!ctx) redirect("/entrar");
  if (!ctx.clinic || !ctx.role || !can(ctx.role, "clinico")) {
    return <main className="p-8 text-sm">Documento disponível só para a equipe clínica.</main>;
  }
  const { id } = await params;
  const [doc] = await db
    .select()
    .from(schema.patientDocuments)
    .where(and(eq(schema.patientDocuments.id, id), eq(schema.patientDocuments.clinicId, ctx.clinic.id)))
    .limit(1);
  if (!doc) notFound();
  const [professional] = doc.professionalId
    ? await db.select().from(schema.professionals).where(eq(schema.professionals.id, doc.professionalId)).limit(1)
    : [];
  const issued = clinicParts(doc.createdAt);
  const back = doc.kind === "consentimento" ? "crm&sec=consentimentos" : `historico&sec=${doc.kind === "prescricao" ? "prescricoes" : doc.kind === "atestado" ? "atestados" : "exames"}`;
  return (
    <main className="print-doc">
      <div className="print-tools no-print">
        <Link prefetch={false} href={`/pacientes/${doc.patientId}?aba=${back}`} className="text-sm text-[#0F4A9A]">← Voltar ao prontuário</Link>
        <PrintButton />
      </div>
      <article className="print-sheet" data-testid="doc-folha">
        <header>
          <strong>{ctx.clinic.name}</strong>
          <span>{ctx.clinic.city}{ctx.clinic.phone ? ` · ${formatPhone(ctx.clinic.phone)}` : ""}</span>
        </header>
        <h1>{DOCUMENT_LABEL[doc.kind] ?? doc.title}</h1>
        <div className="print-body">{doc.body}</div>
        <footer>
          <div className="print-sign">
            <span />
            <b>{professional?.name ?? doc.authorName}</b>
            {professional?.council ? <small>{professional.council}</small> : null}
          </div>
          <p>Emitido em {issued.isoDate.split("-").reverse().join("/")} · documento {doc.id.slice(0, 8)}</p>
        </footer>
      </article>
    </main>
  );
}
