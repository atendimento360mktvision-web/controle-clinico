# Agenda do Controle Odonto (Ambiente 202) — especificação visual e funcional

Para o Hunter recriar a agenda do ControleClinico com o visual **idêntico** ao Controle Odonto.  
Somente leitura: nada foi alterado no sistema.  
Versão do sistema nos prints: **074.166.36**. Viewport principal dos prints: **1920×1072** (alguns modais antigos em 1920×1200, com chrome do navegador).

Origem dos valores: marcada em cada item como **CSS** (`css/styles.css`, tema claro / paleta azul) ou **print** (amostra de pixel com PIL). Quando o CSS e o print divergem, os dois números aparecem e o print prevalece para a cópia visual.

Pasta dos prints borrados (sem nomes, telefones ou prontuários de pacientes): este diretório.  
Originais com dados pessoais: `/workspace/controleclinico/mapeamento/prints/_com-dados-pessoais/agenda/`.  
Não redistribuir os originais.

---

## 1. Hierarquia do layout e medidas

A tela 202 ocupa o contentor central do `layout-default`, entre a **trilho de ícones à esquerda**, a **barra superior** e o **menu lateral direito**.

| Região | Medida | Origem |
|---|---|---|
| Barra superior (logo da clínica à esquerda, busca “Pesquisar Paciente”, atalhos à direita) | `height: 70px` | CSS `--navbar-height` e print 01 (y 0–69) |
| Menu lateral direito | `width: 265px` | CSS `--aside-width` |
| Início aproximado do aside no print 1920 | x ≈ 1645 | print 01 |
| Trilho de ícones esquerdo | ≈ 60 px | print 01 (x 0–59) |
| Fundo da página | foto `images/layout-default-bg.jpg` (cover, canto inferior direito, fixed); não é cinza chapado | CSS / tokens.md |
| Superfície do cartão branco da agenda | branco, cantos arredondados, sombra leve | CSS `--surface-primary`, `--shadow-100` / `--shadow-200` |
| Fonte do corpo | Inter, 14 px, cor `#232323` | CSS (`html, body`) |
| Títulos de ambiente (“Agendamentos”) | Museo 700, escala `--h5` (1.4 rem) em alguns títulos | CSS / tokens.md |
| Ícones de UI | Material Symbols Outlined (16–20 px) | CSS / tokens.md |
| Ícones pontuais da agenda (recorrente, compromisso) | Font Awesome 5 Solid | CSS |

### 1.1 De cima para baixo, dentro do cartão “Agendamentos”

1. **Título** “Agendamentos”, com ícone de calendário à esquerda, alinhado à esquerda.
2. **À direita do título, no mesmo nível:** botão de ajuda/info, botão de atualizar (seta circular).
3. **Barra de modos e ações** (ver §3 e §7):
   - pílula **Linha do Tempo** (ativa por padrão);
   - ícone **Calendário**;
   - ícone **Retornos**, com selo vermelho da quantidade de pendentes (ex.: 25);
   - botão circular **+** (Novo Agendamento);
   - botão circular de **link** (gerar link público de agendamento).
4. **Faixa de datas** rolável, com “Hoje” à esquerda e setas `<` `>`.
5. **Abas internas:** Por Profissional · Por Consultório · Fila de Espera · Filtrar. A aba ativa tem sublinhado azul (`--brand-primary`).
6. **Corpo:**
   - à esquerda, lista do modo (profissionais, salas, filtros da fila ou do “Filtrar”);
   - à direita, a grade / mapa / lista.
7. **Rodapé da área da agenda:** a **legenda** (print 14), centrada, acima do fundo da página.
8. Fora do cartão: botões flutuantes “Enviar feedback” e “Conheça os Serviços ZaiONe”, rodapé `aplicativo.net` / versão, avatar do usuário no canto inferior esquerdo.

O item de menu “Agendamentos” no aside direito fica com fundo `#2267B8` e texto claro quando a tela está aberta (CSS `--aside-nav-active-bg`).

---

## 2. Cada visão e como se chega a ela

### 2.1 Modos do topo (independentes das abas internas)

| Controle | Como chegar | O que mostra | Print |
|---|---|---|---|
| **Linha do Tempo** (padrão) | pílula azul à esquerda do grupo | grade de horários (dia de todos os profissionais, ou semana de um profissional / consultório) + faixa de datas | 01, 05, 11, 13 |
| **Calendário** | ícone de calendário ao lado da pílula | quatro meses (ex.: nov/2026–fev/2027) no lugar da faixa de datas; a grade da semana/dia **continua embaixo**. Dia selecionado = círculo preenchido `#2267B8`. Há um atalho “Hoje” à esquerda dos meses | 12, 21 (ao fundo) |
| **Retornos** | ícone com selo vermelho (contador) | lista de retornos pendentes no lugar da grade: data à esquerda, paciente, tipo (Procedimento / Avaliação), observação. Substitui o conteúdo principal; Linha do Tempo e Calendário ficam inativos | 22 |

