const STYLES: Record<string, string> = {
  agendado: "bg-slate-100 text-slate-700",
  confirmado: "bg-blue-100 text-blue-900",
  chegou: "bg-amber-100 text-amber-950",
  em_atendimento: "bg-indigo-100 text-indigo-950",
  concluido: "bg-emerald-100 text-emerald-950",
  faltou: "bg-red-100 text-red-800",
  cancelado: "bg-zinc-100 text-zinc-600",
  em_aberto: "bg-amber-100 text-amber-950",
  aguardando_aprovacao: "bg-sky-100 text-sky-950",
  contratado: "bg-blue-100 text-blue-950",
  realizado: "bg-emerald-100 text-emerald-950",
  recusado: "bg-zinc-100 text-zinc-600",
  pendente: "bg-amber-100 text-amber-950",
  contactado: "bg-sky-100 text-sky-950",
  agendado_retorno: "bg-blue-100 text-blue-900",
  vencido: "bg-red-100 text-red-800",
  dispensado: "bg-zinc-100 text-zinc-600",
  simulado: "bg-violet-100 text-violet-950",
  previsto: "bg-amber-100 text-amber-950",
  recebido: "bg-emerald-100 text-emerald-950",
  aguardando: "bg-amber-100 text-amber-950",
  encaixado: "bg-emerald-100 text-emerald-950",
  vigente: "bg-blue-100 text-blue-950",
};

const LABELS: Record<string, string> = {
  agendado: "Agendado",
  confirmado: "Confirmado",
  chegou: "Chegou",
  em_atendimento: "Em atendimento",
  concluido: "Concluído",
  faltou: "Faltou",
  cancelado: "Cancelado",
  em_aberto: "Em aberto",
  aguardando_aprovacao: "Aguardando aprovação",
  contratado: "Contratado",
  realizado: "Realizado",
  recusado: "Recusado",
  pendente: "Pendente",
  contactado: "Contactado",
  vencido: "Vencido",
  dispensado: "Dispensado",
  simulado: "Simulado",
  previsto: "A receber",
  recebido: "Recebido",
  aguardando: "Na fila",
  encaixado: "Encaixado",
  vigente: "Vigente",
  avaliacao: "Avaliação",
  procedimento: "Procedimento",
  retorno: "Retorno",
  urgencia: "Urgência",
  encaixe: "Encaixe",
};

export function statusLabel(value: string) {
  if (LABELS[value]) return LABELS[value];
  const words = value.replace(/[_-]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : value;
}

export function StatusBadge({ value }: { value: string }) {
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[value] ?? "bg-slate-100 text-slate-700"}`}>
      {statusLabel(value)}
    </span>
  );
}
