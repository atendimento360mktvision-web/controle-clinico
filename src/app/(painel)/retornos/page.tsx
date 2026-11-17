import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { contactReturn, saveReturn } from "@/server/actions/clinical";
import { ActionForm } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Panel, controlClass } from "@/components/fields";
import { StatusBadge } from "@/components/status-badge";

export default async function ReturnsPage() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const names = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  return (
    <div>
      <PageHeader title="Controle de Retornos" description="Retornos pendentes, contactados e vencidos." />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        {bundle.returns.length === 0 ? <EmptyState title="Sem retornos" body="Crie um retorno ao planejar a próxima visita." /> : (
          <Panel>
            <h2 className="mb-3 text-xl font-extrabold">Retornos Pendentes</h2>
            <ul>
              {bundle.returns.map((item) => {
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
                    <Link href={`/pacientes/${item.patientId}`} className="font-extrabold text-[#0F4A9A]">{names.get(item.patientId)}</Link>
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
            <Field label="Data"><input type="date" name="dueDate" required className={controlClass} /></Field>
            <Field label="Motivo"><input name="reason" required className={controlClass} /></Field>
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
