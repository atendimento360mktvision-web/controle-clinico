"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { ROLE_LABEL, type Role } from "@/lib/constants";
import { can } from "@/lib/permissions";
import { ClinicSwitch } from "./clinic-switch";

type ModuleId = "pacientes" | "atendimentos" | "admin" | "estoque" | "financeiro";

const MODULES: {
  id: ModuleId;
  icon: string;
  label: string;
  permission?: string;
  items: { href: string; label: string; icon: string; testid: string; permission?: string }[];
}[] = [
  {
    id: "admin",
    icon: "settings",
    label: "Administração",
    permission: "auditoria",
    items: [
      { href: "/admin", label: "Gestão do Tempo", icon: "schedule", testid: "nav-admin" },
      { href: "/financeiro?aba=caixa", label: "Gestão Bancária", icon: "account_balance", testid: "nav-banco", permission: "financeiro" },
      { href: "/metas", label: "Gestão do Crescimento (Metas)", icon: "trending_up", testid: "nav-crescimento", permission: "faturamento" },
      { href: "/documentos?tipo=consentimento", label: "Contratos e Consentimentos", icon: "draw", testid: "nav-consentimentos", permission: "clinico" },
      { href: "/admin?aba=catalogo", label: "Sub-cadastros", icon: "list_alt", testid: "nav-catalogo" },
      { href: "/admin?aba=auditoria", label: "Auditoria", icon: "policy", testid: "nav-auditoria" },
    ],
  },
  {
    id: "pacientes",
    icon: "groups",
    label: "Gestão de Pacientes",
    permission: "pacientes",
    items: [
      { href: "/gestao", label: "Painel de Gestão", icon: "space_dashboard", testid: "nav-painel", permission: "gestao" },
      { href: "/pacientes", label: "Prontuários", icon: "folder_shared", testid: "nav-pacientes" },
      { href: "/em-breve?titulo=Mala Direta", label: "Mala Direta", icon: "forward_to_inbox", testid: "nav-mala" },
      { href: "/negocios", label: "Gestão de Negócios", icon: "handshake", testid: "nav-negocios" },
      { href: "/contratos", label: "Gestão de Contratos", icon: "contract", testid: "nav-contratos", permission: "orcamentos" },
    ],
  },
  {
    id: "atendimentos",
    icon: "schedule",
    label: "Gestão de Atendimentos",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: "monitoring", testid: "nav-dashboard" },
      { href: "/fluxo", label: "Fluxo na Clínica", icon: "account_tree", testid: "nav-fluxo-menu" },
      { href: "/agenda", label: "Agendamentos", icon: "calendar_today", testid: "nav-agenda-menu" },
      { href: "/conversas", label: "Conversas ZaiONe", icon: "chat", testid: "nav-conversas" },
      { href: "/retornos", label: "Controle de Retornos", icon: "replay", testid: "nav-retornos" },
      { href: "/convenios", label: "Controle de Convênios", icon: "health_and_safety", testid: "nav-convenios", permission: "catalogo" },
      { href: "/documentos", label: "Modelos de Documentos", icon: "description", testid: "nav-documentos", permission: "clinico" },
      { href: "/movimentacoes", label: "Movimentações", icon: "swap_horiz", testid: "nav-movimentacoes" },
      { href: "/procedimentos?status=aguardando_aprovacao", label: "Procedimentos", icon: "medical_services", testid: "nav-procedimentos" },
      { href: "/gestao?aba=producao", label: "Consultar Remunerações", icon: "paid", testid: "nav-remuneracoes", permission: "gestao" },
      { href: "/em-breve?titulo=Gestão da Excelência", label: "Gestão da Excelência", icon: "star", testid: "nav-excelencia" },
    ],
  },
  {
    id: "estoque",
    icon: "shopping_cart",
    label: "Compras e Estoque",
    permission: "estoque",
    items: [
      { href: "/admin?aba=tabelas&kind=fornecedor", label: "Fornecedores", icon: "local_shipping", testid: "nav-fornecedores" },
      { href: "/estoque?aba=produtos", label: "Produtos e Patrimônios", icon: "category", testid: "nav-produtos" },
      { href: "/estoque", label: "Inventário de Estoque", icon: "inventory", testid: "nav-estoque" },
      { href: "/em-breve?titulo=Compras", label: "Compras", icon: "shopping_cart", testid: "nav-compras" },
      { href: "/em-breve?titulo=Requisições de Produtos", label: "Requisições de Produtos", icon: "assignment", testid: "nav-requisicoes" },
      { href: "/em-breve?titulo=Gestão Laboratorial", label: "Gestão Laboratorial", icon: "biotech", testid: "nav-lab" },
    ],
  },
  {
    id: "financeiro",
    icon: "monitoring",
    label: "Gestão Financeira",
    permission: "financeiro",
    items: [
      { href: "/financeiro", label: "Controle de Cobrança", icon: "account_balance_wallet", testid: "nav-financeiro" },
      { href: "/financeiro?aba=pagar", label: "Contas a Pagar", icon: "request_quote", testid: "nav-pagar" },
      { href: "/financeiro?aba=caixa", label: "Caixa e Bancos", icon: "account_balance", testid: "nav-caixa" },
    ],
  },
];

