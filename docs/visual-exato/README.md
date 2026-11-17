# Visual exato do Controle Odonto (referência para o ControleClinico)

Pasta montada para o Hunter recriar o visual do Controle Odonto no ControleClinico. Só há versões **borradas** dos prints aqui: nomes, telefones, prontuários, datas de nascimento, CPF, fotos/iniciais e e-mails de pacientes foram cobertos. Os originais com dados pessoais ficam apenas em `/workspace/controleclinico/mapeamento/prints/_com-dados-pessoais/visual-exato/` e não devem sair da box.

Os capturas vieram em **1920×1200** (tela cheia do desktop, incluindo a janela do Chrome e a barra do sistema). O pedido original era 1280×800; use estes arquivos como referência de alta resolução, não recortei nem redimensionei.

## Prints (`prints/`)

Todos são PNG, 1920×1200.

| Arquivo | O que mostra |
|---|---|
| `login.png` | Tela de login (logo branco, formulário, termos, selo, chamada da ZaiONe). Sem dados de paciente; é idêntica ao original. |
| `inicio.png` | Início / Home depois do login: saudação, cards de rotina da clínica, atalhos, banners e o menu lateral de Gestão de Atendimentos. |
| `menu-lateral-administracao.png` | Menu lateral com a aba **Administração** aberta (Gestão do Tempo, Gestão Bancária, Gestão do Crescimento, Contratos e Consentimentos, Sub-cadastros, Auditoria…). |
| `menu-lateral-gestao-de-pacientes.png` | Aba **Gestão de Pacientes** aberta (Painel de Gestão, Prontuários, Mala Direta, Gestão de Negócios, Gestão de Contratos). A lista **Últimos Ambientes** está borrada. |
| `menu-lateral-gestao-de-atendimentos.png` | Aba **Gestão de Atendimentos** aberta (Dashboard, Fluxo na Clínica, Agendamentos, Conversas ZaiONe, Controle de Retornos, Controle de Convênios, Movimentações, Procedimentos, Consultar Remunerações, Gestão da Excelência). |
| `menu-lateral-compras-e-estoque.png` | Aba **Compras e Estoque** aberta (Fornecedores, Produtos e Patrimônios, Inventário, Compras, Requisições, Gestão Laboratorial). |
| `menu-lateral-financeiro-bloqueado.png` | Aba **Gestão Financeira** visível no trilho, porém bloqueada neste perfil (ícone apagado, itens não aparecem). |
| `menu-avatar.png` | Menu do avatar / usuário aberto (tema, tamanho da fonte, Meu Cadastro, Agenda Pessoal, Indicacões, Log de Atualizações, Gerente de Contas, Sair, IP da sessão). |
| `agenda-dia.png` | **Agendamentos**, visão do **dia**, “Todos os Profissionais”. Colunas de Dr Fernando e Dra Rafaela, linha do tempo, faixa de dias do mês, Fila de Espera, Mapa Disponibilidade, Detalhado. |
| `agenda-semana.png` | **Agendamentos**, visão da **semana**, depois de escolher um profissional (aqui, Dr Fernando). Cabeçalho com foto e nome do profissional; colunas de segunda a sexta. |
| `agenda-calendario-meses.png` | **Agendamentos** com a faixa/calendário de dias do mês em destaque (mesma estrutura da agenda, outra variação da faixa de datas). |
| `agenda-simplificado.png` | **Agendamentos** na visão **Simplificado** (menos detalhe nos cartões; horários em faixas). |
| `fluxo.png` | **Fluxo na Clínica** em Kanban: indicadores no topo (taxa de ocupação, tempos, produtividade, atrasados), colunas Aguardando para Hoje / Em Espera / Em Atendimento, filtros por profissional. |
| `pacientes-lista.png` | **Prontuários**, lista de pacientes (filtro por letra). Abas Pesquisar / Aniversariantes / LGPD / Questionários / Integrações e o índice A–Z. |
| `ficha-dados.png` | Ficha / prontuário aberto na aba **Dados Cadastrais → Dados Principais** (Apelido, Nome Completo, Nome Social, Sexo, Gênero, Raça/cor, Foto). Menu interno da ficha à esquerda. |
| `ficha-crm-orcamentos.png` | A mesma ficha na aba **CRM**. Os **orçamentos** ficam **dentro da aba CRM da ficha** (não há um item “Orçamentos” no menu lateral). Também dá para ver Pastas de Negócios / Contratos no conjunto CRM. |
| `retornos-pendentes.png` | **Controle de Retornos**, aba Retornos para Resolver / lista **Retornos Pendentes**, com data, atraso em dias, profissional, tipo (procedimento/avaliação) e “Informações Adicionais”. |
| `lembretes.png` | **Lembretes** (avisos da coordenação, resolvidos recentemente, filtros de período). |
| `procedimentos-aguardando-aprovacao.png` | **Procedimentos → Aguardando Aprovação** (e as demais situações no menu: Em Aberto, etc.). |

A semana da agenda só aparece assim depois de escolher um profissional na lista à esquerda (não no “Todos os Profissionais”).

## Uso

- Recrie o layout, as cores e a tipografia a partir de `tokens.md` + destes prints, não a partir das medições antigas de pixel (veja o que foi corrigido em `tokens.md`).
- Fonte do corpo: **Inter 14px**. Títulos de tela e da ficha: **Museo 700**. Ícones de UI: **Material Symbols Outlined**. Ícones-fonte legados: Entypo e Font Awesome 5 Solid.
- O menu lateral tem 265px, encostado à **direita**, com degradê composto (não um linear simples). O item ativo é `#2267B8`. O botão primário é `#0F4A9A`.
- Mantenha rótulos, menus e nomes de profissionais visíveis; não use os originais com dados de paciente em material compartilhado.

## Outros prints já borrados (mapeamento anterior)

Além desta pasta, já existem capturas de alta resolução **sem dados pessoais** (ou já borradas) no mapeamento:

- `/workspace/controleclinico/mapeamento/prints/borrados/` — fichas, orçamentos, negócios, listas e modais com PII borrado
- `/workspace/controleclinico/mapeamento/prints/` — prints que já nasceram sem dado pessoal visível (home, menus, telas vazias, etc.)
- `/workspace/controleclinico/mapeamento/prints/_com-dados-pessoais/` — somente uso interno; não distribuir

A documentação das telas e dos fluxos está em `/workspace/controleclinico/mapeamento/` (`00-visao-geral.md`, `01-home.md`, `02-gestao-atendimentos.md`, `03-gestao-pacientes.md`, `estetica.md`, `90-sintese-controleclinico.md`).

## CSS e assets (`css/`)

- `styles.css` — CSS da aplicação, versão **074.166.36** (bundle, sem `@import`)
- `login.css` e `login.html` — tela de entrada
- Logos, fundo (`images/layout-default-bg.jpg`), sprites, Entypo, Font Awesome 5, Museo 300/700, Twemoji flags

Alguns PNG antigos de `css/images/icons/` (menu.png, sprite.png, icon*.png) voltaram 403 no CDN; os ícones atuais da interface são sobretudo Material Symbols Outlined.
