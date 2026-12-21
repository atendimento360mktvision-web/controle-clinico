import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { contactReturn, saveReturn } from "@/server/actions/clinical";
import { ActionForm } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Panel, controlClass } from "@/components/fields";
import { StatusBadge } from "@/components/status-badge";

const MONTHS = ["", "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];

export default async function ReturnsPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const mes = (await searchParams).mes ?? "pendentes";
  const bundle = await loadBundle(ctx.clinic.id);
  const names = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  return (
    <div>
      <PageHeader icon="replay" title="Controle de Retornos" description="Para resolver, resolvidos e os próximos meses." />
      <div className="co-tabs">
        <Link prefetch={false} href="/retornos?mes=pendentes" className={mes !== "resolvidos" ? "is-on" : ""}>Retornos Para Resolver</Link>
        <Link prefetch={false} href="/retornos?mes=resolvidos" className={mes === "resolvidos" ? "is-on" : ""}>Resolvidos</Link>
      </div>
      <div className="screen-split">
        <nav className="month-nav letter-nav">
          <Link prefetch={false} href="/retornos?mes=pendentes" className={mes === "pendentes" ? "is-on" : ""}>Pendentes</Link>
          {Array.from(new Set(bundle.returns.map((item) => item.dueDate.slice(0, 7)))).sort().map((key) => (
            <Link prefetch={false} key={key} href={`/retornos?mes=${key}`} className={mes === key ? "is-on" : ""}>{MONTHS[Number(key.slice(5, 7))]} {key.slice(0, 4)}</Link>
          ))}
        </nav>
        {bundle.returns.length === 0 ? <EmptyState title="Sem retornos" body="Crie um retorno ao planejar a próxima visita." /> : (
          <Panel>
            <h2 className="mb-3 text-xl font-extrabold">Retornos Pendentes</h2>
            <ul>
              {bundle.returns.filter((item) => mes === "resolvidos" ? item.status === "resolvido" : mes === "pendentes" ? item.status !== "resolvido" : item.dueDate.startsWith(mes)).map((item) => {
                const [year, month, day] = item.dueDate.split("-");
                const due = new Date(`${item.dueDate}T12:00:00`);
                const late = Math.max(0, Math.round((Date.now() - due.getTime()) / 86400000));
                return (
                <li key={item.id} className="record">
                  <div className="date-badge">
                    <strong>{day}</strong>
                    <span>{["", "jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(month)]} {year}</span>
                    {late > 0 ? <em className="text-xs text-[#cc1233]">{late} dias</em> : null}
                  </div>
                  <div>
                    <Link prefetch={false} href={`/pacientes/${item.patientId}`} className="font-extrabold text-[#0F4A9A]">{names.get(item.patientId)}</Link>
                    <p>{item.reason}</p>
                  {item.notes ? <p className="text-[#5C6B78]">Informações adicionais: {item.notes}</p> : <p className="text-[#5C6B78]">Informações adicionais</p>}
                  <StatusBadge value={item.status} />
                  {item.status === "pendente" || item.status === "vencido" ? (
                    <ActionForm action={contactReturn} submitLabel="Registrar contato">
                      <input type="hidden" name="id" value={item.id} />
                      <input name="notes" className={controlClass} placeholder="Como foi o contato" />
                    </ActionForm>
                  ) : null}
                  </div>
                </li>
              );})}
            </ul>
          </Panel>
        )}
        <Panel>
          <h2 className="mb-3 font-semibold text-[#0B244C]">Novo retorno</h2>
          <ActionForm action={saveReturn} submitLabel="Agendar controle">
            <Field label="Paciente">
              <select name="patientId" className={controlClass} required>
                <option value="">Selecione</option>
                {bundle.patients.map((patient) => <option key={patient.id} value={patient.id}>{patient.fullName}</option>)}
              </select>
            </Field>
            <Field label="Profissional">
              <select name="professionalId" className={controlClass}>
                {bundle.professionals.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </Field>
            <Field label="Data"><input name="dueDate" required placeholder="dd/mm/aaaa" className={controlClass} /></Field>
            <Field label="Motivo"><input name="reason" required className={controlClass} /></Field>
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
