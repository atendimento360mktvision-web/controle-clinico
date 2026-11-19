import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { formatDateTime } from "@/lib/format";
import { generateReminders } from "@/server/actions/admin";
import { saveStaffReminder } from "@/server/actions/flows";
import { ActionForm } from "@/components/action-form";
import { PageHeader, Panel } from "@/components/fields";
import { StatusBadge } from "@/components/status-badge";

export default async function RemindersPage({ searchParams }: { searchParams: Promise<{ filtro?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const filtro = (await searchParams).filtro ?? "pendentes";
  const bundle = await loadBundle(ctx.clinic.id);
  const names = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const reminders = bundle.reminders.filter((reminder) => {
    if (filtro === "coordenacao") return reminder.body.toLowerCase().includes("coordenação");
    if (filtro === "resolvidos") return reminder.status === "resolvido";
    return reminder.status !== "resolvido";
  });
  return (
    <div>
      <PageHeader title="Lembretes e mensagens" description="O WhatsApp está desacoplado. O provedor mock registra a mensagem e não envia nada." />
      <div className="co-tabs"><span className="is-on">Lembretes</span><span>Mensagens</span></div>
      <div className="screen-split">
      <aside className="side-nav">
        <Link href="/lembretes?filtro=pendentes" className={filtro === "pendentes" ? "is-on" : ""}>Pendentes</Link>
        <Link href="/lembretes?filtro=coordenacao" className={filtro === "coordenacao" ? "is-on" : ""}>Avisos da coordenação</Link>
        <Link href="/lembretes?filtro=resolvidos" className={filtro === "resolvidos" ? "is-on" : ""}>Resolvidos recentemente</Link>
      </aside>
      <div>
      <Panel className="mb-4">
        <h2 className="mb-2 font-semibold">Novo lembrete</h2>
        <ActionForm action={saveStaffReminder} submitLabel="+ Novo Lembrete">
          <input name="body" required placeholder="Lembrete interno da equipe" className="h-9 w-full rounded-lg border px-2" />
        </ActionForm>
      </Panel>
      <Panel className="mb-4">
        <ActionForm action={generateReminders} submitLabel="Gerar lembretes de amanhã">
          <p className="text-sm text-[#5C6B78]">Também marca retornos pendentes vencidos. A rotina diária faz o mesmo uma vez por dia.</p>
        </ActionForm>
      </Panel>
      {reminders.length === 0 ? (
        <div className="empty-search">
          <span className="ms">search</span>
          <p>Nenhum lembrete neste filtro</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {reminders.map((reminder) => (
            <Panel key={reminder.id}>
              <div className="mb-2 flex items-center justify-between">
                <p className="font-medium">{names.get(reminder.patientId)}</p>
                <StatusBadge value={reminder.status} />
              </div>
              <p className="text-sm text-[#173942]">{reminder.body}</p>
              <p className="mt-2 text-xs text-[#5C6B78]">{formatDateTime(reminder.createdAt)} · {reminder.providerMessageId}</p>
            </Panel>
          ))}
        </div>
      )}
      </div>
      </div>
    </div>
  );
}
