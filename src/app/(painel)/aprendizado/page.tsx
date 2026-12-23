import Link from "next/link";
import { PageHeader } from "@/components/fields";
import { getContext } from "@/lib/context";
import { ROLE_LABEL } from "@/lib/constants";

export const metadata = { title: "Aprendizado & Suporte" };

type Step = { icon: string; title: string; text: string; href: string; cta: string };

const PRIMEIROS_PASSOS: Step[] = [
  {
    icon: "storefront",
    title: "Dados da clínica",
    text: "Confira nome, cidade e telefone, escolha a cor do sistema e envie a logo. Se a clínica tiver mais de um endereço, cadastre cada unidade.",
    href: "/admin?aba=clinica",
    cta: "Abrir Clínica",
  },
  {
    icon: "badge",
    title: "Profissionais e consultórios",
    text: "Cadastre quem atende e as salas. A agenda monta as colunas a partir desses cadastros.",
    href: "/admin?aba=profissionais",
    cta: "Abrir Profissionais",
  },
  {
    icon: "medical_services",
    title: "Procedimentos e preços",
    text: "Monte o catálogo com nome, duração e valor. É dele que saem os orçamentos, os contratos e as metas.",
    href: "/admin?aba=catalogo",
    cta: "Abrir Procedimentos",
  },
  {
    icon: "list_alt",
    title: "Tabelas de apoio",
    text: "Tipos de atendimento, convênios, formas de pagamento, fornecedores, captação, tags e feriados. Feriado cadastrado bloqueia a agenda no dia.",
    href: "/admin?aba=tabelas",
    cta: "Abrir Tabelas",
  },
  {
    icon: "groups",
    title: "Usuários da equipe",
    text: "Crie um acesso para cada pessoa, com o perfil certo, e marque “Exigir troca no próximo acesso” para que ela crie a própria senha.",
    href: "/admin?aba=equipe",
    cta: "Abrir Usuários",
  },
  {
    icon: "account_balance",
    title: "Contas bancárias",
    text: "Cadastre as contas e o caixa da clínica. Todo recebimento e pagamento passa por uma delas.",
    href: "/financeiro?aba=caixa",
    cta: "Abrir Caixa e Bancos",
  },
  {
    icon: "trending_up",
    title: "Metas do mês",
    text: "Defina as metas de recebimentos, valor em novos contratos, novos pacientes e atendimentos concluídos. O sistema acompanha o realizado sozinho.",
    href: "/metas",
    cta: "Abrir Metas",
  },
];

type Topic = { icon: string; title: string; steps: string[]; links: { href: string; label: string }[]; tip?: string };

