"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
  items: { href: string; label: string; icon: string; testid: string; permission?: string }[];
}[] = [
  {
    id: "pacientes",
    icon: "groups",
    label: "Gestão de pacientes",
    permission: "pacientes",
    items: [
      { href: "/em-breve?titulo=Painel de Gestão", label: "Painel de Gestão", icon: "space_dashboard", testid: "nav-painel" },
      { href: "/pacientes", label: "Prontuários", icon: "folder_shared", testid: "nav-pacientes" },
      { href: "/em-breve?titulo=Mala Direta", label: "Mala Direta", icon: "forward_to_inbox", testid: "nav-mala" },
      { href: "/em-breve?titulo=Gestão de Negócios", label: "Gestão de Negócios", icon: "handshake", testid: "nav-negocios" },
      { href: "/em-breve?titulo=Gestão de Contratos", label: "Gestão de Contratos", icon: "contract", testid: "nav-contratos" },
    ],
  },
  {
    id: "atendimentos",
    icon: "calendar_month",
    label: "Gestão de atendimentos",
    items: [
      { href: "/", label: "Dashboard", icon: "home", testid: "nav-inicio" },
      { href: "/fluxo", label: "Fluxo na Clínica", icon: "account_tree", testid: "nav-fluxo" },
      { href: "/agenda", label: "Agendamentos", icon: "calendar_today", testid: "nav-agenda" },
      { href: "/conversas", label: "Conversas", icon: "chat", testid: "nav-conversas" },
      { href: "/retornos", label: "Controle de Retornos", icon: "replay", testid: "nav-retornos" },
      { href: "/em-breve?titulo=Controle de Convênios", label: "Controle de Convênios", icon: "health_and_safety", testid: "nav-convenios" },
      { href: "/financeiro", label: "Movimentações", icon: "swap_horiz", testid: "nav-movimentacoes", permission: "financeiro" },
      { href: "/procedimentos?status=aguardando_aprovacao", label: "Procedimentos", icon: "dentistry", testid: "nav-procedimentos" },
      { href: "/em-breve?titulo=Consultas Remuneradas", label: "Consultas Remuneradas", icon: "paid", testid: "nav-remuneracoes" },
      { href: "/em-breve?titulo=Gestão da Excelência", label: "Gestão da Excelência", icon: "star", testid: "nav-excelencia" },
    ],
  },
  {
    id: "admin",
    icon: "settings",
    label: "Administração",
    items: [
      { href: "/admin", label: "Gestão do Tempo", icon: "schedule", testid: "nav-admin" },
      { href: "/em-breve?titulo=Gestão Bancária", label: "Gestão Bancária", icon: "account_balance", testid: "nav-banco" },
      { href: "/em-breve?titulo=Gestão do Crescimento", label: "Gestão do Crescimento", icon: "trending_up", testid: "nav-crescimento" },
      { href: "/em-breve?titulo=Contratos e Consentimentos", label: "Contratos e Consentimentos", icon: "draw", testid: "nav-consentimentos" },
      { href: "/admin?aba=catalogo", label: "Sub-cadastros", icon: "list_alt", testid: "nav-catalogo" },
      { href: "/admin?aba=auditoria", label: "Auditoria", icon: "policy", testid: "nav-auditoria" },
    ],
  },
  {
    id: "estoque",
    icon: "inventory_2",
    label: "Compras e estoque",
    permission: "estoque",
    items: [
      { href: "/em-breve?titulo=Fornecedores", label: "Fornecedores", icon: "local_shipping", testid: "nav-fornecedores" },
      { href: "/em-breve?titulo=Produtos e Patrimônios", label: "Produtos e Patrimônios", icon: "category", testid: "nav-produtos" },
      { href: "/estoque", label: "Inventário", icon: "inventory", testid: "nav-estoque" },
      { href: "/em-breve?titulo=Compras", label: "Compras", icon: "shopping_cart", testid: "nav-compras" },
      { href: "/em-breve?titulo=Requisições", label: "Requisições", icon: "assignment", testid: "nav-requisicoes" },
      { href: "/em-breve?titulo=Gestão Laboratorial", label: "Gestão Laboratorial", icon: "biotech", testid: "nav-lab" },
    ],
  },
  {
    id: "financeiro",
    icon: "payments",
    label: "Financeiro",
    permission: "financeiro",
    items: [
      { href: "/financeiro", label: "Controle de Cobrança", icon: "account_balance_wallet", testid: "nav-financeiro" },
      { href: "/em-breve?titulo=Contas a Pagar", label: "Contas a Pagar", icon: "request_quote", testid: "nav-pagar" },
    ],
  },
];