### 2.2 Abas internas (visíveis na Linha do Tempo e no Calendário)

**Por Profissional** (padrão)

- Lista à esquerda:
  - **Mapa Disponibilidade** (ícone de grade);
  - **Todos os Profissionais** (ícone de grupo; é o padrão);
  - cada profissional: avatar (foto ou iniciais em degradê `#7da9d8` → `#2267B8`, CSS `.agcoord-tab__avatar--initials`, 34×34 px), nome, especialidade em cinza 11 px (ex.: ORTODONTIA), ponto de status no avatar (CSS `.sidebar-avatar:after`, 8 px, `--success` `#3BAC4D` com borda branca 1,5 px) e **contador do dia** à direita (pílula, 10 px / 700, `min-width: 20px`, `padding: 1px 6px`, `border-radius: 9999px`). O tom do contador usa `--badge-hue` (padrão 220): `badge--free`, `badge--normal`, `badge--busy` (CSS).
- Item ativo da lista: nome em `#2267B8`, fundo azul muito claro (`color-mix` 11% da marca).
- **Todos os Profissionais:** uma coluna por profissional no dia selecionado, com o nome no cabeçalho da coluna e a data por extenso no meio (“17-nov (terça-feira)”). Prints 01 e 05.
- **Um profissional:** visão **semanal** (seg–sex no print), cabeçalho com foto + nome grande, colunas por dia (número grande, “NOV/26” embaixo, nome do dia em pílula cinza). Prints 11, 13, 19, 20.
- **Mapa Disponibilidade:** grade seg–sex, horários à esquerda (no print 10: 08:00–21:00), cada hora fatiada em 00 / 15 / 30 / 45. Células azuis com o **número de agendamentos** daquele bloco; branco = sem expediente ou sem vaga. CSS das células (26 px de altura, raio 4 px, espaçamento 2 px): `is--livre` (verde translúcido), `is--ocupado`, `is--feriado` (listra vermelha), `is--fora`, `is--selecionado`, `is--previa`. No print 10 o “ocupado” aparece como azul sólido com o número, não como o cinza do token `is--ocupado` — o azul com contagem é o que deve ser copiado (print). Print 10 e 27.

**Por Consultório**

- Mesma estrutura, trocando profissionais por salas (01, 02).
- Ao abrir a aba, o item padrão no print 06 é o **Mapa Disponibilidade** das salas (mesma grade, no print 06 os horários vão até 17:00). Prints 06 e 28.
- A linha do tempo por sala (colunas “sala 01 / 02”) está nos prints já existentes 30 e 202-por-consultorio.

**Fila de Espera**

- Lateral: **Pendentes** (padrão) e **Resolvidos Hoje**.
- Título “Fila de Espera - Pendentes”. Botões à direita: Cadastrar, filtro, atualizar.
- Estado vazio (print 07 e 26): texto centrado “Ninguém nessa Fila de Espera”.
- A legenda permanece abaixo do cartão.

**Filtrar**

- Lateral: **Pesquisar**, os dias da semana com selos **ONTEM** (laranja), **HOJE** (verde), **AMANHÃ**, depois Próx. Semana, os meses à frente e **Estatísticas**.
- Ao escolher um dia (print 08): título “Aguardando Para Hoje” (ou “Agendados de Ontem” etc.).
  - Resumo em barras: Compromissos, Confirmados, Particular, Convênios, e bloco **Atendentes** (nome do profissional/atendente + quantidade + %). Total grande à direita (“20 Total de Agendamentos”).
  - Abaixo, o dia com grupos (ex.: COMPROMISSOS, CONFIRMADOS) e lista por horário, com “Informações Adicionais” expansível.
  - Botões: Imprimir, gráfico, expandir, atualizar.
- Ao clicar **Pesquisar** (print 09): formulário “Pesquisar Agendamentos” (ver §8.3).

### 2.3 Detalhado × Simplificado

No canto direito da grade (visão Por Profissional / Por Consultório, Linha do Tempo) há um grupo:

- ícone de funil (filtrar a grade);
- **toggle Detalhado / Simplificado** (pílula azul quando ativo, com ícone de lista);
- ícone de **imprimir**;
- ícone de mais ações / atualizar.

**Detalhado** (padrão, print 01, 11): o cartão mostra nome + código, intervalo de horário com duração em minutos, telefone, e ocupa a altura correspondente à duração.

**Simplificado** (print 05): cada compromisso vira uma **faixa baixa de uma linha**, com um traço colorido à esquerda (a cor de status) e o nome (e código) à direita. Sem telefone. Permite ver mais horas no mesmo viewport.

---

## 3. Anatomia do cartão (evento da grade)

