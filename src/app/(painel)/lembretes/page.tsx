import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { formatDateTime } from "@/lib/format";
import { generateReminders } from "@/server/actions/admin";
import { ActionForm } from "@/components/action-form";
import { EmptyState, PageHeader, Panel } from "@/components/fields";
import { StatusBadge } from "@/components/status-badge";

export default async function RemindersPage() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const names = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  return (
    <div>
      <PageHeader title="Lembretes e mensagens" description="O WhatsApp está desacoplado. O provedor mock registra a mensagem e não envia nada." />
      <div className="co-tabs"><span className="is-on">Lembretes</span><span>Mensagens</span></div>
      <div className="screen-split">
      <aside className="side-nav">
        <span className="is-on">Pendentes</span>
        <span>Avisos da coordenação</span>
        <span>Resolvidos recentemente</span>
      </aside>
      <div>
      <Panel className="mb-4">
        <ActionForm action={generateReminders} submitLabel="Gerar lembretes de amanhã">
          <p className="text-sm text-[#5C6B78]">Também marca retornos pendentes vencidos. A rotina diária faz o mesmo uma vez por dia.</p>
        </ActionForm>
      </Panel>
      {bundle.reminders.length === 0 ? (
        <EmptyState title="Nenhum lembrete neste filtro" body="Gere os lembretes de amanhã ou aguarde a rotina diária." />
      ) : (
        <div className="grid gap-3">
          {bundle.reminders.map((reminder) => (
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
