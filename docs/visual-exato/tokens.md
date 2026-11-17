# Tokens visuais do Controle Odonto (CSS 074.166.36)

Valores extraídos de `css/styles.css` (tema claro / paleta azul padrão da clínica) e de `css/login.css` + `css/login.html`. Não são medições por pixel.

O HTML de login carrega no Google Fonts: **Inter 300, 400, 700 e 800** e **Raleway 400, 600, 700 e 800**. O CSS interno da aplicação usa Inter (com Open Sans em trechos antigos), **Museo 300/700** nos títulos e **Material Symbols Outlined** nos ícones de interface. Material Symbols e Inter/Raleway não vêm no CDN `cdn-core`; entram pelo Google Fonts no HTML.

## Comparação com as medições aproximadas

| Medição anterior | Valor no CSS | Resultado |
|---|---|---|
| Item de menu ativo `#2267B8` | `--blue-600` / `--main-color` / `--aside-nav-active-bg` = `#2267B8` | **Confirma** |
| Botão primário `#0F4A9A` | `--blue-700` / `--btn-primary-bg` = `#0F4A9A` | **Confirma** |
| Menu lateral, degradê `#0B244C` → `#173942` | Não existem como tokens. O fundo efetivo de `.layout-default #menu.aside__menu:before` é `--aside-bg`: três *radial-gradients* (azul `#1E64DC`, ciano `#0EA5E9`, verde-água `#3EBC9C`) sobre `linear-gradient(180deg, #041A38 0%, #0C1E3A 50%, #0D1525 100%)`. As medições eram o resultado visual dessa composição. Há ainda um fallback sólido `--aside-bg: #323B47` e `--aside-modules-bg: #1D3776`, ambos sobrescritos pelo degradê no mesmo `:root`. | **Corrige** a fórmula; a aparência medida era uma aproximação válida |
| Fundo da página `#F2F3F5` | O fundo oficial de `.layout-default body` é a imagem `images/layout-default-bg.jpg` (`cover`, canto inferior direito, `fixed`). Tokens de superfície: `--surface-primary: #ffffff`, `--surface-secondary: #f8f9fa`, `--surface-tertiary: #f0f1f3`, `--gray-100: #F8F8FB`. `#F2F3F5` aparece só como *fallback* local de `--gray-100` em um botão do Fluxo. | **Corrige**: o fundo não é um cinza chapado; a medição se aproxima de `--surface-tertiary` / do preenchimento da foto |

`--brand-primary` no tema azul padrão resolve para `#2267B8`. Outros temas (verde, roxo, rosa etc.) trocam essa variável e o degradê do menu.

## Fontes

| Família | Onde entra | Pesos / tamanho |
|---|---|---|
| **Inter** | `html, body` — fonte principal da aplicação | `font-family: Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif`; `font-size: 14px`; `color: #232323`. Pesos mais usados no CSS: **600** (322 ocorrências), **700** (258), **500** (109), **400** (81), **300** (16). Login carrega também 800. |
| **Museo 700** | Títulos (`h1`/`h2` de ambiente, nome do paciente no cabeçalho da ficha, título da toolbar da agenda `.AgendaPessoal .fc .fc-toolbar-title`) | `font-family: "Museo 700", Inter, sans-serif` (ou só Museo). Escala: `--h1: 3.2rem` … `--h5: 1.4rem` (título da agenda usa `--h5`). Arquivo: `css/museo/Museo700-Regular.woff`. |
| **Museo 300** | Títulos mais leves / variantes `.thin` em conjunto com Inter | `css/museo/Museo300-Regular.woff`. |
| **Open Sans** | Componentes antigos: `.thin h1–h6`, `.event-date`, `.fact-value` | `font-family: Open Sans, sans-serif`; em `.thin`, `font-weight: 300`. Poucas regras (3 no `styles.css`). |
| **Raleway** | Só na página de **login** (Google Fonts 400/600/700/800). Não aparece no `styles.css` da aplicação. | Marketing / tela de entrada. |
| **Material Symbols Outlined** | Ícones de UI (controles, abas, ações, menu) | `font-family: Material Symbols Outlined`; tamanhos típicos 16–20px; `font-weight: 300` nos `.list-controls`; `font-variation-settings: "FILL" 0 ou 1, "wght" 500, "GRAD" 0, "opsz" 18–33`. Carregada pelo Google Fonts no HTML interno (não há `@font-face` no CSS do CDN). |
| **Entypo Regular** | Ícone-fonte legado | `@font-face EntypoRegular` → `css/entypo/entypo-webfont.woff`. |
| **Font Awesome 5 Solid** | Ícones pontuais (pin, eventos da agenda, etc.) | `@font-face "Font Awesome 5"` weight 900 → `css/fonts/awesome/fa-solid-900.woff2`. |
| **Twemoji / Twemoji Country Flags** | Emojis e bandeiras | `css/fonts/TwemojiCountryFlags.woff2` (o Twemoji completo também é referenciado no CSS). |