Classe principal: `.fc .fc-event` / `.agcoord-ev`. Raio **4 px** (CSS, `border-radius: 4px !important`). Sem borda completa; **faixa esquerda de 4 px**. Sombra `0 1px 2px #0000000f`. Hover: `translateY(-1px)` e sombra `0 2px 8px #0000001f` (CSS).

Conteúdo interno (`.fc-event-main`, padding `1px 4px`):

| Linha | Estilo | Origem |
|---|---|---|
| Nome do paciente em caixa alta, travessão, código do prontuário | `font-weight: 600`, 11 px, cor `--evt-ink` `#191A1E` | CSS + print 15–18 |
| Horário `9:00 a 10:30 (90min)` | 10 px, `font-weight: 600`, `tabular-nums`, cor `--evt-ink-muted` `#5E6278` | CSS + print |
| Telefone `(62)9xxxx-xxxx` | mesma hierarquia da linha de horário, um pouco abaixo | print |

Há ainda, no CSS, um ponto de status `.evt-status-dot` (7×7 px, absoluto, `top: 3px; right: 3px`). Nos close-ups ele quase não aparece; a leitura visual do status é sobretudo **a cor de preenchimento + a faixa esquerda**.

**Compromisso** (sem paciente): borda **tracejada** roxa `#8B5CF6`, fundo claro, título em itálico (ex.: “reunião de equipe”, “Consultas”, “Feriado/dia da consciência negra”). CSS: `.fc-event.is--compromisso` / `.fc-event--compromisso` (borda 1,5 px dashed, faixa esquerda 4 px dashed, ícone de marcador Font Awesome `\f02e` no canto superior direito, opacidade 0,55).

**Convênio:** `border-right: 4px solid var(--convenio-border-color, magenta)` no CSS; a legenda usa `#FFB0FA` (CSS `.agenda-legend__swatch--convenio`; medido no print 14 ≈ `#FDAEF8`).

**Recorrente:** `:after` com ícone Font Awesome `\f2f9`, 9 px, canto superior direito, `--gray-400`, opacidade 0,7.

**Teleconsulta:** `box-shadow: inset 3px 0 0 0 var(--success-500, #10b981)` (CSS `.fc-event-teleconsulta`).

**Sobreposição:** dois (ou mais) cartões no mesmo intervalo ficam **lado a lado**, cada um com a própria faixa esquerda (print 17). A coluna reserva margem direita de **14%** (CSS `.agcoord-cal.fc .fc-timegrid-col-events { margin-right: 14%; }`).

**Tooltip** ao passar o mouse (print 19): cartão branco, raio pequeno, sombra. Mostra nome (no print borrado), status entre parênteses `(CONFIRMADO)`, intervalo de horário, procedimento e, se houver, o status final (`Falta`). Não é um modal.

---

## 4. Tabela de status e cores

### 4.1 Pontos da legenda (o que o sistema declara)

Medidos no print 14 (centróide dos pontos de 7 px). Coincidem com os tokens do CSS.

| Status | Cor do ponto | Token CSS |
|---|---|---|
| Pendente | `#D9DADF` | `--gray-300` |
| Confirmado | `#3BAC4D` | `--success` |
| Atendido | `#67AAF9` | `--blue-500` |
| Falta | `#B77A03` | `--warning` |
| Cancelado / Desistiu | `#CC1233` | `--danger` |

Tipos (primeira linha da legenda):

| Tipo | Representação | Origem |
|---|---|---|
| Tipo de Atendimento | retângulo 16×10 px com degradê `linear-gradient(90deg, #2267B8, #1AA3A3 35%, #8B5CF6 68%, #E0A300)` e faixa esquerda azul | CSS `.agenda-legend__swatch--agendamento` + print 14 |
| Compromisso | fundo listrado (repeating -45°) + faixa esquerda `#8B5CF6` | CSS + print (`#8A5BF5` / `#8858F4`) |
| Convênio | fundo branco + faixa **direita** `#FFB0FA` | CSS; print ≈ `#FDAEF8` |

Ícones da terceira linha (cinza `#8E909A`, 11 px): Teleconsulta, Online, Recorrente. CSS `.agenda-legend__icon`.

A legenda em si (CSS `.agenda-legend`): coluna centrada, `gap: 8px`, padding `8px 12px`, borda superior `1px solid #F0F0F3`, fonte 11 px, cor `#8E909A`. Itens em linha com `gap: 16px`.

### 4.2 Preenchimento real dos cartões na grade

**Estas cores não estão no `styles.css`.** O CSS só define `--evt-accent: #2267B8` como padrão e `background: var(--evt-accent)` (o que pintaria o cartão de azul sólido — **não é o que se vê**). O preenchimento claro é quase certamente `--evt-tint` (ou estilo inline) aplicado por JavaScript. **Copiar os valores medidos nos prints.**

