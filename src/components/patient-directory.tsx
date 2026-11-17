import Link from "next/link";
import { getContext } from "@/lib/context";
import { loadBundle } from "@/server/queries";
import { ORIGIN_LABEL, type Origin } from "@/lib/constants";
import { formatCents } from "@/lib/format";
import { EmptyState, PageHeader, Panel } from "@/components/fields";
import { Button } from "@/components/ui/button";

export async function PatientDirectory({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; origem?: string; filtro?: string; letra?: string }>;
}) {
  const ctx = await getContext();
  if (!ctx?.clinic) return null;
  const params = await searchParams;
  const letter = params.letra ?? "";
  const groups = [
    ["A a B", "AB"], ["C a D", "CD"], ["E a F", "EF"], ["G", "G"], ["H a I", "HI"],
    ["J a L", "JKL"], ["M", "M"], ["N a Q", "NOPQ"], ["R", "R"], ["S ou T", "ST"], ["U ou V", "UV"], ["W a Z", "WXYZ"],
  ] as const;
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
    const group = groups.find(([label]) => label === letter);
    if (group && !group[1].includes(patient.fullName.trim().charAt(0).toUpperCase())) return false;
    return true;
  });
  const balanceOf = (patientId: string) => bundle.payments.filter((payment) => payment.patientId === patientId && payment.status === "previsto").reduce((sum, payment) => sum + payment.amountCents, 0);
  const pointsOf = (patientId: string) => bundle.appointments.filter((appointment) => appointment.patientId === patientId && appointment.status === "concluido").length * 10;
  const ageOf = (birth: string | null) => {
    if (!birth) return null;
    const [year, month, day] = birth.split("-").map(Number);
    const now = new Date();
    let age = now.getFullYear() - year;
    if (now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day)) age -= 1;
    return age;
  };

  return (
    <div>
      <PageHeader title="Prontuários" description="Pesquisa, cadastro e prontuário da unidade.">
        <Button render={<Link href="/pacientes/novo" />} className="h-9 bg-[#0F4A9A] hover:bg-[#0B244C]">
          Novo paciente
        </Button>
      </PageHeader>
      <div className="co-tabs">
        <span className="is-on">Pesquisar</span>
        <Link href="/pacientes/aniversariantes">Aniversariantes</Link>
      </div>
      <div className="screen-split">
        <nav className="letter-nav" aria-label="Letras">
          <Link href="/pacientes" className={letter ? "" : "is-on"}>Todos</Link>
          {groups.map(([label]) => (
            <Link key={label} href={`/pacientes?letra=${encodeURIComponent(label)}`} className={letter === label ? "is-on" : ""}>{label}</Link>
          ))}
        </nav>
        <div>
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
          <h2 className="mb-2 text-lg font-extrabold">{letter ? `Pacientes com letra ${letter}` : "Pacientes"} <span className="text-sm text-[#7c7f8d]">{rows.length}</span></h2>
          {rows.length === 0 ? (
            <EmptyState title="Nenhum paciente encontrado" body="Ajuste a letra, a pesquisa ou cadastre um novo prontuário." />
          ) : (
            <Panel>
              {rows.map((patient) => (
                <div key={patient.id} className="record">
                  <div>
                    <Link href={`/pacientes/${patient.id}`} className="font-extrabold text-[#0F4A9A]">{patient.fullName}</Link>
                    <p className="text-sm text-[#5e6278]">{ageOf(patient.birthDate) !== null ? `${ageOf(patient.birthDate)} anos` : "idade não informada"} · {patient.origin ? ORIGIN_LABEL[patient.origin as Origin] : "sem origem"}</p>
                  </div>
                  <div className="ml-auto text-right text-sm">
                    <p>Saldo {formatCents(balanceOf(patient.id))}</p>
                    <p className="text-[#7c7f8d]">Pontos {pointsOf(patient.id)}</p>
                  </div>
                </div>
              ))}
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
