"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { ROLE_LABEL, type Role } from "@/lib/constants";
import { can } from "@/lib/permissions";
import { setActiveClinic } from "@/server/actions/admin";

type ModuleId = "pacientes" | "atendimentos" | "admin" | "estoque" | "financeiro";

const MODULES: {
  id: ModuleId;
  icon: string;
  label: string;
  permission?: string;
  items: { href: string; label: string; icon: string; testid: string }[];
}[] = [
  {
    id: "pacientes",
    icon: "groups",
    label: "Gestão de pacientes",
    permission: "pacientes",
    items: [
      { href: "/pacientes", label: "Prontuários", icon: "folder_shared", testid: "nav-pacientes" },
      { href: "/pacientes/aniversariantes", label: "Aniversariantes", icon: "cake", testid: "nav-pacientesaniversariantes" },
      { href: "/pacientes?aba=questionarios", label: "Questionários", icon: "quiz", testid: "nav-questionarios" },
    ],
  },
  {
    id: "atendimentos",
    icon: "calendar_month",
    label: "Gestão de atendimentos",
    items: [
      { href: "/", label: "Início", icon: "home", testid: "nav-inicio" },
      { href: "/fluxo", label: "Fluxo na Clínica", icon: "account_tree", testid: "nav-fluxo" },
      { href: "/agenda", label: "Agendamentos", icon: "calendar_today", testid: "nav-agenda" },
      { href: "/retornos", label: "Controle de Retornos", icon: "replay", testid: "nav-retornos" },
      { href: "/lembretes", label: "Lembretes", icon: "notifications", testid: "nav-lembretes" },
      { href: "/procedimentos?status=aguardando_aprovacao", label: "Procedimentos", icon: "dentistry", testid: "nav-procedimentos" },
    ],
  },
  {
    id: "admin",
    icon: "settings",
    label: "Administração",
    permission: "auditoria",
    items: [
      { href: "/admin", label: "Clínica e consultórios", icon: "apartment", testid: "nav-admin" },
      { href: "/admin?aba=equipe", label: "Equipe e perfis", icon: "badge", testid: "nav-equipe" },
      { href: "/admin?aba=catalogo", label: "Catálogo", icon: "list_alt", testid: "nav-catalogo" },
      { href: "/admin?aba=auditoria", label: "Auditoria", icon: "policy", testid: "nav-auditoria" },
    ],
  },
  {
    id: "estoque",
    icon: "inventory_2",
    label: "Compras e estoque",
    permission: "estoque",
    items: [{ href: "/estoque", label: "Inventário", icon: "inventory", testid: "nav-estoque" }],
  },
  {
    id: "financeiro",
    icon: "payments",
    label: "Financeiro",
    permission: "financeiro",
    items: [{ href: "/financeiro", label: "A receber", icon: "account_balance_wallet", testid: "nav-financeiro" }],
  },
];

function moduleFor(pathname: string): ModuleId {
  if (pathname.startsWith("/pacientes")) return "pacientes";
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/estoque")) return "estoque";
  if (pathname.startsWith("/financeiro")) return "financeiro";
  return "atendimentos";
}