| Status (confirmado pelo nome do print / tooltip) | Fundo do cartão | Faixa esquerda (≈ 4–5 px) | Origem |
|---|---|---|---|
| Confirmado | `#EEEEEE` | `#008000` | print 16 |
| Atendido | `#C2E9D7` | `#008000` | print 17 |
| Falta | `#F8D8D5` | `#008000` | print 15 (o tooltip do print 19 mostra também “(CONFIRMADO)” + “Falta”: a faixa verde permanece) |
| Desmarcado / Cancelado | `#FCECBE` | `#808080` | print 18 (faixa e recorte) e cartão amarelo-cheio do print 20 (fundo `#FCECBE`) |
| Pendente | (sem close-up dedicado) | provavelmente **sem** a faixa `#008000` | lacuna; o ponto da legenda é `#D9DADF` |

A faixa `#008000` (nome CSS `green`) **não aparece no stylesheet**. O CSS de `.agcoord-ev--confirmado` declara `box-shadow: inset 3px 0 0 0 var(--success, #16a34a)` — no tema claro `--success` é `#3BAC4D`, que **não é** o `#008000` medido. Para ficar idêntico ao print, usar `#008000` na faixa dos cartões confirmados / atendidos / falta.

**Divergência importante:** a legenda pinta Atendido de **azul** `#67AAF9` e Falta de **dourado** `#B77A03`, mas os cartões na grade são **verde-mentes** `#C2E9D7` e **salmão** `#F8D8D5`. Cancelado na legenda é vermelho `#CC1233`; na grade o fundo é **creme** `#FCECBE` com faixa cinza. Reproduzir **os dois**: pontos da legenda com os tokens, cartões com as cores medidas.

Outras classes CSS de evento (não medidas em close-up, mas válidas):

- `.agcoord-ev--cancelado`: fundo superfície, texto `#8b949e`, `line-through`, `opacity: .75` — pode ser uma variante antiga / de outro tema; o print atual do desmarcado é o creme `#FCECBE`, sem tachado evidente.
- `.agcoord-ev--cliente`: fundo sólido `#2267B8`, texto branco — não é o cartão “detalhado” visto na grade 202.
- `.agcoord-ev--compromisso` / `.agcoord-ev--m365` (Outlook: fundo `#464775`, faixa `#7B83EB`, texto branco).
- `.agcoord-ev--dia-todo`: fundo de coluna `#7c3aed1a`.

Gradientes antigos `.table-hor2-evento-det.desmarcado` (`#FF9573` → `#FF6B52`) pertencem à grade legado, **não** à agenda 202 atual (FullCalendar `.agcoord-cal`).

---

## 5. Faixa de datas e grade de horários

### 5.1 Faixa de datas (`.timeline-strip`)

CSS principal + o que o print 02 confirma:

| Estado | Visual | Origem |
|---|---|---|
| Dia comum | `min-width: 52px`, padding `4px 8px`, sem borda, alinhado ao centro | CSS |
| Nome do dia (DOM, SEG…) | 0,6 rem, peso 600, letter-spacing 0,04 em, cor `#A8A9B0` | CSS (`--gray-400` no fallback) |
| Número | 1,1 rem, peso 700 | CSS |
| Mês (“nov”) | 9 px, lowercase, cinza | CSS |
| **Selecionado** (`is--active`) | fundo `#2267B8`, número branco, nome/mês brancos 70%, peso 700, raio `--radius-lg` 12 px, padding `6px 10px` | CSS + print 02 (o dia 17 ainda leva o rótulo “now”) |
| Hoje, se não estiver selecionado | `box-shadow: inset 0 0 0 2px #2267B8`, mesmo raio/padding | CSS |
| **Fim de semana** | número e nome em `#B77A03` (`--warning`) | **print 02** (8, 14, 15, 21, 22). Há um override CSS `.agcoord-page .timeline-strip__day.is--weekend:not(.is--active) { color: inherit; }` que **não aparece aplicado** nestes prints — seguir o print. |
| Feriado | número em `#CC1233`; o pontinho vermelho genérico do `:after` é desligado no `.agcoord-page` (`content: none`) | CSS |
| Dia com agenda (`is--ocupado`) | pontinho de 5 px embaixo, `#2267B8`; no dia ativo o pontinho vira branco | CSS + print (vários dias com ponto ou asterisco visual) |
| “Hoje” (botão à esquerda) | pílula, padding `6px 16px`, fundo `#F0F0F3`, texto `#5A5B63`, 0,8 rem / 600 | CSS |
| Setas | botão circular 28×28 px | CSS `.timeline-strip__nav button` |
| Faixa | `display: flex`, `overflow-x: auto`, `gap: 4px`, padding vertical 8 px, sem scrollbar visível | CSS |

### 5.2 Grade de horários

