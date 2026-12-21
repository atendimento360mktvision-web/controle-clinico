import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { seesRevenue } from "@/lib/permissions";
import { PageHeader } from "@/components/fields";
import { NegociosBoard } from "@/components/negocios-board";
import { ScreenTools } from "@/components/screen-tools";

const TABS = [
  ["kanban", "Kanban"],
  ["lista", "Negócios"],
  ["pendencias", "Pendências"],
  ["realizados", "Realizados"],
  ["agendados", "Agendados"],
  ["funil", "Funil de Vendas"],
] as const;

export default async function NegociosPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const aba = (await searchParams).aba ?? "kanban";
  const deals = await db.select().from(schema.deals).where(eq(schema.deals.clinicId, ctx.clinic.id)).orderBy(desc(schema.deals.updatedAt));
  return (
    <div>
      <PageHeader icon="handshake" title="Gestão de Negócios" description="Do primeiro contato ao fechamento. Arraste o cartão para mudar a fase.">
        <ScreenTools help="Abordagem, sondagem, apresentação, negociação e fechado. O rodapé soma os ativos." />
      </PageHeader>
      <div className="co-tabs">
        {TABS.map(([id, label]) => (
          <Link prefetch={false} key={id} href={id === "kanban" ? "/negocios" : `/negocios?aba=${id}`} className={aba === id ? "is-on" : ""}>{label}</Link>
        ))}
      </div>
      <NegociosBoard aba={aba} showMoney={seesRevenue(ctx.role)} deals={deals.map((deal) => ({ id: deal.id, contactName: deal.contactName, phone: deal.phone, stage: deal.stage, valueCents: seesRevenue(ctx.role) ? deal.valueCents : 0, ownerName: deal.ownerName }))} />
    </div>
  );
}
