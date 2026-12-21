import type { ReactNode } from "react";

export const controlClass =
  "h-9 w-full rounded-lg border border-[#C9D0D6] bg-white px-2.5 text-sm text-[#173942] outline-none focus:border-[#2267B8]";

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="font-medium text-[#173942]">{label}</span>
      {children}
    </label>
  );
}

export function PageHeader({
  title,
  icon,
  description,
  children,
}: {
  title: ReactNode;
  /** Ícone Material Symbols do título, o mesmo do item no menu. */
  icon?: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="co-title flex items-center gap-2">{icon ? <span className="ms" aria-hidden="true">{icon}</span> : null}{title}</h1>
        {description ? <p className="mt-1 text-sm text-[#5C6B78]">{description}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </div>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[#C9D0D6] bg-white px-4 py-10 text-center">
      <p className="font-medium text-[#173942]">{title}</p>
      <p className="mt-1 text-sm text-[#5C6B78]">{body}</p>
    </div>
  );
}

export function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`co-card co-card-pad ${className}`}>{children}</section>;
}