- Eixo vertical **das 08:00 às 23:00**, em **slots de 15 minutos** (confirmado pelo mapa e pelas linhas da grade). O print 04 (recorte rolado da grade) cobre 08:00–22:00; o mapa do profissional (print 10) chega a 21:00. Reservar até 23:00.
- Linha cheia na hora cheia, linha **tracejada** nos quartos (CSS `.fc-timegrid-slot-minor { border-top: 1px dashed #F0F0F3 }`; hora cheia `1px solid #E4E6EC`).
- Label da hora: Inter, peso 600, ≈ 0,85 rem, `tabular-nums`, cor `#46474E`, alinhada à direita (CSS `.fc-timegrid-slot-label-cushion` e `.agcoord-cal` padding `0 12px`).
- Fora do expediente: coluna com véu `#0000000b` (CSS `.fc-non-business` e `.is--off`).
- Indicador de “agora”: linha e seta **vermelhas** `#CC1233`, 2 px (CSS `.fc-timegrid-now-indicator-*`). Na Agenda Pessoal (002) ela é bem visível; na 202 depende do dia/hora visíveis.
- Cabeçalho da coluna do dia ativo (visão semana): faixa superior `inset 0 3px 0 #2267B8` e fundo `color-mix(11% da marca)` (CSS `.agcoord-cal.fc .fc-col-header-cell.is--active`).

**Altura do slot — não é fixa no viewport.**

O CSS declara `.agcoord-cal.fc .fc-timegrid-slot { height: 40px; }`. Na prática a grade **estica para preencher a altura útil** da janela, então o valor muda com a visão e com a altura da tela:

| Contexto (todos em 1920 de largura) | Slot de 15 min | Hora | Origem |
|---|---|---|---|
| CSS | 40 px | 160 px | `.agcoord-cal.fc .fc-timegrid-slot` |
| Visão semanal de um profissional, janela 1920×1072 | ≈ 46 px | ≈ **184 px** | print 11 / 19 / 20 |
| “Todos os Profissionais” (2 colunas) no mesmo viewport | ≈ 15–16 px | ≈ **61–64 px** | print 05 (a grade mostra ≈ 8 horas) |
| Recorte rolado só da grade (print 04, 1273×2776) | ≈ 46 px | ≈ 184 px | print 04 |

O valor “90–100 px por hora em 1920 px” do briefing **não se confirmou** nestes prints: a altura efetiva depende da visão e da altura útil. Para ficar idêntico, a grade deve **preencher o espaço restante** e manter a proporção 4 slots = 1 hora, não um px/hora chumbado.

---

## 6. Comportamentos

- **Clique no cartão** abre o menu flutuante de ações (não é um menu de botão direito). Prints 20 e 29. Itens, de cima para baixo:
  1. **Editar** (ícone lápis, texto azul);
  2. **Confirmar** (check; fica **desabilitado** / cinza quando já está confirmado ou quando o item é compromisso);
  3. **Desmarcar** (ícone de calendário com x);
  4. **Excluir** (ícone lixeira, texto vermelho).
- Para **compromisso**, Confirmar e Desmarcar ficam desabilitados (já documentado no mapeamento; no print 20 o Confirmar está cinza).
- **Editar** abre o modal **“Alterar Compromisso”** (prints 23 e 24). Sair por Fechar, sem salvar.
- **Botão “+”** abre o modal **“Novo Agendamento”** (prints 21 e 25), pré-preenchido com o profissional e o intervalo (ex.: “Ter, 17/11 · 10:00 – 10:30”). Sair por Fechar, sem criar.
- **Ícone com selo vermelho** abre a **lista de retornos** (print 22).
- **Ícone de corrente / link** (segundo círculo azul, print 03): “Gerar link público de agendamento”. O menu/modal deste botão não foi aberto nestes prints. Existe no CSS um bloco `.agenda-paciente` / `.public-btn` da página pública de agendamento (botão primário `#2267B8`, raio 6 px) — é a cara do destino do link, não da 202.
- **Modo Detalhado / Simplificado:** ver §2.3.
- **Grade 08:00–23:00**, slots de 15 min, altura elástica (§5.2).
- **Sobreposições lado a lado**, cada cartão com a própria faixa (§3).
- **Botão direito do mouse não tem menu próprio** (usar o menu de clique esquerdo).
- A faixa de datas, o Calendário e o “Hoje” só trocam o recorte visível; não alteram agendamentos.
- Linha do tempo / Calendário / Retornos são modos mutuamente exclusivos no grupo da esquerda; “+” e “link” são ações e permanecem visíveis.

O botão **+** (CSS `.btn-novo-agendamento`): círculo **36×36 px**, fundo `#2267B8`, ícone 20 px, sombra `0 2px 8px #2267b840`. Hover: `#1A4F8C`, sombra maior, `scale(1.08)`. O botão de link no print 03 tem o mesmo tamanho e a mesma cor — tratar como irmão visual.

---

## 7. Campos dos formulários

