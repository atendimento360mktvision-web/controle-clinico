import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { ORIGIN_LABEL, type Origin } from "@/lib/constants";
import { formatPhone } from "@/lib/format";
import { EmptyState, PageHeader, Panel } from "@/components/fields";
import { Button } from "@/components/ui/button";

export default async function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; origem?: string; filtro?: string }>;
}) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const params = await searchParams;
  const bundle = await loadBundle(ctx.clinic.id);
  const query = (params.q ?? "").trim().toLowerCase();
  const future = new Set(
    bundle.appointments
      .filter((appointment) => appointment.startAt > new Date() && !["cancelado", "faltou"].includes(appointment.status))
      .map((appointment) => appointment.patientId),
  );
  const alerted = new Set(bundle.alerts.map((alert) => alert.patientId));
  const rows = bundle.patients.filter((patient) => {
    const haystack = `${patient.fullName} ${patient.cpf ?? ""} ${patient.phone ?? ""}`.toLowerCase();
    if (query && !haystack.includes(query)) return false;
    if (params.origem && patient.origin !== params.origem) return false;
    if (params.filtro === "sem-agendamento" && future.has(patient.id)) return false;
    if (params.filtro === "alertas" && !alerted.has(patient.id)) return false;
    return true;
  });

  return (
    <div>
      <PageHeader title="Prontuários" description="Pesquisa, cadastro e prontuário da unidade.">
        <Button render={<Link href="/pacientes/novo" />} className="h-9 bg-[#0F4A9A] hover:bg-[#0B244C]">
          Novo paciente
        </Button>
      </PageHeader>
      <Panel className="mb-4">
        <form className="grid gap-2 md:grid-cols-[1fr_180px_180px_auto]">
          <input name="q" defaultValue={params.q} placeholder="Nome, CPF ou telefone" className="h-9 rounded-lg border border-[#C9D0D6] px-2.5 text-sm" />
          <select name="origem" defaultValue={params.origem ?? ""} className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm">
            <option value="">Todas as origens</option>
            {Object.entries(ORIGIN_LABEL).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <select name="filtro" defaultValue={params.filtro ?? ""} className="h-9 rounded-lg border border-[#C9D0D6] px-2 text-sm">
            <option value="">Todos</option>
            <option value="sem-agendamento">Sem próximo agendamento</option>
            <option value="alertas">Com alerta de uso</option>
          </select>
          <Button type="submit" className="h-9 bg-[#0F4A9A]">Pesquisar</Button>
        </form>
      </Panel>
      {rows.length === 0 ? (
        <EmptyState title="Nenhum paciente encontrado" body="Ajuste a pesquisa ou cadastre um novo prontuário." />
      ) : (
        <Panel className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-[#E8EEF6] text-left text-[#0B244C]">
              <tr>
                <th className="px-3 py-2 font-medium">Paciente</th>
                <th className="px-3 py-2 font-medium">Telefone</th>
                <th className="px-3 py-2 font-medium">Nascimento</th>
                <th className="px-3 py-2 font-medium">Origem</th>
                <th className="px-3 py-2 font-medium">Alertas</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((patient) => (
                <tr key={patient.id} className="border-t border-[#EEF1F4]">
                  <td className="px-3 py-2">
                    <Link href={`/pacientes/${patient.id}`} className="font-medium text-[#0F4A9A]">{patient.fullName}</Link>
                  </td>
                  <td className="px-3 py-2">{patient.phone ? formatPhone(patient.phone) : "—"}</td>
                  <td className="px-3 py-2">{patient.birthDate?.split("-").reverse().join("/") ?? "—"}</td>
                  <td className="px-3 py-2">{patient.origin ? ORIGIN_LABEL[patient.origin as Origin] : "—"}</td>
                  <td className="px-3 py-2">{bundle.alerts.filter((alert) => alert.patientId === patient.id).length || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}
    </div>
  );
}