function isActive(pathname: string, href: string) {
  const path = href.split("?")[0];
  if (path === "/") return pathname === "/";
  if (path === "/pacientes") return pathname === "/pacientes" || /^\/pacientes\/(?!aniversariantes)/.test(pathname);
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function AppShell({
  userName,
  role,
  clinicName,
  children,
  clinicId,
  clinics,
}: {
  userName: string;
  role: Role;
  clinicId: string;
  clinicName: string;
  clinics: { id: string; name: string }[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [openModule, setOpenModule] = useState<ModuleId>(moduleFor(pathname));
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const current = MODULES.find((item) => item.id === openModule) ?? MODULES[1];
  const initials = userName
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div className="co-shell">
      <aside className="co-rail">
        <Link href="/" data-testid="nav-inicio" className={pathname === "/" ? "is-on" : ""} aria-label="Início">
          <span className="ms">home</span>
        </Link>
        <Link href="/agenda" data-testid="nav-agenda" className={pathname.startsWith("/agenda") ? "is-on" : ""} aria-label="Agenda">
          <span className="ms">calendar_month</span>
        </Link>
        <Link href="/fluxo" data-testid="nav-fluxo" className={pathname.startsWith("/fluxo") ? "is-on" : ""} aria-label="Fluxo">
          <span className="ms">account_tree</span>
        </Link>
        <Link href="/pacientes" data-testid="nav-pacientes" className={pathname.startsWith("/pacientes") ? "is-on" : ""} aria-label="Pacientes">
          <span className="ms">groups</span>
        </Link>
        <button type="button" className="mt-auto mb-3" aria-label="Abrir menu" onClick={() => setMenuOpen((value) => !value)}>
          <span className="ms">menu</span>
        </button>
      </aside>
      <aside className={`co-menu ${menuOpen ? "is-open" : ""}`}>
        <div className="co-logo">
          <span className="co-mark" aria-hidden="true">
            <i /><i /><i /><i />
          </span>
          <div>
            <span>controle</span>
            <strong>CLÍNICO</strong>
          </div>
        </div>
        <div className="co-modules" aria-label="Módulos">
          {MODULES.map((item) => {
            const allowed = !item.permission || can(role, item.permission);
            return (
              <button
                key={item.id}
                type="button"
                title={allowed ? item.label : `${item.label} bloqueado neste perfil`}
                className={`${openModule === item.id && allowed ? "is-on" : ""} ${allowed ? "" : "is-locked"}`}
                onClick={() => {
                  if (!allowed) return;
                  setOpenModule(item.id);
                  setMenuOpen(false);
                }}
              >
                <span className="ms" style={{ fontVariationSettings: openModule === item.id ? '"FILL" 1, "wght" 500, "opsz" 24' : undefined }}>
                  {item.icon}
                </span>
              </button>
            );
          })}
        </div>
        <p className="co-menu-label">{current.label}</p>
        <nav className="co-nav">
          {current.items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              data-testid={["nav-inicio", "nav-agenda", "nav-fluxo", "nav-pacientes"].includes(item.testid) ? undefined : item.testid}
              className={isActive(pathname, item.href) ? "is-on" : ""}
              onClick={() => setMenuOpen(false)}
            >
              <span className="ms">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="co-menu-foot">
          <span>{clinicName}</span>
          <span className="ms">campaign</span>
        </div>
      </aside>
      <div className="co-workspace">
        <header className="co-top">
          {clinics.length > 1 ? (
            <form action={setActiveClinic}>
              <select name="clinicId" defaultValue={clinicId} aria-label="Clínica ativa" className="h-9 rounded-lg border border-[#d9dadf] bg-white px-2 text-sm">
                {clinics.map((clinic) => (
                  <option key={clinic.id} value={clinic.id}>{clinic.name}</option>
                ))}
              </select>
            </form>
          ) : null}
          <form
            className="co-search"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              router.push(`/pacientes?q=${encodeURIComponent(String(data.get("q") ?? ""))}`);
            }}
          >
            <span className="ms">search</span>
            <input name="q" placeholder="Pesquisar Paciente" aria-label="Pesquisar Paciente" />
          </form>
          <div className="co-top-icons">
            <Link href="/" aria-label="Home"><span className="ms">home</span></Link>
            <Link href="/lembretes" aria-label="Lembretes"><span className="ms">notifications</span></Link>
            <div className="relative">
              <button type="button" className="co-avatar-btn" aria-label="Menu do usuário" onClick={() => setAvatarOpen((value) => !value)}>
                {initials}
              </button>
              {avatarOpen ? (
                <div className="co-avatar-menu">
                  <div className="co-avatar-head">
                    <span className="co-avatar-btn">{initials}</span>
                    <div>
                      <strong>{userName}</strong>
                      <p className="text-xs opacity-80">{ROLE_LABEL[role]} · {clinicName}</p>
                    </div>
                  </div>
                  <Link href="/admin?aba=equipe" onClick={() => setAvatarOpen(false)}><span className="ms">badge</span> Meu cadastro</Link>
                  <Link href="/agenda" onClick={() => setAvatarOpen(false)}><span className="ms">calendar_month</span> Agenda pessoal</Link>
                  <Link href="/lembretes" onClick={() => setAvatarOpen(false)}><span className="ms">notifications</span> Lembretes e mensagens</Link>
                  <Link href="/admin?aba=auditoria" onClick={() => setAvatarOpen(false)}><span className="ms">history</span> Log de atualizações</Link>
                  <button
                    type="button"
                    onClick={() => authClient.signOut({ fetchOptions: { onSuccess: () => { window.location.href = "/entrar"; } } })}
                  >
                    <span className="ms">logout</span> Sair
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>
        <div className="co-stage">{children}</div>
      </div>
    </div>
  );
}