### 7.1 Novo Agendamento (botão “+”)

Prints 21 e 25. Modal branco, centrado, título “Novo Agendamento”, cantos bem arredondados.

| Elemento | Tipo | Obrigatório | Observação |
|---|---|---|---|
| Profissional | chip (avatar + nome) no cabeçalho | pré-preenchido | ex.: “Dr Fernando” |
| Data e horário | texto no cabeçalho, com ícone de info | pré-preenchido | ex.: “Ter, 17/11 · 10:00 – 10:30” |
| Pesquisar paciente | campo de busca, placeholder “Nome, código ou telefone”, ícone de lupa, label “PESQUISAR PACIENTE” | sim, para agendar paciente | |
| **Criar Compromisso** | botão (no print é **roxo**, não azul) | — | cria compromisso interno, sem paciente |
| **Paciente Novo** | botão outline | — | cadastro; **não usar** (somente leitura) |
| **Fechar** | botão outline | — | saída segura |

Os campos que aparecem **depois de escolher o paciente** (sala, tipo, convênio, observação, etc.) **não foram capturados**. É uma lacuna já registrada no `02-gestao-atendimentos.md`.

### 7.2 Alterar Compromisso (Editar, no caso de compromisso interno)

Prints 23 (aba Compromisso Profissional) e 24 (aba Observações). Cabeçalho: profissional + “dd/mm/aaaa · hh:mm – hh:mm”.

**Aba Compromisso Profissional**

| Campo | Tipo | Observação |
|---|---|---|
| Título do compromisso | texto | no print: “reunião de equipe” |
| Horário / Dia Todo | pílula exclusiva (Horário = azul ativo) | |
| Data | data `dd/mm/aaaa` | |
| Horário início e fim | `hh:mm` – `hh:mm` | o cabeçalho do print 23 mostra 08:00–09:00; o par de campos, neste print, aparece como 08:00 e 02:00 — conferir no produto se é só o recorte do print |
| Dentista | lista (dropdown) | |

**Aba Observações**

| Campo | Tipo | Observação |
|---|---|---|
| Informação complementar | texto longo (textarea) | placeholder: “Observações ou detalhes sobre o compromisso…” |

Botões do rodapé, nas duas abas: **Excluir** (outline vermelho, à esquerda), **Fechar**, **Salvar** (azul `#0F4A9A` / `--btn-primary-bg`). Sempre sair por Fechar.

### 7.3 Pesquisar Agendamentos (aba Filtrar → Pesquisar)

Print 09.

| Campo | Tipo | Opções / formato |
|---|---|---|
| Período | duas datas | `dd/mm/aaaa` |
| Nome do Paciente | texto | placeholder “Pesquisar Paciente” |
| Dentista | dropdown | |
| Convênio | dropdown | |
| Tipo de Atendimento | dropdown | |
| Opções | checkboxes | Compromissos; Confirmados; Desmarcados; Desmarcados s/ Reagendamento; Faltas; Faltas s/ Reagendamento; Reagendados; Atendidos; Pacientes Novos; Pendências; Particular |

---

## 8. CSS e variáveis prontos para copiar

Arquivo companheiro: `agenda-tokens.css` (nesta pasta). Abaixo, o bloco essencial + as regras que definem o cromo da 202. Trechos já existentes em `css/styles.css` — não reinventar nomes.

```css
:root {
  --brand-primary: #2267B8;
  --blue-500: #67AAF9;
  --blue-700: #0F4A9A;
  --success: #3BAC4D;
  --warning: #B77A03;
  --danger: #CC1233;
  --gray-100: #F8F8FB;
  --gray-200: #EAEDEF;
  --gray-300: #D9DADF;
  --gray-500: #8E909A;
  --gray-700: #5E6278;
  --evt-ink: #191A1E;
  --evt-ink-muted: #5E6278;
  --navbar-height: 70px;
  --aside-width: 265px;
  --radius-lg: 16px;
  --radius-pill: 9999px;

  /* preenchimentos MEDIDOS nos prints (não estão no styles.css) */
  --card-confirmado-bg: #EEEEEE;
  --card-atendido-bg: #C2E9D7;
  --card-falta-bg: #F8D8D5;
  --card-desmarcado-bg: #FCECBE;
  --card-bar-confirmado: #008000;
  --card-bar-desmarcado: #808080;
}

.fc .fc-event, .fc .fc-timegrid-event {
  border-radius: 4px !important;
  border: none !important;
  border-left: 4px solid var(--evt-accent-dark, rgba(0,0,0,.35)) !important;
  box-shadow: 0 1px 2px #0000000f;
  font-size: 11px;
  line-height: 1.2;
}
.fc .fc-event-time {
  font-weight: 600;
  font-size: 10px;
  font-variant-numeric: tabular-nums;
  color: var(--evt-ink-muted, #5E6278) !important;
}
.layout-default .btn-novo-agendamento {
  width: 36px; height: 36px; border-radius: 50%;
  background: #2267B8; color: #fff; border: none;
  box-shadow: 0 2px 8px #2267b840;
}
.layout-default .timeline-strip__day.is--active {
  background: #2267B8; color: #fff; font-weight: 700;
  border-radius: 12px; padding: 6px 10px;
}
.layout-default .timeline-strip__day.is--weekend { color: #B77A03; }
.agcoord-cal.fc .fc-timegrid-slot { height: 40px; } /* ponto de partida; a grade deve esticar */
.agcoord-cal.fc .fc-timegrid-col-events { margin-right: 14%; }

/* legenda — pontos (medidos = tokens) */
.agenda-legend__dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
.agenda-legend__swatch { width: 16px; height: 10px; border-radius: 2px; }
.agenda-legend__swatch--agendamento {
  background: linear-gradient(90deg, #2267b8, #1aa3a3 35%, #8b5cf6 68%, #e0a300);
}
.agenda-legend__swatch--compromisso { border-left-color: #8b5cf6; }
.agenda-legend__swatch--convenio { border-right: 3px solid #ffb0fa; }
```

