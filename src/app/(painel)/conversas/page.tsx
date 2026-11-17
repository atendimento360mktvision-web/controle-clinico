import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { PageHeader } from "@/components/fields";

export default async function ConversationsPage() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const people = bundle.patients.slice(0, 8);
  return (
    <div>
      <PageHeader title="Conversas" description="WhatsApp simulado. Nenhuma mensagem sai da clínica e nenhum número é contatado." />
      <div className="chat">
        <aside>
          {people.map((patient) => (
            <button key={patient.id} type="button">{patient.fullName}<br /><span className="text-xs text-[#7c7f8d]">Conversa de demonstração</span></button>
          ))}
        </aside>
        <div className="chat-pane">
          <h2 className="co-title text-[22px]">Canal desligado</h2>
          <p className="mt-2 max-w-md text-[#5e6278]">A lista usa os pacientes desta clínica só para mostrar o lugar da conversa. O envio real continua desacoplado, no mesmo provedor mock dos lembretes.</p>
        </div>
      </div>
    </div>
  );
}
