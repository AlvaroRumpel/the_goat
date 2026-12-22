# Asfalto, etapas 0 e 1: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o jogo inteiro passa do jornal bege para a quadra de asfalto, e as telas de draft das lendas e de arquétipo são refeitas com bonecos desenhados a giz.

**Architecture:** variáveis de cor novas, por papel, substituem as antigas em CSS e TSX, com um teste que impede a volta. Um módulo puro (`rig.ts`) gera o desenho dos bonecos e um componente fino o mostra. Os gestos de animação são classes CSS controladas por `data-motion` no `<html>`; só a poeira usa canvas.

**Tech Stack:** Vite, React 19, TypeScript, CSS puro, vitest, Playwright (já instalado, com Chromium).

**Spec:** [`docs/superpowers/specs/2026-12-22-visual-asfalto-design.md`](../specs/2026-12-22-visual-asfalto-design.md). Referência visual e código do mockup: `docs/design-handoff/asfalto/`.

## Global Constraints

- `src/engine/` não muda. Sem mudança em RNG, save (`thegoat:v7`) ou `Phase`.
- Nenhuma dependência nova.
- Todo texto visível em `pt.json` e `en.json`, com as mesmas chaves. Sem travessão.
- Sem foto, logo ou retrato. Camisa de lenda não tem número.
- Um botão laranja por tela. Azul-claro só no adversário. Erro e perda: contorno e ✕, nunca cor própria.
- Rubik Spray Paint: só título, nome de lenda, arquétipo, desfecho e um número de destaque por tela; mínimo 28 px. Nome digitado pelo jogador nunca usa spray.
- Texto corrido a partir de 16 px, rótulo a partir de 13 px. Contraste 4,5 em texto, 3 em título e controle.
- Movimento: desenhar até 0,9 s, pichar 0,5 s, riscar 0,35 s, poeira até 1,2 s e 60 grãos. Nada bloqueia toque.
- Animação ligada por padrão, mesmo com `prefers-reduced-motion`. A chave não toca em `useMotion.ts` nem `usePlayReveal.ts`.
- Classes que o e2e usa ficam: `btn--ink`, `btn--primary`, `btn--outline`, `btn--outline-red`, `strip`, `modal-veil`, `topbar__link`, `game-*`, `moment-card`, `chip`, `mono-label`, `headline`, `home-footer`, `verdict-screen`, `verdict-layer--1`, `data-testid="attr-row"`.
- JS + CSS: no máximo 25 KB comprimidos a mais que o commit `712b91d`, somadas todas as etapas da spec.
- Antes de cada commit: `npm test` e `npx tsc -p tsconfig.app.json --noEmit`.
- Não publicar no ar. Deploy é do dono.

## Review Focus