const TOPICOS: Topic[] = [
  {
    icon: "calendar_today",
    title: "Rotina do dia: agenda e fluxo",
    steps: [
      "Na Agenda, clique numa célula livre ou em Criar para marcar a consulta. Use Compromisso para reunião, almoço ou bloqueio de horário.",
      "Confirme os pacientes do dia seguinte e mude o status para Confirmado. Os cartões da agenda mostram a cor do status.",
      "Quando o paciente chega, marque Chegou. Ele entra no Fluxo na Clínica, na coluna Aguardando.",
      "No Fluxo, arraste o cartão para Em espera e Em atendimento. O topo da tela mostra o tempo médio de espera e de consulta do dia.",
      "Ao terminar, clique em Concluir e escolha: concluir sem outro procedimento ou concluir com interesse em cirurgia. Registrar o procedimento feito no dia é opcional.",
    ],
    links: [
      { href: "/agenda", label: "Agendamentos" },
      { href: "/fluxo", label: "Fluxo na Clínica" },
    ],
    tip: "O botão de link na barra da agenda gera uma página pública só com os horários livres, sem nome de paciente, para divulgar no Instagram ou no WhatsApp.",
  },
  {
    icon: "medical_services",
    title: "Jornada da cirurgia",
    steps: [
      "Quem conclui com interesse em cirurgia ganha a etiqueta e aparece em Fluxo na Clínica, aba Cirurgias, na coluna Interesse em cirurgia. Também dá para incluir pelo botão Marcar interesse em cirurgia.",
      "Em Marcar cirurgia, escolha a cirurgia, a data, a hora e o cirurgião. O paciente vai para Cirurgia marcada e a cirurgia entra na agenda.",
      "Depois da cirurgia, clique em Cirurgia realizada e marque o primeiro retorno. O paciente vai para Pós-operatório.",
      "No dia do retorno ele aparece no Fluxo do dia. Ao concluir, escolha Liberar novo retorno, com a nova data, ou Concluir paciente.",
      "Paciente concluído fica na coluna Concluídos e continua para sempre nos Aniversariantes, novos e antigos.",
    ],
    links: [
      { href: "/fluxo?aba=cirurgias", label: "Quadro de cirurgias" },
      { href: "/pacientes?aba=aniversariantes", label: "Aniversariantes" },
    ],
    tip: "Fique de olho no indicador Sem retorno marcado: é quem já operou e está sem o próximo retorno na agenda.",
  },
  {
    icon: "folder_shared",
    title: "Pacientes e prontuário",
    steps: [
      "Antes de cadastrar, pesquise por nome, CPF ou telefone. A tela Pesquisar Cadastro existe para evitar paciente duplicado.",
      "Preencha a origem do paciente (captação e detalhe da origem). É isso que alimenta a tela de Indicações.",
      "No prontuário ficam anamnese, anotações, histórico, documentos emitidos e orçamentos do paciente.",
      "Profissional e gestão veem os dados clínicos. A recepção vê o cadastro e a agenda, sem o conteúdo clínico.",
    ],
    links: [
      { href: "/pacientes", label: "Prontuários" },
      { href: "/pacientes/aniversariantes", label: "Aniversariantes" },
      { href: "/indicacoes", label: "Indicações" },
    ],
  },
  {
    icon: "request_quote",
    title: "Do orçamento ao recebimento",
    steps: [
      "Crie o orçamento com os procedimentos do catálogo. Se o paciente tem convênio, o preço do convênio entra sozinho.",
      "Envie para aprovação. Quando o paciente aceita, aprove o orçamento informando início, fim e número de parcelas (de 1 a 60).",
      "A aprovação gera o contrato e as parcelas a receber no Controle de Cobrança.",
      "Ao receber, registre o pagamento na parcela escolhendo a forma e a conta. O valor entra no Caixa e Bancos.",
      "Lance as despesas em Contas a Pagar com a categoria certa, para o resultado do mês sair correto.",
    ],
    links: [
      { href: "/orcamentos", label: "Orçamentos" },
      { href: "/contratos", label: "Contratos" },
      { href: "/financeiro", label: "Controle de Cobrança" },
      { href: "/financeiro?aba=pagar", label: "Contas a Pagar" },
    ],
  },
  {
    icon: "replay",
    title: "Retornos, lembretes e vendas",
    steps: [
      "Controle de Retornos mostra quem precisa voltar. Registre cada contato para a equipe saber o que já foi feito.",
      "Em Lembretes & Mensagens você gera os lembretes de consulta e marca os retornos vencidos.",
      "Gestão de Negócios acompanha quem ainda não fechou tratamento, do primeiro contato ao fechamento. Arraste o cartão para mudar a fase.",
      "Conversas é o chat interno da equipe.",
    ],
    links: [
      { href: "/retornos", label: "Retornos" },
      { href: "/lembretes", label: "Lembretes" },
      { href: "/negocios", label: "Negócios" },
    ],
    tip: "O envio por WhatsApp para pacientes ainda está em modo de teste: o sistema registra a mensagem, mas não envia nada. Até a integração ser ativada, faça o contato pelo telefone da clínica.",
  },
  {
    icon: "space_dashboard",
    title: "Números e gestão",
    steps: [
      "Painel de Gestão reúne produção, recebimentos e remuneração dos profissionais.",
      "Dashboard mostra agendamentos atendidos, cancelados e faltas, o fluxo de atendimentos, o saldo em caixa e o que há a receber e a pagar.",
      "Movimentações lista atendimentos, orçamentos e contratos por dia ou por mês.",
      "Metas compara o planejado com o realizado no mês.",
    ],
    links: [
      { href: "/gestao", label: "Painel de Gestão" },
      { href: "/dashboard", label: "Dashboard" },
      { href: "/movimentacoes", label: "Movimentações" },
      { href: "/metas", label: "Metas" },
    ],
  },
  {
    icon: "inventory",
    title: "Estoque, convênios e documentos",
    steps: [
      "Em Produtos e Patrimônios, cadastre os itens com estoque mínimo. O inventário avisa o que está acabando.",
      "Em Controle de Convênios, monte a tabela de preços de cada convênio e veja os pacientes vinculados.",
      "Em Modelos de Documentos, deixe prontos prescrição, atestado, pedido de exame e termo de consentimento. A emissão é feita pelo prontuário do paciente.",
    ],
    links: [
      { href: "/estoque", label: "Estoque" },
      { href: "/convenios", label: "Convênios" },
      { href: "/documentos", label: "Documentos" },
    ],
  },
];

