"use client";

import Link from "next/link";

export function ChartActions({ patientId }: { patientId: string }) {
  return (
    <div className="chart-actions">
      <Link prefetch={false} href={`/pacientes/${patientId}?aba=crm`} className="round green" aria-label="Orçamentos"><span className="ms">request_quote</span></Link>
      <button type="button" className="round blue" aria-label="Imprimir" onClick={() => window.print()}><span className="ms">print</span></button>
      <Link prefetch={false} href="/conversas" className="round teal" aria-label="Conversa simulada"><span className="ms">chat</span></Link>
      <Link prefetch={false} href={`/pacientes/${patientId}?aba=historico`} className="round navy" aria-label="Histórico"><span className="ms">history</span></Link>
    </div>
  );
}