1. Carreira salva antes da mudança, aberta depois: retoma na mesma fase, com tudo legível (Tarefa 8, passo do e2e com save).
2. `localStorage` bloqueado (aba anônima restrita): o jogo abre com animação ligada, sem erro (Tarefa 3).
3. Nome de lenda longo ou com sinal (Giannis Antetokounmpo, Shaquille O'Neal, Kareem Abdul-Jabbar): cabe em 360 px e tem todas as letras no spray (Tarefas 1 e 9).
4. Fonte do Google bloqueada ou lenta: título aparece em Barlow/Impact, sem empurrar o botão (Tarefa 9).
5. Toque duplo em "Roubar", ou toque durante o X e o desenho da próxima lenda: rouba uma vez só e a lenda nova não é roubada por engano (Tarefa 9).

## Arquivos

| Arquivo | Papel |
|---|---|
| `src/styles/tokens.css` | cores e fontes por papel |
| `src/styles/asfalto.css` (novo) | grão, luz, cartão de giz, marcas de certo e errado, gestos |
| `src/ui/figure/rig.ts` (novo) | poses, épocas e desenho em SVG; puro |
| `src/ui/figure/look.ts` (novo) | lenda ou build → pose, época, variações; puro |
| `src/ui/figure/Figure.tsx` (novo) | componente |
| `src/ui/motion.ts` (novo) | chave liga/desliga |
| `src/ui/components/Dust.tsx` (novo) | poeira em canvas |
| `src/ui/components/MotionToggle.tsx` (novo) | chave no Início e no painel |
| `src/ui/draftView.ts` (novo) | contas de exibição do draft e do arquétipo; puro |
| `src/ui/screens/DraftDone.tsx` (novo) | arquétipo, separado de `AttrDraft.tsx` |
| `tests/theme.test.ts`, `tests/ui/{rig,look,motion,draftView}.test.ts` (novos) | |
| `tests/shots.mjs` (novo) | capturas nos tamanhos da spec |

---

## Etapa 0: base

### Tarefa 1: cores, fontes e o teste que as protege

**Files:** Modify `src/styles/tokens.css`, `src/styles/base.css:2`, `src/styles/pages.css:2`. Create `tests/theme.test.ts`.

**Interfaces — Produces:** `--bg --surface --surface-2 --text --text-dim --line --line-soft --accent --on-accent --accent-soft --rival --lamp --ad-h`, `--title` (`'Rubik Spray Paint', 'Barlow Condensed', Impact, sans-serif`), `--ui` (`'Barlow Condensed', 'Arial Narrow', sans-serif`), `--read` (`'Barlow', Arial, sans-serif`). As antigas continuam até a Tarefa 7.

- [ ] **Passo 1: teste que falha.** Em `tests/theme.test.ts`, ler `tokens.css` com `readFileSync`, extrair `--nome: #hex` e calcular contraste WCAG:

```ts
const PARES: [string, string, number][] = [
  ['text', 'bg', 4.5], ['text', 'surface', 4.5], ['text', 'surface-2', 4.5],
  ['text-dim', 'bg', 4.5], ['text-dim', 'surface', 4.5], ['text-dim', 'surface-2', 4.5],
  ['accent', 'bg', 4.5], ['accent', 'surface', 4.5], ['accent-soft', 'surface-2', 4.5],
  ['rival', 'bg', 4.5], ['on-accent', 'accent', 4.5], ['on-accent', 'text', 4.5], ['line', 'bg', 3], ['line', 'surface', 3],
]
test.each(PARES)('%s sobre %s passa de %d', (a, b, min) => expect(contraste(cor[a], cor[b])).toBeGreaterThanOrEqual(min))
```

E o teste das letras do spray, que lê o parâmetro `text=` do `@import` de `base.css`:

```ts
test('o spray tem todas as letras dos títulos', () => {
  const titulos = [...PLAYERS.map(p => p.name), ...[pt, en].flatMap(d => Object.entries(d)
    .filter(([k]) => /^(home\.title|archetype\.name\.|result\.headline\.|tier\.|slot\.|nbadraft\.pickOrd)/.test(k)).map(([, v]) => v))]
  const faltam = new Set([...titulos.join('').toUpperCase().replace(/🐐|\{n\}/gi, '')].filter(c => !letras.has(c)))
  expect([...faltam]).toEqual([])
})
```

- [ ] **Passo 2:** `npx vitest run --project unit tests/theme.test.ts` → falha.
- [ ] **Passo 3:** acrescentar as cores com os valores exatos da tabela §5.1 da spec. Trocar os `@import` de fonte: `base.css` pede Barlow Condensed 500/600/700 e, em import separado, Rubik Spray Paint com `&text=` (maiúsculas, acentos do português, dígitos, espaço, `ª ' . -`) e `&display=swap`; `pages.css` pede também Barlow 400/600. Manter as famílias antigas no import até a Tarefa 7.
- [ ] **Passo 4:** rodar de novo → passa. **Passo 5:** commit `feat(visual): cores e fontes da Asfalto`.

### Tarefa 2: bonecos

**Files:** Create `src/ui/figure/rig.ts`, `look.ts`, `Figure.tsx`, `tests/ui/rig.test.ts`, `tests/ui/look.test.ts`. Modify `src/lab.tsx`.

**Interfaces — Produces:**
```ts
// rig.ts
export type Pose = 'finishing'|'handles'|'three'|'physical'|'defense'|'guard'|'passing'|'rebounding'|'clutch'
export interface FigureSpec { pose: Pose; era: Era; side: 'you'|'rival'; num?: number; bulk?: number; band?: boolean; sleeve?: boolean; wrist?: boolean; hair?: 0|1|2; flip?: boolean; back?: boolean; ball?: boolean }
export const POSES: Record<Pose, PoseData>
export function figureSvg(spec: FigureSpec): string        // conteúdo interno do <svg viewBox="0 0 400 540">
// look.ts
export function topSlot(attrs: Record<SlotId, number>): SlotId   // empate: SLOT_ORDER
export function legendLook(p: Player, hidden?: boolean): FigureSpec   // hidden (Modo GOAT) → pose 'guard'
export function playerLook(b: Build, num: number | null): FigureSpec  // era '2020s', side 'you'
// Figure.tsx
export function Figure(props: { spec: FigureSpec; className?: string; draw?: boolean }): JSX.Element  // aria-hidden
```

- [ ] **Passo 1: testes que falham.**
```ts
test.each(TODAS_AS_POSES.flatMap(p => ERAS.map(e => [p, e] as const)))('%s/%s desenha sem NaN', (pose, era) => {
  const svg = figureSvg({ pose, era, side: 'you', num: 8 })
  expect(svg).not.toMatch(/NaN|undefined/); expect(svg).toContain('pathLength="1"')
})
test('sem num não há texto', () => expect(figureSvg({ pose: 'three', era: '90s', side: 'you' })).not.toContain('<text'))
test('dois bonecos na mesma página não repetem id', () => { /* extrair id="..." de duas chamadas; interseção vazia */ })
// look
test('empate segue SLOT_ORDER', () => expect(topSlot(todos(80))).toBe('three'))
test('lenda não tem número', () => expect(PLAYERS.every(p => legendLook(p).num === undefined)).toBe(true))
test('mesma lenda, mesmo visual', () => expect(legendLook(PLAYERS[0])).toEqual(legendLook(PLAYERS[0])))
test('Modo GOAT não entrega o atributo', () => expect(new Set(PLAYERS.map(p => legendLook(p, true).pose))).toEqual(new Set(['guard'])))
test('variedade', () => expect(new Set(PLAYERS.map(p => JSON.stringify(legendLook(p)))).size).toBeGreaterThanOrEqual(150))
```
- [ ] **Passo 2:** rodar → falha.
- [ ] **Passo 3:** portar `docs/design-handoff/asfalto/rig.js` só no modo giz (`pal.risco`): corpo `#26292E`, cabelo `#0E0F11`, contorno `--text`, uniforme `--accent` ou só contorno em `--rival`. `hook` vira `physical`, `guarda` vira `guard`. Cores por variável CSS, não por hex. Criar as poses `passing` (passe de peito, braços à frente), `rebounding` (salto, duas mãos na bola acima da cabeça) e `clutch` (arremesso caindo para trás), no mesmo formato de `POSES`; e as épocas `50s` (calção curto com cinto, meia alta, cabelo curto), `90s` (calção largo até o joelho, cabeça raspada ou corte reto) e `2020s` (calção acima do joelho, manga, cabelo em tranças ou degradê). `id` por `useId`, passado como argumento opcional a `figureSvg`.
- [ ] **Passo 4:** `look.ts`: hash do `id` em uma linha (`h = (h * 31 + c) >>> 0`); o motor não muda. Bits do hash escolhem `flip`, `band`, `sleeve`, `wrist`, `hair`; `bulk = 0.9 + (physical − 40) / 59 × 0.25`. Manga só de 2000 em diante.
- [ ] **Passo 5:** rodar → passa.
- [ ] **Passo 6:** `lab.html?figuras` mostra a folha: 9 poses × 8 épocas em peças de 130 px, mais 24 lendas de `PLAYERS` com nome, mais uma de adversário e uma de costas.
- [ ] **Passo 7:** commit `feat(visual): bonecos a giz`.
- [ ] **Passo 8: PARADA. O dono vê a folha e aprova.** As Tarefas 3 a 8 podem seguir enquanto isso; a 9 e a 10 não começam sem o sim.

### Tarefa 3: chave de animação, gestos e poeira

**Files:** Create `src/ui/motion.ts`, `src/styles/asfalto.css`, `src/ui/components/Dust.tsx`, `src/ui/components/MotionToggle.tsx`, `tests/ui/motion.test.ts`. Modify `src/main.tsx`, `src/lab.tsx`, `Home.tsx`, `Hub.tsx`, `base.css`, `mg-*.css`, `minigames.css`, `pt.json`, `en.json`.

**Interfaces — Produces:**
```ts
// motion.ts — chave localStorage 'thegoat:motion', valores '1' | '0'
export function motionOn(): boolean            // ausente ou storage bloqueado → true
export function setMotion(on: boolean): void   // grava e aplica
export function applyMotion(): void            // <html data-motion="on|off">; chamada em main.tsx antes do render
// Dust.tsx
export interface DustHandle { burst(x: number, y: number, n?: number): void }  // n limitado a 60; px relativos ao pai
export const Dust: ForwardRefExoticComponent<{ idle?: boolean } & RefAttributes<DustHandle>>
```
Classes em `asfalto.css`: `.g-draw` (nos `path` com `pathLength=1`, atraso por `--i`), `.g-spray`, `.g-strike`, `.g-skip` no pai leva tudo ao quadro final.

- [ ] **Passo 1: testes que falham** (com `localStorage` falso no `globalThis`): sem valor → `true`; `'0'` → `false`; `getItem` que lança → `true`; `setItem` que lança não propaga.
- [ ] **Passo 2:** rodar → falha. **Passo 3:** implementar `motion.ts` → passa.
- [ ] **Passo 4:** gestos em CSS. Trocar todo `@media (prefers-reduced-motion: reduce)` de `base.css`, `minigames.css`, `mg-*.css` por `:root[data-motion="off"]`. `pages.css` mantém a media query (as páginas de texto não têm a chave).
- [ ] **Passo 5:** `Dust`: um canvas com `pointer-events:none`; `requestAnimationFrame` só enquanto há grão; `idle` mantém até 14 grãos no início e para com `document.hidden`; com `motionOn()` falso, `burst` não faz nada. Partir da classe `FX` de `docs/design-handoff/asfalto/app.js:27`.
- [ ] **Passo 6:** `MotionToggle` com `settings.motion` (`Animações` / `Animations`) e os `settings.on/off` atuais, `aria-pressed`, no Início (sempre visível) e no painel de carreira, junto do cronômetro.
- [ ] **Passo 7:** testes e `tsc` → passam. Commit `feat(visual): gestos de giz, poeira e chave de animações`.

### Tarefa 4: base.css e componentes comuns

**Files:** Modify `src/styles/base.css`, `src/styles/asfalto.css`, `Icon.tsx`, `Crest.tsx`, `CareerBar.tsx`, `OfferCard.tsx`, `StatLine.tsx`, `LeaguePanels.tsx`, `ClutchTimer.tsx`, `ErrorBoundary.tsx`.

Conversão: tabela "Hoje / Passa a ser" da §5.1. Decisões que ela não fecha:

| Classe | Fica |
|---|---|
| `body` | grão em `data:` SVG repetido de 120 px + `radial-gradient` da luz no alto à direita |
| `.btn--ink`, `.btn--primary` | laranja, texto `--on-accent`, 56 px, 700 22px, raio irregular da spec |
| `.btn--quiet` (nova, junto de `btn--ink`) | contorno de giz |
| `.btn--outline`, `.btn--outline-red` | contorno de giz de 3 px, iguais entre si |
| `.btn:disabled` | contorno tracejado `--line`, texto `--text-dim`, sem `opacity` |
| `.strip--ink` | `--surface` |
| `.strip--red` | fundo de giz, texto `--on-accent`; define `--crest`, `--crest-ink`, `--cut` para brasão e ícone não sumirem |
| `.headline` | `--ui` 700. `.headline--red` e `.headline--spray` (nova) usam `--title` em laranja |
| `.mono-label`, `.mono`, `.hint` | `--ui` 600, 13 px ou mais, `--text-dim`, sem maiúscula e sem espaçamento largo; números com `tabular-nums` |
| `.bar__fill--bad` | transparente com contorno de giz de 2 px |
| `.mark--ok` / `.mark--bad` (novas) | cheio de giz / só contorno, com `✕ ` antes |
| `.game-option` | borda esquerda de giz: 2, 4 e 6 px para seguro, ousado e temerário |
| `.game-banner--bad`, `.evline--bad` | contorno e `✕ ` |
| `.verdict-screen` | `--bg`; nível em `--title` laranja; quadros em `--surface` |
| `.retire-screen` | `--bg`, título em `--ui` |
| `.modal-veil` | `rgb(0 0 0 / .7)`; `.crossroads-card` vira cartão de giz |
| `:focus-visible` | `--accent-soft` |

Ícones e brasões mudam só de cor: vão do ícone `var(--cut, var(--bg))`; escudo `var(--crest, var(--text))`, desenho `var(--crest-ink, var(--bg))`. `tone="red"` passa a `tone="accent"`.

- [ ] **Passo 1:** converter. **Passo 2:** `npm test` e `tsc` passam. **Passo 3:** `npm run dev` e olhar Início, balanço e painel em 390×844. **Passo 4:** commit `feat(visual): base e componentes no asfalto`.

### Tarefa 5: cores dentro das telas

**Files:** Modify todos os `src/ui/screens/*.tsx`.

- [ ] **Passo 1:** trocar cada `var(--antiga)` em `style` pela nova, pela tabela da §5.1. Acerto e erro usam `.mark--ok` / `.mark--bad`: decisões em `GameResult.tsx`, momentos em `Game.tsx`, jogos em `SeasonAdvance.tsx` e `SeasonResult.tsx`.
- [ ] **Passo 2:** `fontSize` abaixo de 13 em rótulo vai a 13; abaixo de 16 em parágrafo vai a 16. `fontFamily` no inline sai.
- [ ] **Passo 3:** um laranja por tela. Em `Home.tsx`, com carreira salva, "Retomar" recebe `btn btn--primary` e "Nova carreira" recebe `btn btn--ink btn--quiet`. "Retomar" mantém `topbar__link` se o e2e ainda procurar por ela.
- [ ] **Passo 4:** `npm test`, `tsc`, commit `feat(visual): telas no asfalto`.

### Tarefa 6: minigames, páginas de texto e cartão

**Files:** Modify `minigames.css`, `mg-*.css`, `Court.tsx`, `Playbook.tsx`, `Shot.tsx`, `Defense.tsx`, `FreeThrows.tsx`, `Minigame.tsx`, `lab.css`, `pages.css`, `index.html`, `public/manifest.webmanifest`, `share.ts`.

- [ ] **Passo 1:** minigames só trocam de cor: você e companheiros `--accent`, adversário `--rival`, linhas e rede `--text`, madeira vira `--bg`. Vista e disposição não mudam (isso é a etapa 3).
- [ ] **Passo 2:** `pages.css`: títulos em `--title` laranja, parágrafo em `--read` 17 px, link `--accent-soft` sublinhado, CTA laranja. Estilo da seção fixa e do link de pular em `index.html` com os mesmos papéis.
- [ ] **Passo 3:** `theme-color` das páginas e `theme_color`/`background_color` do manifesto: `#1C1E22`. Conferir com `grep -rn A8231C *.html en public/*.webmanifest` → vazio.
- [ ] **Passo 4:** `share.ts`: constantes de cor e fontes da Asfalto (o canvas pede `Barlow Condensed`; nível em `Rubik Spray Paint`). Nível sem 🐐 na imagem. Disposição igual.
- [ ] **Passo 5:** `npm test`, `tsc`, `npm run build`, commit `feat(visual): minigames, páginas e cartão no asfalto`.

### Tarefa 7: textos fora do maiúsculo e fim das cores antigas

**Files:** Modify `pt.json`, `en.json`, `tokens.css`, `base.css`, `pages.css`, `tests/theme.test.ts`, `tests/i18n.test.ts`, `docs/DESIGN.md`.

- [ ] **Passo 1: testes que falham.**
```ts
// i18n
const SIGLA = /\b(PTS|REB|AST|PPG|RPG|APG|MVP|DPOY|ROY|MIP|FMVP|GOAT|THE GOAT|NBA|OVR|PT|EN|ESC|HUD|WASD|RETA)\b/g
test.each([['pt', pt], ['en', en]])('%s: nenhuma frase toda em maiúsculas', (_l, d) => {
  const gritos = Object.entries(d).filter(([, v]) => { const s = v.replace(/\{\w+\}/g, '').replace(SIGLA, ''); return s === s.toUpperCase() && (s.match(/\p{L}/gu)?.length ?? 0) > 4 })
  expect(gritos).toEqual([])
})
// tema
test('cores antigas não voltam', () => { /* varrer src/**/*.{css,tsx,ts}, index.html: nenhum var(--paper|--ink|--red|--on-red|--on-ink|--accent-warm|--rule|--track|--dim|--body-dim|--sans|--black|--mono) */ })
test('sem cor solta', () => { /* hex só em tokens.css, share.ts, rig.ts, e nos fallbacks var(--x, #hex) de index.html */ })
```
- [ ] **Passo 2:** rodar → falha.
- [ ] **Passo 3:** passar as frases para texto normal, uma a uma, nas duas línguas, sem mudar o sentido. Nomes próprios e siglas ficam. "Retomar" perde a seta. Desfechos e arquétipos também viram texto normal; a caixa alta deles vem de `.headline--spray`. Trocar "ímãs vermelhos" / "red magnets" por "círculos laranja" / "orange circles". Apagar `home.edition` e o uso dela em `Home.tsx`.
- [ ] **Passo 4:** apagar cores e famílias antigas. Reescrever a seção 7 de `docs/DESIGN.md` com o §5 da spec e corrigir o título "pre-redesign".
- [ ] **Passo 5:** testes passam; commit `feat(visual): textos em caixa normal e fim do tema jornal`.

### Tarefa 8: conferência da base

**Files:** Create `tests/shots.mjs`. Modify `tests/e2e-playthrough.mjs`.

- [ ] **Passo 1:** no e2e, `page.locator('canvas')` como marca do veredito vira `.verdict-screen`. Rodar uma carreira com save gravado no `master` (`712b91d`), guardado em `tests/helpers/save-v7-jornal.json`: abrir, retomar, cair na mesma fase, sem erro no console.
- [ ] **Passo 2:** `node tests/e2e-playthrough.mjs` em segundo plano → termina sem erro.
- [ ] **Passo 3:** `tests/shots.mjs`: sobe o servidor como o e2e, e salva Início, draft com escolha, arquétipo e draft da NBA em `390x664`, `390x664` com `--ad-h:60px`, `390x844`, `360x640`, `1440x900`, em pt e en, animação ligada e desligada. Para cada captura, falha se `document.documentElement.scrollWidth > innerWidth`. Aceita filtro por argumento, para rodar em partes de até 1 minuto. As demais telas vêm das capturas do e2e, em 390 e 1280.
- [ ] **Passo 4:** olhar cada imagem. Corrigir o que estiver ilegível, cortado ou com dois botões laranja.
- [ ] **Passo 5:** commit `test(visual): capturas e e2e no asfalto`.

---

## Etapa 1: draft das lendas e arquétipo

**Antes de começar:** `git log --all --oneline -- src/ui/screens/AttrDraft.tsx`. Se a correção da rolagem já entrou, trazer para o branch e manter o comportamento dela. Se não, avisar a sessão de origem que este arquivo será refeito.

### Tarefa 9: tela do draft

**Files:** Create `src/ui/draftView.ts`, `tests/ui/draftView.test.ts`. Modify `AttrDraft.tsx`, `asfalto.css`, `pt.json`, `en.json`.

**Interfaces — Consumes:** `Figure`, `legendLook`, `Dust`, `draftAttrs`, `malusAmount`, `weakestSlot`. **Produces:**
```ts
export interface Tile { slot: SlotId; mine: boolean; value: number; becomes: number | null; priceSlot: SlotId; price: number }
export function draftTiles(player: Player, picks: DraftPick[]): Tile[]   // SLOT_ORDER
// mine: value = valor já seu. Senão value = valor da lenda; becomes = max(40, value − malus pendente), null quando igual a value
```

- [ ] **Passo 1: testes que falham:** sem roubos, 8 peças, `becomes` nulo em todas e `price === malusAmount(value)`; com um roubo cujo malus cai em `rebounding`, a peça de rebote tem `becomes` menor que `value` e nunca abaixo de 40; peça roubada tem `mine: true` e o valor de `draftAttrs`.
- [ ] **Passo 2:** implementar → passa.
- [ ] **Passo 3: montar a tela** conforme §6, etapa 1. Uma coluna de `100dvh − --ad-h`: cabeçalho, palco com boneco (`flex: 1; min-height: 130px`), grade 2×4, botões. Peça: `<button data-testid="attr-row" aria-pressed>`; selecionada em fundo de giz com texto e número escuros; roubada é `<div>` tracejada com `draft.owned`. Números em `--ui` 700. Nome em spray: primeira palavra em giz, resto em laranja, tamanho `min(64px, larguraÚtil / letras × 1.45)`, mínimo 28 px; abaixo disso quebra a linha. Altura do nome reservada antes da fonte carregar.
- [ ] **Passo 4:** "Roubar" sempre no lugar: `btn btn--primary`, desativado com `draft.pickOne`. "Outra · {n}" é `btn btn--outline` ao lado; some no Modo GOAT. Média projetada acima do botão, com altura reservada. No Modo GOAT: `??`, sem preço, sem `becomes`, pose de guarda.
- [ ] **Passo 5: roubo.** Toque → `DRAFT_STEAL` na hora (o estado nunca espera a animação). O X laranja e a poeira aparecem por cima, sobre uma cópia da lenda que saiu, por 0,35 s, sem capturar toque. A escolha volta a vazio, então um segundo toque encontra o botão desativado. Boneco novo desenha quando o sorteio de nome assenta; tocar no palco pula sorteio e desenho.
- [ ] **Passo 6:** textos da §7 da spec (`draft.price`, `draft.becomes`, `draft.owned`, `draft.pickOne`, `draft.rerollShort`). Apagar chaves sem uso nas duas línguas (conferir com grep: `draft.legend`, `draft.yours`, `draft.ownedRound`, `draft.ownedFrom`, `draft.reroll*`).
- [ ] **Passo 7:** desktop a partir de 900 px: boneco à esquerda, peças e botões à direita, até 1040 px.
- [ ] **Passo 8:** em `shots.mjs`, acrescentar as lendas Giannis Antetokounmpo, Kareem Abdul-Jabbar e Shaquille O'Neal (gravando `currentPlayerId` no save) em 360 px; falhar se o nome passar da largura; falhar se `.btn--primary` não estiver inteiro na tela em 390×664 com e sem anúncio; falhar se dois cliques seguidos em "Roubar" aumentarem os roubos em mais de 1. Uma captura com `fonts.googleapis.com` bloqueado.
- [ ] **Passo 9:** testes, `tsc`, capturas olhadas, commit `feat(draft): lendas com corpo no asfalto`.

### Tarefa 10: tela de arquétipo

**Files:** Create `src/ui/screens/DraftDone.tsx`. Modify `AttrDraft.tsx`, `draftView.ts`, `tests/ui/draftView.test.ts`, `asfalto.css`, `pt.json`, `en.json`.

**Interfaces — Produces:**
```ts
export interface ArchetypeView { best: { slot: SlotId; value: number; from: string }[]; price: { slot: SlotId; value: number }[]; more: number }
export function archetypeView(build: Build): ArchetypeView
```

- [ ] **Passo 1: testes que falham:** `best` tem 3 itens, valor final decrescente, empate por `SLOT_ORDER`, `from` é o nome da lenda daquele roubo; `price` tem no máximo os 2 menores abaixo de 70, do menor para o maior; 4 abaixo de 70 → `more === 2`; nenhum → `price` vazio e `more === 0`.
- [ ] **Passo 2:** implementar → passa.
- [ ] **Passo 3: montar** na ordem da §6: Overall (`CountUp`), boneco (`playerLook(build, career.number)`) no círculo central, arquétipo em spray, descrição, preço, três peças, botão, "Ver os 8 atributos" em `<details>` abaixo do botão, com barras cheias e `.bar__fill--bad` abaixo de 70. Preço vazio usa `draft.done.lowNone`.
- [ ] **Passo 4:** textos: `draft.done.from`, `draft.done.price`, `draft.done.more`, `draft.done.all`, mais `list.and` (` e ` / ` and `). Um item: `Rebote 57`. Dois: `Rebote 57 e Defesa 62`. Mais: `Rebote 57, Defesa 62 e mais 2` / `Rebounding 57, Defense 62 and 2 more`. Apagar `draft.done.low` e `draft.done.low1`.
- [ ] **Passo 5:** sequência até 1,6 s: círculo, boneco, contagem, spray, poeira. Botão ativo desde o primeiro quadro, com o mesmo `track('draft_confirm_tap', …)` e `CONFIRM_BUILD`. Tocar no palco pula.
- [ ] **Passo 6:** `shots.mjs` falha se o botão não estiver inteiro em 390×664, com e sem anúncio, em pt e en.
- [ ] **Passo 7:** testes, `tsc`, capturas olhadas, commit `feat(draft): arquétipo vira prêmio`.

### Tarefa 11: fechamento

- [ ] **Passo 1:** `npm test`, `tsc`, `npm run build` e e2e completo. Comparar `gzip` de JS+CSS com `712b91d`; anotar a diferença no commit.
- [ ] **Passo 2:** Playwright com processador limitado 4× (`Emulation.setCPUThrottlingRate`): no draft e no arquétipo, 95% dos quadros abaixo de 34 ms durante a entrada. Acima disso, reduzir grãos antes de mexer no resto.
- [ ] **Passo 3:** axe não está no projeto e não entra. Conferir à mão: ordem de tabulação, foco visível e `aria-pressed` no draft; roubo completo só com teclado.
- [ ] **Passo 4:** `HANDOFF.md`: decisão nova com o tema, a chave de animação, o que falta (etapas 2 a 5) e "não publicado". Commit `docs: HANDOFF da Asfalto, etapas 0 e 1`.
- [ ] **Passo 5: PARADA.** O dono joga no computador dele. PR e publicação só com o sim dele. Lembrar do anúncio âncora no painel do AdSense.
