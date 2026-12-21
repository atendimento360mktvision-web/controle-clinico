import Link from "next/link";
import { PageHeader, Panel } from "@/components/fields";

export default async function SoonPage({ searchParams }: { searchParams: Promise<{ titulo?: string }> }) {
  const { titulo = "Em breve" } = await searchParams;
  return (
    <div className="soon">
      <PageHeader icon="construction" title={titulo} description="Esta área entra na próxima fase. O caminho já está no menu, no mesmo visual das telas em uso." />
      <Panel>
        <p>Enquanto isso, a rotina da clínica continua na agenda, no fluxo e no prontuário. Nada desta tela envia cobrança, mensagem ou pedido de compra.</p>
        <Link prefetch={false} href="/" className="co-btn mt-4">Voltar ao início</Link>
      </Panel>
    </div>
  );
}