Tamanhos mais frequentes no CSS (além da escala rem): 12px, 11px, 13px, **14px (corpo)**, 18px, 16px, 10px, 15px, 20px, `--xs` (usado com fallback `.8rem`), `--small` (`.9rem`), `--caption: .8rem`.

## Cores (tema claro, paleta azul)

Contagens no `styles.css`: `#2267B8` aparece **464** vezes; `#0F4A9A` **6** vezes (porque o botão usa a variável `--btn-primary-bg`).

```css
:root {
  /* marca / azul */
  --blue-100: #E8ECF4;
  --blue-200: #DBE5F9;
  --blue-300: #CCDDF6;
  --blue-400: #BBD4FF;
  --blue-500: #67AAF9;
  --blue-600: #2267B8;   /* main-color, link, item ativo do menu */
  --blue-700: #0F4A9A;   /* botão primário, blue-main */
  --blue-800: #092A56;
  --blue-900: #041A38;   /* rodapé do aside */

  --brand-100: var(--blue-100);
  --brand-600: var(--blue-600);
  --brand-700: var(--blue-700);
  --main-color: var(--blue-600);
  --main-color-100: var(--blue-500);
  --link-color: var(--blue-600);
  --btn-primary-bg: var(--blue-700);
  --btn-primary-bg-hover: var(--blue-600);
  --btn-secondary-bg: var(--blue-800);
  --btn-secondary-bg-hover: var(--blue-700);
  --btn-secondary-text: var(--blue-300);
  --aside-nav-active-bg: var(--link-color); /* #2267B8 */
  --nav-link-color: var(--blue-200);
  --nav-link-color-hover: var(--blue-700);
  --nav-link-color-active: #297CDE; /* texto ativo em alguns navs; o fundo ativo do aside é #2267B8 */
  --aside-link-color: var(--blue-400);
  --aside-link-color-hover: var(--blue-200);
  --aside-modules-bg: #1D3776;
  --aside-footer-bg: var(--blue-900);
  --aside-footer-border: var(--blue-600);
  --user-nav-header-bg: var(--blue-700);

  /* fundo do menu lateral (valor efetivo, depois do override no :root) */
  --aside-bg:
    radial-gradient(ellipse 350px 500px at 50% 5%, rgba(30,100,220,.4) 0%, transparent 65%),
    radial-gradient(ellipse 300px 400px at 30% 55%, rgba(14,165,233,.3) 0%, transparent 65%),
    radial-gradient(ellipse 280px 350px at 60% 90%, rgba(62,188,156,.25) 0%, transparent 65%),
    linear-gradient(180deg, #041A38 0%, #0C1E3A 50%, #0D1525 100%);

  /* cinzas / texto / superfície */
  --gray-100: #F8F8FB;
  --gray-200: #EAEDEF;
  --gray-300: #D9DADF;
  --gray-400: #BCBDC2;
  --gray-500: #8E909A;
  --gray-600: #7C7F8D;
  --gray-700: #5E6278;
  --gray-800: #242528; /* declarado duas vezes no :root (#36373A e depois #242528) */
  --gray-900: #191A1E;
  --surface-primary: #ffffff;
  --surface-secondary: #f8f9fa;
  --surface-tertiary: #f0f1f3;
  --surface-overlay: rgba(0, 0, 0, .5);
  --text-primary: var(--gray-900);
  --text-secondary: var(--gray-700);
  --text-tertiary: var(--gray-500);
  --text-inverse: #ffffff;

  /* status */
  --danger: #CC1233;
  --danger-100: #FF3A5E;
  --success: #3BAC4D;
  --success-100: #74E586;
  --warning: #B77A03;
  --warning-100: #FFA800; /* botão warning e atenção */
  --warning-200: #FFDD9C;

  /* layout */
  --navbar-height: 70px;
  --aside-width: 265px;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --radius-xl: 24px;
  --radius-pill: 9999px;
  --gap1: 4px; --gap2: 8px; --gap3: 12px; --gap4: 16px;
  --gap5: 20px; --gap6: 24px; --gap7: 28px; --gap8: 32px; --gap9: 36px;
  --p: 1rem;
  --h1: 3.2rem; --h2: 2.8rem; --h3: 2.4rem;
  --h4: 1.8rem; --h5: 1.4rem; --h6: 1.2rem;
  --small: .9rem;
  --caption: .8rem;
  --shadow-100: 0px 10px 30px rgba(34, 85, 82, .05);
  --shadow-200: 0px 4px 30px rgba(34, 36, 85, .07);
  --shadow-300: 0 0 50px rgba(82, 63, 105, .15);
  --menu-shadow: 0 0px 10px rgb(0, 0, 0, .2);
  --border-subtle: 1px solid rgba(0, 0, 0, .08);
  --border-default: 1px solid var(--gray-300);
  --border-focus: 2px solid var(--main-color);
  --transition-fast: .15s cubic-bezier(.16, 1, .3, 1);
}
```