function moduleFor(pathname: string): ModuleId {
  if (pathname === "/" || pathname.startsWith("/pacientes") || pathname.startsWith("/gestao") || pathname.startsWith("/negocios") || pathname.startsWith("/contratos") || pathname.startsWith("/indicacoes")) return "pacientes";
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/fluxo") || pathname.startsWith("/agenda") || pathname.startsWith("/conversas") || pathname.startsWith("/movimentacoes")) return "atendimentos";
  if (pathname.startsWith("/admin") || pathname.startsWith("/metas")) return "admin";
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
  if (path === "/financeiro") return pathname === "/financeiro" && !new URLSearchParams(search).get("aba");
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function AppShell({
  userName,
  role,
  clinicName,
  clinicLogo,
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
  clinicLogo?: string | null;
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
  const [sideCollapsed, setSideCollapsedState] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem("cc_menu") === "recolhido") setSideCollapsedState(true);
    } catch {}
  }, []);
  const setSideCollapsed = (next: boolean) => {
    setSideCollapsedState(next);
    try { window.localStorage.setItem("cc_menu", next ? "recolhido" : "aberto"); } catch {}
  };
  const [toolsOpen, setToolsOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [hits, setHits] = useState<{ id: string; fullName: string; chartNumber: string | null; nickname: string | null; cpf: string | null }[]>([]);
  const current = MODULES.find((item) => item.id === openModule) ?? MODULES[1];
  const initials = userName
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <div className={`co-shell${sideCollapsed ? " menu-collapsed" : ""}`}>
      {menuOpen && <div className="co-menu-backdrop" aria-hidden onClick={() => setMenuOpen(false)} />}
      <aside className="co-rail">
        <Link prefetch={false} href="/em-breve?titulo=Trocar de sistema" aria-label="Trocar de sistema" title="Trocar de sistema"><span className="ms">swap_horiz</span></Link>
        <Link prefetch={false} href="/dashboard" className={pathname.startsWith("/dashboard") ? "is-on" : ""} title="200 Dashboard" aria-label="200 Dashboard"><span className="ms">speed</span></Link>
        <Link prefetch={false} href="/fluxo" data-testid="nav-fluxo" className={pathname.startsWith("/fluxo") ? "is-on" : ""} title="201 Fluxo na Clínica" aria-label="201 Fluxo na Clínica"><span className="ms">account_tree</span></Link>
        <Link prefetch={false} href="/agenda" data-testid="nav-agenda" className={pathname.startsWith("/agenda") ? "is-on" : ""} title="202 Agendamentos" aria-label="202 Agendamentos"><span className="ms">event_available</span></Link>
        <Link prefetch={false} href="/conversas" className={pathname.startsWith("/conversas") ? "is-on" : ""} title="209 Conversas" aria-label="209 Conversas"><span className="ms">forum</span></Link>
        {can(role, "gestao") ? (
  <Link prefetch={false} href="/gestao" className={pathname.startsWith("/gestao") ? "is-on" : ""} title="300 Painel de Gestão" aria-label="300 Painel de Gestão"><span className="ms">space_dashboard</span></Link>
        ) : null}
        <Link prefetch={false} href="/" data-testid="nav-inicio" className={`rail-pin ${pathname === "/" ? "is-on" : ""}`} title="001 Bem vindo!" aria-label="001 Bem vindo!"><span className="ms">home</span></Link>
        <span className="rail-flag" title="BRL">BRL</span>
        <button type="button" className="co-avatar-btn rail-avatar" aria-label="Menu do usuário" onClick={() => setAvatarOpen((value) => !value)}>{initials}</button>
      </aside>
      <aside className={`co-menu ${menuOpen ? "is-open" : ""}${sideCollapsed ? " is-collapsed" : ""}`}>
        <div className="co-logo">
          {clinicLogo ? (
            <img src={clinicLogo} alt={clinicName} className="co-logo-img" />
          ) : (
            <>
              <span className="co-mark" aria-hidden="true">
                <i /><i /><i /><i />
              </span>
              <div>
                <span>controle</span>
                <strong>CLÍNICO</strong>
              </div>
            </>
          )}
          <button type="button" className="co-menu-close" aria-label="Fechar menu" onClick={() => setMenuOpen(false)}>
            <span className="ms">close</span>
          </button>
          <button type="button" className="co-menu-toggle" aria-label={sideCollapsed ? "Expandir menu" : "Recolher menu"} title={sideCollapsed ? "Expandir menu" : "Recolher menu"} onClick={() => setSideCollapsed(!sideCollapsed)}>
            <span className="ms">{sideCollapsed ? "chevron_right" : "chevron_left"}</span>
          </button>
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
                  if (sideCollapsed) setSideCollapsed(false);
                }}
              >
                <span className="ms">{item.icon}</span>
              </button>
            );
          })}
        </div>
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
                data-testid={["nav-inicio", "nav-agenda", "nav-fluxo"].includes(item.testid) ? undefined : item.testid}
                className={isActive(pathname, item.href, search) ? "is-on" : ""}
                onClick={() => setMenuOpen(false)}
              >
                <span className="ms">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>
        {/^\/pacientes\/[^/]+$/.test(pathname) ? (
          <>
            <nav className="co-nav co-recent">
              {recent.length === 0 ? <span className="is-muted">Nenhum prontuário aberto</span> : recent.map((item) => (
                <Link prefetch={false} key={item.href} href={item.href}><span className="ms">folder_open</span>{item.label}</Link>
              ))}
            </nav>
          </>
        ) : null}
        <div className="co-menu-foot">
          <div>
            <strong>Consumos</strong>
            <span>sem saldo</span>
          </div>
          <Link prefetch={false} href="/em-breve?titulo=Conectar TV ou Totem" className="co-foot-icon" title="Conectar TV ou Totem" aria-label="Conectar TV ou Totem"><span className="ms">tv</span></Link>
          <Link prefetch={false} href="/em-breve?titulo=Botão de Pânico" className="co-foot-icon" title="Botão de Pânico" aria-label="Botão de Pânico"><span className="ms">sos</span></Link>
          <Link prefetch={false} href="/em-breve?titulo=Aprendizado e Suporte">Aprendizado & Suporte</Link>
        </div>
      </aside>
      <div className="co-workspace">
        <header className="co-top">
          <ClinicSwitch clinics={clinics} clinicId={clinicId} />
          <span className="top-score" title="Satisfação dos Pacientes">0,0 ★</span>
          <form
            className="co-search"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              router.push(`/pacientes?q=${encodeURIComponent(String(data.get("q") ?? ""))}`);
            }}
          >
            <span className="ms">search</span>
            <input name="q" autoComplete="off" placeholder="Pesquisar Paciente" aria-label="Pesquisar Paciente" suppressHydrationWarning onChange={async (event) => {
              const q = event.target.value.trim();
              if (q.length < 2) { setHits([]); return; }
              const response = await fetch(`/api/busca?q=${encodeURIComponent(q)}`);
              setHits(response.ok ? await response.json() : []);
            }} />
            {hits.length > 0 ? (
              <div className="search-hits">
                {hits.map((hit) => (
                  <Link key={hit.id} prefetch={false} href={`/pacientes/${hit.id}`} onClick={() => setHits([])}>
                    <strong>{hit.nickname || hit.fullName}</strong>
                    <span>{hit.chartNumber ?? "000000"} · {hit.fullName} · {hit.cpf ?? "sem CPF"}</span>
                  </Link>
                ))}
              </div>
            ) : null}
            <Link prefetch={false} href="/pacientes/novo" className="co-btn co-search-add" aria-label="Cadastrar paciente"><span className="co-search-add-label">Cadastrar</span></Link>
          </form>
          <div className="co-top-icons">
            <button type="button" className="top-more" aria-label="Abrir atalhos" aria-expanded={toolsOpen} onClick={() => setToolsOpen((value) => !value)}>
              <span className="ms">apps</span>
            </button>
            <div className={`top-tools${toolsOpen ? " is-open" : ""}`}>
              <Link prefetch={false} href="/" aria-label="Bem vindo" onClick={() => setToolsOpen(false)}><span className="ms">home</span><span className="top-tool-label">Bem vindo</span></Link>
              <Link prefetch={false} href="/em-breve?titulo=Comandos de voz" aria-label="Comandos de voz" title="Comandos de voz" onClick={() => setToolsOpen(false)}><span className="ms">auto_awesome</span><span className="top-tool-label">Comandos de voz</span></Link>
              <Link prefetch={false} href="/conversas" aria-label="Comunicação Interna" onClick={() => setToolsOpen(false)}><span className="ms">forum</span><span className="top-tool-label">Comunicação</span></Link>
              <Link prefetch={false} href="/lembretes" aria-label="Mostrar Lembretes e Alertas" onClick={() => setToolsOpen(false)}><span className="ms">notifications</span><span className="top-tool-label">Lembretes</span></Link>
            </div>
            <div className="relative">
              {avatarOpen && <div className="co-avatar-backdrop" aria-hidden onClick={() => setAvatarOpen(false)} />}
              <button type="button" className="co-avatar-btn" aria-label="Menu do usuário" onClick={() => setAvatarOpen((value) => !value)}>
                {initials}
              </button>
              {avatarOpen ? (
                <div className="co-avatar-menu">
                  <div className="co-avatar-head">
                    <span className="co-avatar-btn">{initials}</span>
                    <div>
                      <strong>{userName}</strong>
                      <p className="text-xs opacity-80">{ROLE_LABEL[role]} · plano CLINIC · {clinicName}</p>
                    </div>
                  </div>
                  <Link prefetch={false} href="/conta" onClick={() => setAvatarOpen(false)}><span className="ms">badge</span> Meu perfil</Link>
                  <Link prefetch={false} href="/admin?aba=equipe" onClick={() => setAvatarOpen(false)}><span className="ms">groups</span> Usuários da clínica</Link>
                  <Link prefetch={false} href="/agenda" onClick={() => setAvatarOpen(false)}><span className="ms">calendar_month</span> Agenda Pessoal</Link>
                  <Link prefetch={false} href="/em-breve?titulo=Aprendizado e Suporte" onClick={() => setAvatarOpen(false)}><span className="ms">school</span> Aprendizado & Suporte</Link>
                  <Link prefetch={false} href="/lembretes" onClick={() => setAvatarOpen(false)}><span className="ms">notifications</span> Lembretes & Mensagens</Link>
                  <Link prefetch={false} href="/indicacoes" onClick={() => setAvatarOpen(false)}><span className="ms">redeem</span> Indicações & Bônus</Link>
                  <Link prefetch={false} href="/admin?aba=auditoria" onClick={() => setAvatarOpen(false)}><span className="ms">history</span> Log de Atualizações</Link>
                  <p className="px-3 py-1 text-xs opacity-70">IP desta sessão no Bem-vindo</p>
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
        <nav className="co-bottom-nav" aria-label="Navegação principal">
          <Link prefetch={false} href="/" className={pathname === "/" ? "is-on" : ""} onClick={() => setMenuOpen(false)}>
            <span className="ms">home</span>
            <small>Início</small>
          </Link>
          <Link prefetch={false} href="/agenda" className={pathname.startsWith("/agenda") ? "is-on" : ""} onClick={() => setMenuOpen(false)}>
            <span className="ms">event_available</span>
            <small>Agenda</small>
          </Link>
          <Link prefetch={false} href="/pacientes" className={pathname.startsWith("/pacientes") ? "is-on" : ""} onClick={() => setMenuOpen(false)}>
            <span className="ms">folder_shared</span>
            <small>Pacientes</small>
          </Link>
          <button type="button" aria-label="Abrir menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
            <span className="ms">{menuOpen ? "close" : "menu"}</span>
            <small>Menu</small>
          </button>
        </nav>
      </div>
    </div>
  );
}
