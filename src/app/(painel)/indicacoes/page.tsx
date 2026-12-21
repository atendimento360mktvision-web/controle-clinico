import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { can } from "@/lib/permissions";
import { clinicParts, formatIsoDate } from "@/lib/format";
import { EmptyState, PageHeader, Panel } from "@/components/fields";

export default async function ReferralsPage({ searchParams }: { searchParams: Promise<{ quem?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic || !ctx.role || !can(ctx.role, "pacientes")) return null;
  const params = await searchParams;
  const rows = await db
    .select({ id: schema.patients.id, fullName: schema.patients.fullName, detail: schema.patients.originDetail, createdAt: schema.patients.createdAt })
    .from(schema.patients)
    .where(and(eq(schema.patients.clinicId, ctx.clinic.id), eq(schema.patients.origin, "indicacao")))
    .orderBy(schema.patients.fullName);
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = row.detail?.trim() || "Sem quem indicou";
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const ranking = [...groups.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const chosen = params.quem ? groups.get(params.quem) ?? [] : rows;
  const year = new Date().getFullYear();
  return (
    <div>
      <PageHeader icon="redeem" title="Indicações" description="Pacientes que chegaram por indicação e quem indicou (campo “Detalhe da origem” do cadastro)." />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Panel><p className="text-xs uppercase text-[#5C6B78]">Pacientes indicados</p><p className="text-2xl font-semibold text-[#0B244C]" data-testid="indicacoes-total">{rows.length}</p></Panel>
        <Panel><p className="text-xs uppercase text-[#5C6B78]">Indicados em {year}</p><p className="text-2xl font-semibold text-[#0B244C]">{rows.filter((row) => clinicParts(row.createdAt).year === year).length}</p></Panel>
        <Panel><p className="text-xs uppercase text-[#5C6B78]">Quem mais indica</p><p className="text-lg font-semibold text-[#0B244C]">{ranking[0] ? `${ranking[0][0]} (${ranking[0][1].length})` : "—"}</p></Panel>
      </div>
      {rows.length === 0 ? <EmptyState title="Nenhuma indicação" body="Marque a origem “Indicação” no cadastro do paciente e escreva quem indicou." /> : (
        <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <Panel>
            <h2 className="mb-2 font-semibold text-[#0B244C]">Ranking</h2>
            <ol className="grid gap-1 text-sm">
              <li><Link prefetch={false} href="/indicacoes" className={`flex justify-between rounded-lg px-2 py-1 ${!params.quem ? "bg-[#2267B8] text-white" : ""}`}><span>Todos</span><span>{rows.length}</span></Link></li>
              {ranking.map(([name, list], index) => (
                <li key={name}><Link prefetch={false} href={`/indicacoes?quem=${encodeURIComponent(name)}`} className={`flex justify-between rounded-lg px-2 py-1 ${params.quem === name ? "bg-[#2267B8] text-white" : "hover:bg-[#f1f4f8]"}`}><span>{index + 1}. {name}</span><span>{list.length}</span></Link></li>
              ))}
            </ol>
          </Panel>
          <Panel>
            <h2 className="mb-2 font-semibold text-[#0B244C]">{params.quem ? `Indicados por ${params.quem}` : "Todos os indicados"}</h2>
            <ul className="divide-y divide-[#EEF1F4] text-sm">
              {chosen.map((row) => (
                <li key={row.id} className="flex justify-between py-2">
                  <Link prefetch={false} href={`/pacientes/${row.id}`} className="text-[#0F4A9A]">{row.fullName}</Link>
                  <span className="text-[#5C6B78]">{row.detail || "—"} · {formatIsoDate(clinicParts(row.createdAt).isoDate)}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </div>
  );
}