## Componentes (regras principais)

**Menu lateral** (`#menu.aside__menu`): largura `--aside-width: 265px`, `position: fixed; right: 0; top: 0; bottom: 70px`. O `:before` pinta `--aside-bg`. Item ativo: fundo `--aside-nav-active-bg` (`#2267B8`), texto claro. Hover dos links: `--aside-link-color-hover`. Rodapé (Consumos / usuário): `--aside-footer-bg` (`#041A38`), altura visual alinhada a `--navbar-height: 70px`.

**Botões** (`.layout-default .btn.btn-primary` e variantes):

- Primário: fundo e borda `1.5px` em `--btn-primary-bg` (`#0F4A9A`), texto branco, `border-radius: var(--radius-sm)` (6px). Hover: `--btn-primary-bg-hover` (`#2267B8`) e `box-shadow: 0 4px 16px var(--brand-glow, rgba(34,103,184,.3))`.
- Sucesso: `--success` (`#3BAC4D`); hover `#2f9340`.
- Perigo: `--danger` (`#CC1233`); hover `#a80f2a`.
- Alerta: `--warning-100` (`#FFA800`), texto `#1a1a1a`.
- Default / secundário: fundo claro, no hover borda e texto `--main-color`.
- Há também `.bt.bt-primary` e `.button > .button-icon` (ícone à esquerda no azul primário, raio `--radius-sm` só no lado do ícone).

**Agenda (status / chrome):** cabeçalhos do FullCalendar em Inter, hoje em `--brand-primary` (`#2267B8`); eventos do month/daygrid `background: #2267B8; color: #fff`; labels de horário `font-weight: 700; font-size: 1.15rem; color: var(--gray-700)`. Sábado/domingo e slots indisponíveis usam listras em `--gray-100`.

**Cards / abas:** superfície branca, raio 6–16px (`--radius-sm` a `--radius-lg`), sombra `--shadow-100` / `--shadow-200`. Abas e pílulas usam `--radius-md` ou `--radius-pill`.

**Modo escuro** (`html.dark-mode`): inverte a escala de cinza e as superfícies (`--surface-primary: #141518`, texto `#e4e4e7`). Perigo/sucesso/alerta passam para a paleta mais saturada (`#ef4444`, `#22c55e`, `#f59e0b`). A marca azul continua a mesma.

## Ícones e assets baixados

Pasta `css/`, relativos ao CDN `https://cdn-core.aplicativo.net/074.166.36/`:

- Logos: `images/logo-controleodonto-white.svg`, `images/logo-aplicativo-white.png`, `logos/head-logo-co.png`, `logos/head-logo-app.png`, favicon `images/controleodonto_32x32_1.png`, `images/selo-iso2.png`
- Fundo da página: `images/layout-default-bg.jpg`
- Sprites: `img/sprites.png`, `img/textures/grid.png`, `img/textures/scratches.png`, `theme-ui/images/ui-icons_222222_256x240.png`
- Fontes de ícone: Entypo, Font Awesome 5 Solid, Twemoji Country Flags, Museo 300 e 700

Não baixados (o CDN respondeu 403): `css/images/icons/menu.png`, `css/images/icons/sprite.png` e os PNG avulsos `iconOk16.png`, `iconCalendar16.png`, `iconPaciente16.png` etc. Os ícones da interface atual são principalmente Material Symbols Outlined + Font Awesome, não esses PNG antigos.

O `styles.css` é um bundle: **não há `@import`**. Todas as regras estão no próprio arquivo (1,56 MB).
