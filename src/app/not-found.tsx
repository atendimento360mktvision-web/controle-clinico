import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#F2F3F5] p-6">
      <div className="text-center">
        <h1 className="text-xl font-semibold text-[#0B244C]">Página não encontrada</h1>
        <Link href="/" className="mt-3 inline-block text-[#0F4A9A]">Voltar ao início</Link>
      </div>
    </main>
  );
}