Fonte: `font-family: Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif`. Títulos de ambiente: `"Museo 700", Inter, sans-serif`. Ícones: Material Symbols Outlined; Font Awesome 5 só nos ornamentos do cartão (recorrente / compromisso).

---

## 9. Checklist “para ficar idêntico”

- [ ] Barra superior 70 px, aside direito 265 px, trilho esquerdo estreito, fundo com a foto de layout (não cinza chapado).
- [ ] Título “Agendamentos” em Museo, corpo em Inter 14 px.
- [ ] Grupo do topo: pílula Linha do Tempo (azul `#2267B8` quando ativa) + Calendário + Retornos com selo vermelho + círculo “+” 36 px + círculo de link 36 px, ambos `#2267B8`.
- [ ] Faixa de datas rolável: dia ativo em pílula azul 12 px de raio; fins de semana em `#B77A03`; pontinho azul nos dias com agenda; “Hoje” em pílula cinza.
- [ ] Abas Por Profissional / Por Consultório / Fila de Espera / Filtrar, com sublinhado azul no item ativo.
- [ ] Lista de profissionais com avatar 34 px, especialidade 11 px, pontinho verde e contador em pílula.
- [ ] Toggle Detalhado / Simplificado no canto direito da grade, pílula azul no modo ativo.
- [ ] Grade 08:00–23:00, slots de 15 min, linha cheia na hora e tracejada no quarto; a grade **preenche a altura útil** (não cravar 90–100 px/hora).
- [ ] Cartão com raio 4 px, faixa esquerda 4–5 px, sombra curta; texto: nome + código, horário `(90min)`, telefone.
- [ ] Cores de **preenchimento** medidas: Confirmado `#EEEEEE`, Atendido `#C2E9D7`, Falta `#F8D8D5`, Desmarcado `#FCECBE`; faixa `#008000` (confirmado/atendido/falta) ou `#808080` (desmarcado). **Não** usar o azul sólido `#2267B8` como fundo do cartão detalhado.
- [ ] Legenda com degradê de tipo, compromisso listrado + roxo `#8B5CF6`, convênio com faixa direita `#FFB0FA`, e os cinco pontos de status nos tokens (§4.1) — mesmo que diferam do preenchimento.
- [ ] Compromisso com borda tracejada roxa, título em itálico, sem paciente.
- [ ] Sobreposição lado a lado, cada um com a própria faixa; margem direita da coluna ≈ 14%.
- [ ] Clique esquerdo no cartão → menu Editar / Confirmar / Desmarcar / Excluir (Confirmar cinza quando já confirmado ou for compromisso). Sem menu de botão direito.
- [ ] “+” abre Novo Agendamento com busca de paciente e botão roxo “Criar Compromisso”.
- [ ] Editar abre Alterar Compromisso com as duas abas e os três botões Excluir / Fechar / Salvar.
- [ ] Selo de retornos abre a lista de pendentes, com datas à esquerda.
- [ ] Mapa de disponibilidade em blocos de 15 min, células azuis com a **contagem**, branco = vazio / fora do expediente.
- [ ] Fila de Espera com estado vazio “Ninguém nessa Fila de Espera”.
- [ ] Filtrar com barras de resumo, lista por horário e o formulário de pesquisa com as 11 opções.

---

## 10. Lacunas

