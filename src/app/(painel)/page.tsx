import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { USAGE_ERROR_LABEL, type AlertCode } from "@/lib/constants";
import { formatCents, formatLongDay, formatTime, todayISO } from "@/lib/format";
import { EmptyState, PageHeader, Panel } from "@/components/fields";
import { StatusBadge } from "@/components/status-badge";

export default async function HomePage() {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const bundle = await loadBundle(ctx.clinic.id);
  const today = todayISO();
  const todays = bundle.appointments.filter((appointment) => {
    const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(appointment.startAt);
    return iso === today && !["cancelado"].includes(appointment.status);
  });
  const inClinic = todays.filter((appointment) => ["chegou", "em_atendimento"].includes(appointment.status)).length;
  const openBudgets = bundle.budgets.filter((budget) => ["em_aberto", "aguardando_aprovacao"].includes(budget.status)).length;
  const month = today.slice(5, 7);
  const birthdays = bundle.patients.filter((patient) => patient.birthDate?.slice(5, 7) === month);
  const name = new Map(bundle.patients.map((patient) => [patient.id, patient.fullName]));
  const professional = new Map(bundle.professionals.map((person) => [person.id, person.name]));
  const officialAlerts = bundle.alerts.filter((alert) => alert.official);
  const extraAlerts = bundle.alerts.filter((alert) => !alert.official);
  const grouped = new Map<AlertCode, number>();
  for (const alert of officialAlerts) grouped.set(alert.code, (grouped.get(alert.code) ?? 0) + 1);

  return (
    <div>
      <div className="co-card co-card-pad mb-4">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#5e6278]"><span className="ms">home</span> Bem-vindo!</p>
        <PageHeader
          title={`Bom dia, ${ctx.user.name.split(" ")[0]}`}
          description={`${ctx.clinic.name} · ${formatLongDay(new Date())}`}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Atendimentos hoje", String(todays.length)],
          ["Na clínica agora", String(inClinic)],
          ["Orçamentos em aberto", String(openBudgets)],
          ["Alertas de uso", String(officialAlerts.length)],
        ].map(([label, value]) => (
          <Panel key={label}>
            <p className="text-xs uppercase tracking-wide text-[#5C6B78]">{label}</p>
            <p className="mt-1 text-3xl font-semibold text-[#0B244C]">{value}</p>
          </Panel>
        ))}
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,0.8fr)]">
        <div className="grid gap-4">
          <Panel>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-[#0B244C]">Erros de uso</h2>
              <Link href="/agenda" className="text-sm text-[#0F4A9A]">Abrir agenda</Link>
            </div>
            {officialAlerts.length === 0 ? (
              <EmptyState title="Nenhum alerta oficial" body="Os oito erros de uso estão sob controle nesta clínica." />
            ) : (
              <div data-testid="alert-list" className="grid gap-2">
                <div className="flex flex-wrap gap-2">
                  {[...grouped.entries()].map(([code, total]) => (
                    <span key={code} className="rounded-full bg-[#E6EEF7] px-2 py-1 text-xs text-[#0B244C]">
                      {USAGE_ERROR_LABEL[code]} · {total}
                    </span>
                  ))}
                </div>
                <ul className="divide-y divide-[#EEF1F4]">
                  {officialAlerts.map((alert, index) => (
                    <li key={`${alert.code}-${alert.patientId}-${index}`} className="py-2 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link href={alert.href} className="font-medium text-[#0F4A9A]">
                          {alert.patientName ?? "Clínica"}
                        </Link>
                        <span className="rounded-full bg-[#0B244C] px-2 py-0.5 text-[11px] text-white">{alert.owner}</span>
                      </div>
                      <p className="text-[#5C6B78]">{alert.title}. {alert.message}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {extraAlerts.length > 0 ? (
              <div data-testid="alert-extra" className="mt-4 border-t border-[#EEF1F4] pt-3">
                <h3 className="mb-2 text-sm font-semibold text-[#173942]">Alerta extra do ControleClínico</h3>
                <ul className="divide-y divide-[#EEF1F4]">
                  {extraAlerts.map((alert, index) => (
                    <li key={`${alert.code}-${index}`} className="py-2 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link href={alert.href} className="font-medium text-[#0F4A9A]">{alert.patientName ?? "Clínica"}</Link>
                        <span className="rounded-full bg-[#5C6B78] px-2 py-0.5 text-[11px] text-white">{alert.owner}</span>
                      </div>
                      <p className="text-[#5C6B78]">{alert.title}. {alert.message}</p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Panel>
          <Panel>
            <h2 className="mb-3 font-semibold text-[#0B244C]">Agenda de hoje</h2>
            {todays.length === 0 ? (
              <EmptyState title="Dia sem marcações" body="Nenhum atendimento ficou neste dia." />
            ) : (
              <ul className="divide-y divide-[#EEF1F4]">
                {todays.map((appointment) => (
                  <li key={appointment.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <div>
                      <p className="font-medium text-[#173942]">
                        {formatTime(appointment.startAt)} · {name.get(appointment.patientId)}
                      </p>
                      <p className="text-[#5C6B78]">{professional.get(appointment.professionalId)}</p>
                    </div>
                    <StatusBadge value={appointment.status} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <div className="grid gap-4">
          <Panel>
            <h2 className="mb-2 font-semibold text-[#0B244C]">Aniversariantes do mês</h2>
            {birthdays.length === 0 ? (
              <p className="text-sm text-[#5C6B78]">Ninguém faz aniversário neste mês.</p>
            ) : (
              <ul className="grid gap-2 text-sm">
                {birthdays.map((patient) => (
                  <li key={patient.id}>
                    <Link href={`/pacientes/${patient.id}`} className="text-[#0F4A9A]">{patient.fullName}</Link>
                    <span className="text-[#5C6B78]"> · {patient.birthDate?.slice(8, 10)}/{patient.birthDate?.slice(5, 7)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
          <Panel>
            <h2 className="mb-2 font-semibold text-[#0B244C]">Retornos</h2>
            <ul className="grid gap-2 text-sm">
              {bundle.returns.slice(0, 5).map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2">
                  <span>{name.get(item.patientId)} · {item.dueDate.split("-").reverse().join("/")}</span>
                  <StatusBadge value={item.status} />
                </li>
              ))}
            </ul>
          </Panel>
          <Panel>
            <h2 className="mb-2 font-semibold text-[#0B244C]">A receber</h2>
            <p className="text-2xl font-semibold text-[#0B244C]">
              {formatCents(bundle.payments.filter((payment) => payment.status === "previsto").reduce((sum, payment) => sum + payment.amountCents, 0))}
            </p>
            <p className="text-xs text-[#5C6B78]">Financeiro completo, boletos e comissões ficam para a fase 2.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
