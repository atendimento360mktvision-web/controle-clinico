"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Cake,
  CalendarDays,
  Columns3,
  FileText,
  LayoutDashboard,
  Menu,
  MessageCircle,
  Package,
  RotateCcw,
  Settings,
  Stethoscope,
  Users,
  Wallet,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { ROLE_LABEL, type Role } from "@/lib/constants";
import { can } from "@/lib/permissions";
import { setActiveClinic } from "@/server/actions/admin";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const ITEMS: { href: string; label: string; icon: typeof LayoutDashboard; permission?: string; group: string }[] = [
  { href: "/", label: "Início", icon: LayoutDashboard, group: "Painel" },
  { href: "/agenda", label: "Agenda", icon: CalendarDays, permission: "agenda", group: "Atendimentos" },
  { href: "/fluxo", label: "Fluxo de hoje", icon: Columns3, permission: "fluxo", group: "Atendimentos" },
  { href: "/retornos", label: "Retornos", icon: RotateCcw, permission: "retornos", group: "Atendimentos" },
  { href: "/lembretes", label: "Lembretes", icon: MessageCircle, permission: "lembretes", group: "Atendimentos" },
  { href: "/pacientes", label: "Pacientes", icon: Users, permission: "pacientes", group: "Pacientes" },
  { href: "/pacientes/aniversariantes", label: "Aniversariantes", icon: Cake, permission: "pacientes", group: "Pacientes" },
  { href: "/orcamentos", label: "Orçamentos", icon: FileText, permission: "orcamentos", group: "Clínico" },
  { href: "/procedimentos", label: "Procedimentos", icon: Stethoscope, permission: "orcamentos", group: "Clínico" },
  { href: "/estoque", label: "Estoque", icon: Package, permission: "estoque", group: "Gestão" },
  { href: "/financeiro", label: "Financeiro", icon: Wallet, permission: "financeiro", group: "Gestão" },
  { href: "/admin", label: "Administração", icon: Settings, permission: "auditoria", group: "Gestão" },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/pacientes") {
    return pathname === "/pacientes" || /^\/pacientes\/(?!aniversariantes)/.test(pathname);
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({ pathname, role, onNavigate }: { pathname: string; role: Role; onNavigate?: () => void }) {
  const visible = ITEMS.filter((item) => !item.permission || can(role, item.permission));
  let lastGroup = "";
  return (
    <nav className="grid gap-1">
      {visible.map((item) => {
        const showGroup = item.group !== lastGroup;
        lastGroup = item.group;
        const active = isActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <div key={item.href}>
            {showGroup ? (
              <p className="mb-1 mt-3 px-3 text-[11px] font-semibold uppercase tracking-wide text-white/50 first:mt-0">
                {item.group}
              </p>
            ) : null}
            <Link
              href={item.href}
              data-testid={`nav-${item.href.replaceAll("/", "") || "inicio"}`}
              onClick={onNavigate}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${
                active ? "bg-[#2267B8] font-medium text-white" : "text-white/85 hover:bg-white/10"
              }`}
            >
              <Icon className="size-4 shrink-0" />
              {item.label}
            </Link>
          </div>
        );
      })}
    </nav>
  );
}

export function AppShell({
  userName,
  role,
  clinicId,
  clinicName,
  clinics,
  children,
}: {
  userName: string;
  role: Role;
  clinicId: string;
  clinicName: string;
  clinics: { id: string; name: string }[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-screen bg-[#F2F3F5]">
      <aside className="cc-sidebar sticky top-0 hidden h-screen w-64 shrink-0 flex-col px-3 py-4 text-white md:flex">
        <div className="px-3 pb-4">
          <p className="text-lg font-semibold leading-tight">ControleClínico</p>
          <p className="text-xs text-white/70">Gestão de clínicas</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <NavLinks pathname={pathname} role={role} />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center gap-3 border-b border-[#E1E4E8] bg-white px-3 md:px-6">
          <Sheet>
            <SheetTrigger
              render={<Button variant="outline" size="icon" className="md:hidden" aria-label="Abrir menu" />}
            >
              <Menu />
            </SheetTrigger>
            <SheetContent side="left" className="cc-sidebar w-72 border-0 p-3 text-white">
              <SheetTitle className="px-3 text-white">ControleClínico</SheetTitle>
              <NavLinks pathname={pathname} role={role} />
            </SheetContent>
          </Sheet>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#0B244C]">{clinicName}</p>
            <p className="truncate text-xs text-[#5C6B78]">
              {userName} · {ROLE_LABEL[role]}
            </p>
          </div>
          {clinics.length > 1 ? (
            <form action={setActiveClinic}>
              <select
                name="clinicId"
                defaultValue={clinicId}
                aria-label="Clínica ativa"
                className="h-9 max-w-48 rounded-lg border border-[#C9D0D6] bg-white px-2 text-sm"
                onChange={(event) => event.currentTarget.form?.requestSubmit()}
              >
                {clinics.map((clinic) => (
                  <option key={clinic.id} value={clinic.id}>
                    {clinic.name}
                  </option>
                ))}
              </select>
            </form>
          ) : null}
          <Button
            variant="outline"
            className="h-9"
            onClick={() => authClient.signOut({ fetchOptions: { onSuccess: () => { window.location.href = "/entrar"; } } })}
          >
            Sair
          </Button>
        </header>
        <main className="min-w-0 flex-1 p-3 md:p-6">{children}</main>
      </div>
    </div>
  );
}