function moduleFor(pathname: string): ModuleId {
  if (pathname.startsWith("/pacientes")) return "pacientes";
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/estoque")) return "estoque";
  if (pathname.startsWith("/financeiro")) return "financeiro";
  return "atendimentos";
}

function isActive(pathname: string, href: string, search: string) {
  const [path, query] = href.split("?");
  if (query) {
    if (pathname !== path) return false;
    const want = new URLSearchParams(query);
    const have = new URLSearchParams(search);
    for (const [key, value] of want) if (have.get(key) !== value) return false;
    return true;
  }
  if (path === "/") return pathname === "/";
  if (path === "/pacientes") return pathname === "/pacientes" || /^\/pacientes\/(?!aniversariantes)/.test(pathname);
  if (path === "/financeiro") return pathname === "/financeiro";
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function AppShell({
  userName,
  role,
  clinicName,
  children,
  clinicId,
  clinics,
  recent,
  initialPath,
}: {
  userName: string;
  role: Role;
  clinicId: string;
  clinicName: string;
  clinics: { id: string; name: string }[];
  recent: { href: string; label: string }[];
  initialPath: string;
  children: React.ReactNode;
}) {
  const reported = usePathname();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const pathname = hydrated && reported ? reported : initialPath;
  const router = useRouter();
  const [search, setSearch] = useState("");
  useEffect(() => {
    setSearch(window.location.search.replace(/^\?/, ""));
  }, [pathname]);
  const [openModule, setOpenModule] = useState<ModuleId>(moduleFor(pathname));
  useEffect(() => { setOpenModule(moduleFor(pathname)); }, [pathname]);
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
        <Link prefetch={false} href="/" data-testid="nav-inicio" className={pathname === "/" ? "is-on" : ""} aria-label="Início">
          <span className="ms">home</span>
        </Link>
        <Link prefetch={false} href="/agenda" data-testid="nav-agenda" className={pathname.startsWith("/agenda") ? "is-on" : ""} aria-label="Agenda">
          <span className="ms">calendar_month</span>
        </Link>
        <Link prefetch={false} href="/fluxo" data-testid="nav-fluxo" className={pathname.startsWith("/fluxo") ? "is-on" : ""} aria-label="Fluxo">
          <span className="ms">account_tree</span>
        </Link>
        <Link prefetch={false} href="/pacientes" data-testid="nav-pacientes" className={pathname.startsWith("/pacientes") ? "is-on" : ""} aria-label="Pacientes">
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
          {current.items.map((item) => {
            const allowed = !item.permission || can(role, item.permission);
            if (!allowed) {
              return (
                <span key={item.href} className="is-locked" title="Bloqueado neste perfil">
                  <span className="ms">{item.icon}</span>
                  {item.label}
                </span>
              );
            }
            return (
              <Link prefetch={false}
                key={item.href}
                href={item.href}
                data-testid={["nav-inicio", "nav-agenda", "nav-fluxo", "nav-pacientes"].includes(item.testid) ? undefined : item.testid}
                className={isActive(pathname, item.href, search) ? "is-on" : ""}
                onClick={() => setMenuOpen(false)}
              >
                <span className="ms">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <p className="co-menu-label">Últimos ambientes</p>
        <nav className="co-nav co-recent">
          {recent.length === 0 ? <span className="is-muted">Nenhum prontuário aberto</span> : recent.map((item) => (
            <Link prefetch={false} key={item.href} href={item.href}><span className="ms">folder_open</span>{item.label}</Link>
          ))}
        </nav>
        <div className="co-menu-foot">
          <div>
            <strong>Consumos</strong>
            <span>sem saldo</span>
          </div>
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
            <input name="q" autoComplete="off" placeholder="Pesquisar Paciente" aria-label="Pesquisar Paciente" suppressHydrationWarning />
          </form>
          <div className="co-top-icons">
            <Link prefetch={false} href="/" aria-label="Home"><span className="ms">home</span></Link>
            <Link prefetch={false} href="/lembretes" aria-label="Lembretes"><span className="ms">notifications</span></Link>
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
                  <Link prefetch={false} href="/admin?aba=equipe" onClick={() => setAvatarOpen(false)}><span className="ms">badge</span> Meu cadastro</Link>
                  <Link prefetch={false} href="/agenda" onClick={() => setAvatarOpen(false)}><span className="ms">calendar_month</span> Agenda pessoal</Link>
                  <Link prefetch={false} href="/lembretes" onClick={() => setAvatarOpen(false)}><span className="ms">notifications</span> Lembretes e mensagens</Link>
                  <Link prefetch={false} href="/admin?aba=auditoria" onClick={() => setAvatarOpen(false)}><span className="ms">history</span> Log de atualizações</Link>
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
