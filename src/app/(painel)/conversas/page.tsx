import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getContext } from "@/lib/context";
import { PageHeader, Panel } from "@/components/fields";
import { saveInternalMessage } from "@/server/actions/flows";

export default async function ConversationsPage({ searchParams }: { searchParams: Promise<{ sala?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const sala = (await searchParams).sala === "corpo_clinico" ? "corpo_clinico" : "administrativo";
  const messages = await db.select().from(schema.internalMessages).where(eq(schema.internalMessages.clinicId, ctx.clinic.id)).orderBy(desc(schema.internalMessages.createdAt));
  const roomMessages = messages.filter((message) => message.room === sala);
  return (
    <div>
      <PageHeader icon="forum" title="Comunicação Interna" description="Chat da equipe. O WhatsApp dos pacientes continua desacoplado e não envia mensagem." />
      <div className="co-tabs">
        <a href="/conversas" className={sala === "administrativo" ? "is-on" : ""}>Administrativo</a>
        <a href="/conversas?sala=corpo_clinico" className={sala === "corpo_clinico" ? "is-on" : ""}>Corpo Clínico</a>
      </div>
      <Panel>
        <p className="mb-3 text-sm text-[#5e6278]">{roomMessages.length} mensagens neste grupo. Avisar todo o time é a mensagem neste grupo.</p>
        <form action={saveInternalMessage} className="mb-4 flex gap-2">
          <input type="hidden" name="room" value={sala} />
          <input name="body" required placeholder="Escreva para o grupo" className="h-9 flex-1 rounded-lg border px-2" />
          <button className="co-btn" type="submit">Enviar</button>
        </form>
        {roomMessages.map((message) => (
          <p key={message.id} className="mb-2 text-sm"><strong>{message.authorName}</strong> · {message.body}</p>
        ))}
      </Panel>
    </div>
  );
}