- Preenchimento dos cartões **não está no CSS**; foi medido nos prints. O JS que seta `--evt-tint` / classes de status não faz parte deste pacote.
- Divergência legenda × cartão (Atendido azul vs. menta; Falta dourado vs. salmão; Cancelado vermelho vs. creme) — copiar os dois lados.
- Sem close-up de um cartão **só Pendente** (sem faixa verde).
- Campos do Novo Agendamento **depois de escolher o paciente**: não capturados.
- Modal/fluxo do botão “Gerar link público de agendamento”: só o botão foi fotografado.
- Aba Emails, cadastro de retorno e outros itens de fora da 202 continuam fora deste pacote.
- Administração, Estoque e Financeiro continuam de fora (pedido do Luiz).
- Agenda Pessoal **002** (prints 32 e 33) é outro componente (`.AgendaPessoal`, FullCalendar Dia/Semana/Mês, horas desde 00:00, linha vermelha de “agora”). Não é a 202; vai no pacote só como referência de cromo.
- Print 23: divergência aparente entre o horário do cabeçalho (08:00–09:00) e o par de campos.

---

## 11. Índice dos prints

Todos em `visual-exato/agenda/` (versão borrada) e, com o mesmo nome, em `mapeamento/prints/_com-dados-pessoais/agenda/` (original).

| Arquivo | Conteúdo |
|---|---|
| 01-visao-geral-detalhado.png | 202, Todos os Profissionais, modo Detalhado, dia 17/11 |
| 02-barra-datas-zoom.png | Faixa de datas em close (sem PII; original) |
| 03-botoes-topo-zoom.png | Linha do Tempo, calendário, selo 25, +, link (sem PII; original) |
| 04-grade-horarios.png | Recorte rolado da grade 08:00–22:00 |
| 05-simplificado.png | Mesma visão do 01, modo Simplificado |
| 06-por-consultorio.png | Aba Por Consultório → Mapa Disponibilidade das salas |
| 07-fila-espera.png | Fila de Espera, estado vazio |
| 08-filtrar-resumo.png | Filtrar, “Aguardando Para Hoje”, barras e lista |
| 09-filtrar-formulario.png | Formulário Pesquisar Agendamentos |
| 10-mapa-disponibilidade.png | Mapa Disponibilidade por profissional (08:00–21:00) |
| 11-semana-profissional.png | Semana de um profissional, Detalhado |
| 12-calendario-meses.png | Modo Calendário (4 meses) + semana embaixo |
| 13-grade-rolagem.png | Semana de um profissional, grade inteira rolada (recorte alto) |
| 14-legenda.png | Legenda completa em close (sem PII; original) |
| 15-card-falta.png | Close do cartão Falta (salmão + faixa verde) |
| 16-card-confirmado.png | Close do cartão Confirmado (cinza `#EEEEEE` + faixa verde) |
| 17-card-atendido-sobreposto.png | Dois cartões Atendido sobrepostos (menta + faixa verde) |
| 18-card-desmarcado.png | Recorte Desmarcado (creme `#FCECBE` + faixa cinza) |
| 19-tooltip.png | Tooltip sobre cartão (status, horário, procedimento) |
| 20-menu-acoes-card.png | Menu Editar / Confirmar / Desmarcar / Excluir |
| 21-novo-agendamento.png | Modal Novo Agendamento |
| 22-lista-retornos-selo.png | Lista de retornos (selo 25) |
| 23-modal-alterar-compromisso-1.png | Alterar Compromisso, aba Compromisso Profissional |
| 24-modal-alterar-compromisso-2.png | Alterar Compromisso, aba Observações |
| 25-modal-novo-agendamento-existente.png | Outro ângulo do Novo Agendamento |
| 26-fila-espera-existente.png | Fila de Espera (captura anterior) |
| 27-mapa-disponibilidade-existente.png | Mapa por profissional (captura anterior) |
| 28-mapa-por-consultorio-hoje-existente.png | Mapa por consultório (captura anterior) |
| 29-menu-contexto-agendamento-existente.png | Menu de ações (captura anterior) |
| 30-por-consultorio-existente.png | Linha do tempo por consultório (captura anterior) |
| 31-erro-criar-compromisso.png | Erro EE307C4A (histórico; não reproduzir) |
| 32-agenda-pessoal-002-semana.png | 002 Agenda Pessoal, semana (referência) |
| 33-agenda-pessoal-002-mes.png | 002 Agenda Pessoal, mês (referência) |
| 34-agenda-semanal-profissional-existente.png | Semana de um profissional (captura anterior) |
| 35-filtrar-aguardando-hoje-existente.png | Filtrar (captura anterior) |
| 36-todos-profissionais-hoje-existente.png | Todos os Profissionais (captura anterior) |
| ve-agenda-dia.png | Print de visual-exato anterior (dia) |
| ve-agenda-semana.png | Idem, semana |
| ve-agenda-simplificado.png | Idem, simplificado |
| ve-agenda-calendario-meses.png | Idem, calendário |
| agenda-tokens.css | Variáveis e trechos prontos para copiar |
| AGENDA-ESPEC.md | Este documento |

O hash do print 10 no briefing estava um dígito curto (`…f295`); o arquivo real é `7738e928b6d8f296…`.
