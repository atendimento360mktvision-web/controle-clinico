import Link from "next/link";

export function AccessDenied({ area }: { area: string }) {
  return (
    <section className="access-denied" data-testid="acesso-negado">
      <span className="ms">lock</span>
      <h1 className="co-title">Acesso negado</h1>
      <p>{area} está bloqueado para este perfil. A recepção segue na agenda, no fluxo e no prontuário.</p>
      <Link prefetch={false} href="/" className="co-btn">Voltar ao início</Link>
    </section>
  );
}