const PERFIS: { role: keyof typeof ROLE_LABEL; sees: string }[] = [
  { role: "administrador", sees: "Tudo, inclusive configuração da clínica, usuários e auditoria." },
  { role: "gestor", sees: "Pacientes, agenda, fluxo, orçamentos, retornos, estoque, financeiro, convênios, gestão e aprovações." },
  { role: "profissional", sees: "Pacientes com prontuário clínico, agenda, fluxo, orçamentos, baixa de procedimentos, retornos e gestão." },
  { role: "recepcao", sees: "Pacientes (sem conteúdo clínico), agenda, fluxo, orçamentos, retornos e lembretes." },
  { role: "financeiro", sees: "Financeiro, orçamentos, pacientes, metas e gestão." },
];

const BOAS_PRATICAS: { icon: string; title: string; text: string }[] = [
  { icon: "person", title: "Um acesso por pessoa", text: "Nunca compartilhe login. Cada ação fica registrada na Auditoria com o nome de quem fez, e isso só vale se cada um usar o seu." },
  { icon: "lock", title: "Perfil mínimo necessário", text: "Dê à pessoa só o perfil que o trabalho dela pede. Recepção não precisa ver financeiro, nem conteúdo clínico." },
  { icon: "block", title: "Desative quem saiu", text: "Quando alguém deixa a equipe, desmarque Ativo no usuário no mesmo dia. O histórico continua, o acesso não." },
  { icon: "person_search", title: "Pesquise antes de cadastrar", text: "Paciente duplicado espalha histórico e cobrança em dois lugares. Sempre pesquise por CPF ou telefone primeiro." },
  { icon: "task_alt", title: "Feche o dia na agenda", text: "Todo agendamento do dia precisa terminar como Concluído, Faltou ou Cancelado. Sem isso, dashboard e metas mostram números errados." },
  { icon: "account_balance_wallet", title: "Registre o dinheiro no dia", text: "Lance cada recebimento e cada pagamento no dia em que aconteceu e confira o saldo do caixa no fim do expediente." },
  { icon: "sell", title: "Catálogo sempre atualizado", text: "Mudou o preço de um procedimento, atualize o catálogo e a tabela dos convênios antes de fazer novos orçamentos." },
  { icon: "policy", title: "Olhe a Auditoria toda semana", text: "Uma passada rápida mostra exclusões, alterações de valores e acessos fora do comum." },
  { icon: "shield", title: "Proteção de dados (LGPD)", text: "Dados de saúde são sensíveis. Não fotografe a tela do prontuário, não envie dados de paciente por aplicativo pessoal e não deixe o sistema aberto em computador sem ninguém por perto." },
  { icon: "key", title: "Senha forte e só sua", text: "Use uma senha longa, que você não usa em outro lugar. Para trocar, vá em Minha conta. Esqueceu, use Esqueci minha senha na tela de entrada." },
];

const EM_BREVE = [
  "Mala Direta",
  "Compras e Requisições de Produtos",
  "Gestão Laboratorial",
  "Gestão da Excelência",
  "Integrações",
  "Envio real de WhatsApp para pacientes",
  "Conectar TV ou Totem",
  "Botão de Pânico",
  "Comandos de voz",
];

export default async function AprendizadoPage() {
  const ctx = await getContext();
  const isAdmin = ctx?.role === "administrador";
  return (
    <div className="learn">
      <PageHeader
        icon="school"
        title="Aprendizado & Suporte"
        description="Guia do administrador: como deixar a clínica pronta, a rotina de cada área e as boas práticas para o sistema render."
      />

      {!isAdmin ? (
        <p className="learn-note">
          <span className="ms" aria-hidden="true">info</span>
          Este guia foi escrito para o administrador da clínica. Algumas telas citadas aqui não aparecem para o seu perfil
          {ctx?.role ? ` (${ROLE_LABEL[ctx.role]})` : ""}.
        </p>
      ) : null}

      <section className="learn-block">
        <h2 className="learn-h2"><span className="ms" aria-hidden="true">rocket_launch</span> Primeiros passos</h2>
        <p className="learn-lead">Faça nesta ordem. Em uma tarde a clínica fica pronta para a equipe começar.</p>
        <ol className="learn-steps">
          {PRIMEIROS_PASSOS.map((step, index) => (
            <li key={step.title} className="learn-step">
              <span className="learn-step-n">{index + 1}</span>
              <div>
                <h3><span className="ms" aria-hidden="true">{step.icon}</span> {step.title}</h3>
                <p>{step.text}</p>
                <Link prefetch={false} href={step.href} className="learn-link">{step.cta} <span className="ms" aria-hidden="true">arrow_forward</span></Link>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="learn-block">
        <h2 className="learn-h2"><span className="ms" aria-hidden="true">menu_book</span> Como usar cada área</h2>
        <div className="learn-topics">
          {TOPICOS.map((topic, index) => (
            <details key={topic.title} className="learn-topic" open={index === 0}>
              <summary>
                <span className="ms" aria-hidden="true">{topic.icon}</span>
                <span>{topic.title}</span>
                <span className="ms learn-chevron" aria-hidden="true">expand_more</span>
              </summary>
              <ol>
                {topic.steps.map((text) => <li key={text}>{text}</li>)}
              </ol>
              {topic.tip ? (
                <p className="learn-tip"><span className="ms" aria-hidden="true">lightbulb</span>{topic.tip}</p>
              ) : null}
              <div className="learn-links">
                {topic.links.map((link) => (
                  <Link prefetch={false} key={link.href} href={link.href} className="learn-chip">{link.label}</Link>
                ))}
              </div>
            </details>
          ))}
        </div>
      </section>

      <section className="learn-block">
        <h2 className="learn-h2"><span className="ms" aria-hidden="true">admin_panel_settings</span> Perfis de acesso</h2>
        <p className="learn-lead">Escolha o perfil de cada pessoa em Administração, na aba Usuários.</p>
        <div className="learn-roles">
          {PERFIS.map((perfil) => (
            <div key={perfil.role} className="learn-role">
              <strong>{ROLE_LABEL[perfil.role]}</strong>
              <span>{perfil.sees}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="learn-block">
        <h2 className="learn-h2"><span className="ms" aria-hidden="true">verified</span> Boas práticas</h2>
        <div className="learn-grid">
          {BOAS_PRATICAS.map((item) => (
            <div key={item.title} className="learn-card">
              <span className="ms learn-card-icon" aria-hidden="true">{item.icon}</span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="learn-block learn-two">
        <div>
          <h2 className="learn-h2"><span className="ms" aria-hidden="true">construction</span> Ainda em construção</h2>
          <p className="learn-lead">Estas opções já aparecem no menu, mas ainda não funcionam. Ao clicar, o sistema mostra a tela Em breve.</p>
          <ul className="learn-soon">
            {EM_BREVE.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
        <div>
          <h2 className="learn-h2"><span className="ms" aria-hidden="true">support_agent</span> Precisa de ajuda?</h2>
          <p className="learn-lead">Fale com o suporte do ControleClínico. Conte qual tela, o que você tentou fazer e, se puder, mande um print sem dados de paciente.</p>
          <a className="learn-link" href="mailto:atendimento360mktvision@gmail.com?subject=Suporte%20ControleCl%C3%ADnico">
            atendimento360mktvision@gmail.com <span className="ms" aria-hidden="true">arrow_forward</span>
          </a>
        </div>
      </section>
    </div>
  );
}
