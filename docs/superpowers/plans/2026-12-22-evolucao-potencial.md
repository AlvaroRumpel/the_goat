# Evolução e potencial: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** o foco da pré-temporada passa a desenvolver atributos de forma permanente, com teto que varia, e a evolução aparece nas telas.

**Architecture:** módulo puro novo (`src/engine/growth.ts`) guarda teto e forma por atributo e entrega ao motor uma `Build` já ajustada, de modo que `season.ts` não muda. `state.ts` aplica o crescimento no `ADVANCE`. As telas leem um relatório derivado, sem estado extra.

**Tech Stack:** TypeScript, React 19, vitest 4 (projetos `unit` e `calibration`).

**Spec:** `docs/superpowers/specs/2026-12-22-evolucao-potencial-design.md` (aprovado em 2026-12-22)

## Global Constraints

- `src/engine/` é TS puro: sem React, sem localStorage, sem `Math.random`.
- **Zero chamada de RNG nova, removida ou reordenada.**
- Não editar as fórmulas de `season.ts`. Em `verdict.ts` só muda o corte de `legend`. Gate do GOAT e 1950 intocáveis.
- `STORAGE_KEY` continua `'thegoat:v7'`; carreiras em andamento sobrevivem.
- Toda string visível em `pt.json` e `en.json`, com paridade. Sem travessão nos textos.
- `state.build` é a build do draft e fica imutável depois de `CONFIRM_BUILD`.
- Antes de cada commit: `npm test` e `npx tsc -p tsconfig.app.json --noEmit`.
- Mensagens de commit terminam com a linha `Co-Authored-By` vigente na sessão.

## Review Focus

1. Save feito no meio dos playoffs antes da atualização (`pendingFocus` nulo): a carreira continua e o teto não muda. → Task 3
2. Save de veterano (31 anos) carregado após a atualização: mesmo overall de antes. → Task 3
3. Troca de time no deadline em ano de Liderança: evoluem os companheiros do time final. → Task 3
4. Primeira temporada, sem ano anterior: nada de seta de PTS com valor vazio. → Task 5
5. Última temporada (40 anos): nenhuma projeção para um ano que não existe. → Task 4

## Arquivos

| Arquivo | Papel |
|---|---|
| `src/engine/growth.ts` (novo) | constantes, crescimento, potencial, companheiros, relatório |
| `src/engine/types.ts` | `Growth`, campos opcionais de `SeasonResult`, `Headline` `mentor` |
| `src/state.ts` | campo `growth`, `activeBuild`, `ADVANCE`, migração |
| `src/ui/components/EvolutionPanel.tsx` (novo) | bloco "Sua evolução" |
| `src/ui/screens/{Season,SeasonResult,Hub}.tsx`, `src/ui/components/LeaguePanels.tsx`, `src/ui/minigames/Minigame.tsx` | leitura da evolução |
| `tests/helpers/careerSim.ts` (novo) | harness extraído de `calibration.test.ts` |
| `tests/engine/calibration-drafts.test.ts` (novo) | travas com drafts simulados |

---

### Task 1: Crescimento e potencial no engine

**Files:** Create `src/engine/growth.ts`, `tests/engine/growth.test.ts` · Modify `src/engine/types.ts`

**Interfaces — Produces:**
```ts
// types.ts
export interface Growth { ceil: Record<SlotId, number>; form: Record<SlotId, number> }
// growth.ts
export type SeasonGrade = 'good' | 'bad' | 'neutral'
export const FOCUS_ATTRS: Record<Focus, [SlotId, SlotId]>
export const PEAK_AGE = 26
export function initGrowth(build: Build, age: number): Growth
export function seasonGrade(s: Pick<SeasonResult, 'awards' | 'playoffRun'>): SeasonGrade
export function advanceGrowth(g: Growth, build: Build, age: number, focus: Focus | null, grade: SeasonGrade): Growth
export function currentBuild(build: Build, g: Growth, age: number): Build
```
Constantes no topo: `TRAINED_W = 2.5`, `OTHER_W = 0.5`, `CEIL_GOOD = 2`, `CEIL_BAD = -1`, `CEIL_MAX_UP = 8`, `CEIL_MAX_DOWN = 4`.
`FOCUS_ATTRS`: scoring = three, finishing · defense = defense, rebounding · leadership = passing, handles · health = physical, clutch.

- [ ] **Step 1: testes que falham.** Fixture `B` = `{three:87, finishing:99, passing:91, handles:91, defense:96, rebounding:80, physical:86, clutch:88}`, overall 90, archetype 'SF', picks `[]`. `run(focus, grade, n)` avança `n` temporadas desde os 19; `val(g, s)` = `Math.round(g.ceil[s] * g.form[s])`.
```ts
test('soma da forma segue ageMultiplier em qualquer foco', () => {
  for (const f of ['scoring', 'defense', 'leadership', 'health', null] as const)
    for (let n = 0; n <= 7; n++) {
      const g = run(f, 'neutral', n)
      expect(SLOT_ORDER.reduce((x, s) => x + g.form[s], 0)).toBeCloseTo(8 * ageMultiplier(19 + n, 86), 9)
    }
})
test('aos 26 todos estão em 1', () => {
  const g = run('defense', 'neutral', 7)
  for (const s of SLOT_ORDER) expect(g.form[s]).toBeCloseTo(1, 9)
})
test('três temporadas boas de pontuação (tabela do spec §5)', () => {
  expect([0, 1, 2, 3].map(n => val(run('scoring', 'good', n), 'three'))).toEqual([68, 76, 85, 93])
  expect(run('scoring', 'good', 3).ceil.three).toBe(93)
  expect([0, 1, 2, 3].map(n => val(run('defense', 'good', n), 'defense'))).toEqual([75, 84, 93, 99])
})
test('limites do teto', () => {
  expect(run('scoring', 'good', 8).ceil).toMatchObject({ three: 95, finishing: 99 })
  expect(run('scoring', 'bad', 8).ceil.three).toBe(83)
})
test('teto muda aos 26 e para aos 27', () => {
  const at = (age: number) => advanceGrowth(initGrowth(B, age), B, age, 'scoring', 'good').ceil.three
  expect([at(26), at(27)]).toEqual([89, 87])
})
test('foco nulo: cresce igual e não mexe no teto', () => {
  const g = advanceGrowth(initGrowth(B, 19), B, 19, null, 'good')
  expect(g.ceil).toEqual(B.attributes)
  expect(new Set(SLOT_ORDER.map(s => g.form[s].toFixed(9))).size).toBe(1)
})
test('currentBuild × ageMultiplier = ceil × form, dos 19 aos 40', () => {
  let g = initGrowth(B, 19)
  for (let age = 19; age <= 40; age++) {
    const c = currentBuild(B, g, age)
    const m = ageMultiplier(age, c.attributes.physical)
    for (const s of SLOT_ORDER) expect(c.attributes[s] * m).toBeCloseTo(g.ceil[s] * g.form[s], 6)
    g = advanceGrowth(g, B, age, 'health', 'good')
  }
})
test('initGrowth reproduz a build em qualquer idade', () => {
  for (const age of [19, 25, 31, 40]) {
    const c = currentBuild(B, initGrowth(B, age), age)
    expect(c.overall).toBe(90)
    for (const s of SLOT_ORDER) expect(c.attributes[s]).toBeCloseTo(B.attributes[s], 9)
  }
})
test('seasonGrade', () => {
  expect(seasonGrade({ awards: ['roy'], playoffRun: 'missed' })).toBe('good')
  expect(seasonGrade({ awards: [], playoffRun: 'semi' })).toBe('good')
  expect(seasonGrade({ awards: [], playoffRun: 'r1' })).toBe('neutral')
  expect(seasonGrade({ awards: [], playoffRun: 'missed' })).toBe('bad')
})
```
- [ ] **Step 2:** `npx vitest run --project unit tests/engine/growth.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3: implementar.** Ordem em `advanceGrowth`: teto (se `age <= PEAK_AGE` e `focus`), depois forma. Forma com `age + 1 <= PEAK_AGE`: distribuir o orçamento `8 × M(age+1) − Σform` pelos pesos entre os atributos abaixo de 1, cortar em 1 e repetir com a sobra até ela ser menor que 1e-9 ou ninguém ter espaço. Com `age + 1 > PEAK_AGE`: `form = ageMultiplier(age + 1, ceil.physical)` para todos. `currentBuild` usa `computeOverall` e mantém `archetype` e `picks`.
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5:** commit `feat(engine): crescimento e potencial por atributo`.

### Task 2: Companheiros evoluem com Liderança

**Files:** Modify `src/engine/growth.ts`, `src/engine/types.ts` · Test `tests/engine/growth.test.ts`

**Interfaces — Produces:**
```ts
// types.ts, em Headline
| { kind: 'mentor'; playerName: string; from: number; to: number }
// growth.ts — MENTOR_MAX_AGE = 25, MENTOR_BONUS = 2
export function mentorTeammates(before: LeagueState, after: LeagueState, teamId: string): { league: LeagueState; headline: Headline | null }
```

- [ ] **Step 1: testes que falham.** Liga pequena feita à mão, time `okc`:
  - 24 anos, ovr 70 → 72; 25 anos → +2; 26 anos → igual; rookie de 20 → igual; ovr 98 → 99; jovem de outro time → igual.
  - `headline` traz quem mais subiu entre `before` e `after` já com bônus (71 antes, 72 depois da offseason → `{ kind: 'mentor', from: 71, to: 74 }`).
  - Sem jovem elegível: `headline` é `null` e a liga volta igual.
  - `after` não é mutada.
- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar. **Step 4:** rodar → PASS.
- [ ] **Step 5:** `headlineText` em `Season.tsx` precisa tratar `mentor` para o typecheck passar: chave `headline.mentor`, pt "Com você no time, {player} evoluiu: {from} → {to}", en "With you on the team, {player} improved: {from} → {to}".
- [ ] **Step 6:** commit `feat(engine): companheiros jovens evoluem com liderança`.

### Task 3: Estado, avanço e migração

**Files:** Modify `src/state.ts`, `src/engine/types.ts`, `tests/state-calendar.test.ts` (`startState` ganha `growth: initGrowth(build, 25)`) · Create `tests/state-growth.test.ts`

**Interfaces**
- Consumes: Tasks 1 e 2.
- Produces: `GameState.growth: Growth | null` · `export function activeBuild(state: GameState): Build` · `SeasonResult.focus?: Focus`, `SeasonResult.ovr?: number`

- [ ] **Step 1: testes que falham** em `tests/state-growth.test.ts`, jogando pelo reducer (reaproveitar os auxiliares de `state.test.ts`, movendo-os para `tests/helpers/career.ts`):
  - `CONFIRM_BUILD` cria `growth` igual a `initGrowth(build, 19)`.
  - Após uma temporada com foco `defense`: `career.seasons[0].focus === 'defense'`, `ovr` definido, `pendingFocus === null`; após `ADVANCE`, `form.defense > form.three` e `state.build` inalterada.
  - `rngCalls` após `PLAY_SEASON` + `ADVANCE` é igual com `growth` presente e com `growth: null`, mesma seed, primeira temporada.
  - Save aos 31 sem `growth`: após `loadState`, `effectiveOverall(activeBuild(s).overall, 31, ...)` igual ao valor calculado com `build`.
  - Save em `playoffGame` sem `growth` e com `pendingFocus: null`: joga até `ADVANCE` sem erro, `season.focus` ausente, `growth.ceil` igual a `build.attributes`.
  - Troca aceita no deadline com foco `leadership`: jovens do time final sobem 2 além da offseason; os do time antigo, não.
  - Save pré-draft (`age: 0`) continua com `growth: null`.
- [ ] **Step 2:** rodar o arquivo → FAIL.
- [ ] **Step 3: implementar.**
  - `activeBuild`: `currentBuild(build, growth, age)` se houver `growth`, senão `build!`.
  - Trocar por `activeBuild` todo `state.build!` e `s.build!` de `state.ts` fora de `DRAFT_STEAL` e `CONFIRM_BUILD`. Conferir: `grep -n "build!" src/state.ts` só pode achar a definição de `activeBuild` e a migração.
  - `closeRegularSeason` deixa de zerar `pendingFocus`; `finishPostseason` grava `focus` (se houver) e `ovr = effectiveOverall(activeBuild.overall, age, activeBuild.attributes.physical)` na temporada e zera o campo.
  - `ADVANCE`, depois do `advanceOffseason`: `advanceGrowth(growth, build, state.age, season.focus ?? null, seasonGrade(season))`; com foco `leadership`, `mentorTeammates(state.league, league, currentOffer.teamId)` e a manchete entra no início de `headlines`.
  - `loadState`: se há `build`, não há `growth` e `age > 0`, criar com `initGrowth(build, age)`; senão, `?? null`.
- [ ] **Step 4:** `npm test` → tudo PASS.
- [ ] **Step 5:** commit `feat(state): evolução permanente com migração do save v7`.

### Task 4: Relatório de evolução

**Files:** Modify `src/engine/growth.ts` · Test `tests/engine/growth.test.ts`

**Interfaces — Produces:**
```ts
export type EvolutionNews =
  | { kind: 'passedLegend'; slot: SlotId; playerName: string }
  | { kind: 'reachedCeil' | 'ceilUp' | 'ceilDown'; slot: SlotId }
  | { kind: 'projection'; slot: SlotId; value: number }
  | { kind: 'prime' | 'decline' | 'last' }
export interface EvolutionReport {
  trained: { slot: SlotId; before: number; after: number; ceilBefore: number; ceilAfter: number }[]
  restDelta: number          // média arredondada dos não treinados
  ovrBefore: number; ovrAfter: number
  news: EvolutionNews
}
export function evolutionReport(build: Build, g: Growth, age: number, season: SeasonResult): EvolutionReport
export function previewTraining(build: Build, g: Growth, age: number, focus: Focus): { slot: SlotId; now: number; next: number; ceil: number }[] | null
```

- [ ] **Step 1: testes que falham** (valores exibidos são arredondados):
  - Fixture `B`, 3ª temporada boa de pontuação: `trained[0]` = `{ slot: 'three', before: 85, after: 93, ceilBefore: 91, ceilAfter: 93 }`, `ovrBefore: 76`, `ovrAfter: 80`.
  - Uma asserção por `kind`, na prioridade: passou a lenda > chegou ao teto > teto subiu > teto caiu > projeção > auge (26 a 28) > queda (29+).
  - `passedLegend` só quando `before <= valor original` e `after > valor original` da lenda do pick naquele slot; não repete no ano seguinte.
  - Aos 40: `news.kind === 'last'`, qualquer que seja o resultado.
  - `season.focus` ausente: `trained` vazio, sem erro.
  - `previewTraining(B, initGrowth(B, 19), 19, 'scoring')` = three 68→75 (87), finishing 77→85 (99); a partir dos 26, `null`.
- [ ] **Step 2:** FAIL → **Step 3:** implementar sobre `advanceGrowth`; projeções usam `grade: 'neutral'`. "Chegou ao teto" = forma < 1 antes e 1 depois num atributo treinado. → **Step 4:** PASS.
- [ ] **Step 5:** commit `feat(engine): relatório de evolução da temporada`.

### Task 5: Telas

**Files:** Create `src/ui/components/EvolutionPanel.tsx` · Modify `Season.tsx`, `SeasonResult.tsx`, `Hub.tsx`, `LeaguePanels.tsx`, `Minigame.tsx`, `src/styles/base.css`, `pt.json`, `en.json`, `src/ui/analytics.ts` · Test `tests/ui/`

**Antes de começar:** verificar se a direção da sessão de personalidade visual já entrou em master. Se entrou, usar os componentes dela; se não, seguir o tema atual.

- [ ] **Step 1: i18n.** Chaves novas nos dois idiomas:

| Chave | pt | en |
|---|---|---|
| `evo.title` | SUA EVOLUÇÃO | YOUR GROWTH |
| `evo.ceil` | teto {n} | ceiling {n} |
| `evo.rest` | Os outros seis: {n} em média | The other six: {n} on average |
| `evo.news.passedLegend` | Você passou {player}: {attr} já é melhor que o original. | You passed {player}: your {attr} now beats the original. |
| `evo.news.reachedCeil` | {attr} chegou ao teto. | {attr} hit its ceiling. |
| `evo.news.ceilUp` | Olheiros já falam: em {attr}, você pode passar do que se esperava. | Scouts are talking: your {attr} could go further than expected. |
| `evo.news.ceilDown` | Ano difícil: os olheiros baixaram a aposta em {attr}. | Tough year: scouts lowered their bet on your {attr}. |
| `evo.news.projection` | Mais um ano assim e {attr} chega a {n}. | One more year like this and {attr} reaches {n}. |
| `evo.news.prime` | No auge. É agora que os anéis contam. | In your prime. This is when rings are won. |
| `evo.news.decline` | O corpo começa a cobrar. | The body is starting to collect. |
| `evo.news.last` | Fim da linha. O que ficou é o legado. | End of the road. What remains is the legacy. |

  Atualizar `focus.leadership.desc` (pt "Time vence mais, companheiros jovens evoluem"; en "Team wins more, young teammates improve") e `focus.health.desc` (pt "Metade do risco de lesão, queda mais lenta"; en "Half the injury risk, slower decline").
- [ ] **Step 2: balanço.** `EvolutionPanel` recebe `{ report, lang, ppg, prevPpg }` com `prevPpg: number | null` e entra logo abaixo de `result__banner`. Mostra OVR, atributos treinados com teto (▲/▼ quando muda), média do resto, PTS e a frase. Com `prevPpg === null`, a linha PTS mostra só o valor do ano. Teste do texto de PTS nos dois casos, extraindo-o como função pura `ptsLine(ppg, prevPpg)`.
- [ ] **Step 3: pré-temporada.** Cada foco ganha a linha de `previewTraining` quando não for `null`. Seleção inicial: `career.seasons.at(-1)?.focus ?? 'scoring'`.
- [ ] **Step 4: Hub.** Barra com valor atual e marca vertical na posição do teto; a cor de "baixo" (< 70) passa a olhar o teto, senão todo novato fica vermelho. Texto acessível "valor, teto n". Trajetória, `TrajectoryBars`, `FreeAgency` e `RetireDecision`: usar `s.ovr ?? effectiveOverall(build.overall, s.age, build.attributes.physical)` para temporadas passadas e `activeBuild(state)` para o presente. Em `FreeAgency`, `effPast` vem da temporada com `s.age === state.age - 2`.
- [ ] **Step 5:** `Minigame.tsx` passa `build={activeBuild(state)}`, memorizado por `[state.build, state.growth, state.age]`, porque `Playbook` usa `build` em dependências de `useMemo`.
- [ ] **Step 6: analytics.** `season_done` ganha `focus: s.focus ?? null` e `ovr: s.ovr ?? null`, com teste em `journeyEvents`. Atualizar a tabela de `docs/estudos/2026-12-09-analytics.md`.
- [ ] **Step 7: verificar.** `npm test`, typecheck, `npm run build`, `node tests/e2e-playthrough.mjs`. No navegador, em 375 px e desktop, pt e en: 1ª pré-temporada, 1º e 3º balanços, Hub, e um save antigo carregado.
- [ ] **Step 8:** commit `feat(ui): evolução visível na pré-temporada, balanço e hub`.

### Task 6: Calibração e corte de lenda

**Files:** Create `tests/helpers/careerSim.ts`, `tests/engine/calibration-drafts.test.ts` · Modify `tests/engine/calibration.test.ts`, `vite.config.ts`, `src/engine/verdict.ts`

- [ ] **Step 1:** extrair o harness para `careerSim.ts`: `simCareer(start: GameState, policy: Policy, focus: Focus)` e `flatStart(overall, seed)`, este **com `growth: initGrowth(build, 19)`**. Projeto `calibration` inclui `tests/engine/calibration*.test.ts` e `unit` os exclui. Arquivos separados rodam em paralelo.
- [ ] **Step 2:** rodar as travas atuais, sem alterar nenhum limite: `npm run test:calibration` → PASS. Se o GOAT estourar, seguir "Se a trava do GOAT estourar" do spec §8.
- [ ] **Step 3: trava nova.** `draftedStart(seed)` joga o draft pelo reducer com a política do spec §8 (maior vantagem sobre a média do atributo em `PLAYERS`; valor < 84 com sorteio disponível, sortear de novo). População: seeds 1000 a 1299 para cada um dos 4 focos.
```ts
expect(overallMediana).toBeGreaterThanOrEqual(80); expect(overallMediana).toBeLessThanOrEqual(84)
expect(legendRate).toBeGreaterThanOrEqual(0.03); expect(legendRate).toBeLessThanOrEqual(0.07)
expect(goatRate).toBeLessThan(0.02)
```
  Em outro teste: `flatStart(99)` com foco `leadership`, N=600, GOAT < 0.02.
- [ ] **Step 4:** rodar → a trava de lenda FALHA com o corte 950 (cerca de 1%).
- [ ] **Step 5:** em `verdict.ts`, testar 700, 750 e 800 sobre as notas da mesma rodada e escolher o mais próximo de 5% (previsão: 750, com 4,8%). Comentário no código com data, valores medidos e "decisão do dono, 2026-12-22".
- [ ] **Step 6: equilíbrio.** Com `CALIBRATE=1`, registrar lenda, anéis e nota mediana por foco. Se um foco passar do dobro de outro além da margem de erro, **parar e levar ao dono**.
- [ ] **Step 7:** `npm run test:all` → PASS. Commit `feat(verdict): lenda alcançável, travas com drafts reais`.

### Task 7: Guias e handoff

**Files:** Modify `guia-atributos.html`, `guia-modos.html`, `como-jogar.html`, `en/attributes-guide.html`, `en/game-modes.html`, `en/how-to-play.html`, `HANDOFF.md`

- [ ] **Step 1:** `guia-atributos` e espelho: na seção "A curva de idade", explicar teto, treino (2 atributos por foco), potencial +2/−1 até os 26 e companheiros com Liderança. Nos outros guias, só as frases que tratam atributo ou foco como fixo.
- [ ] **Step 2:** `npx vitest run --project unit tests/pages.test.ts` → PASS.
- [ ] **Step 3:** HANDOFF: decisão 32 (era 31 antes da junção com o Asfalto) vira "implementada", com os números finais da calibração; `growth.ts` entra na árvore de arquitetura.
- [ ] **Step 4:** commit `docs: evolução e potencial nos guias e no handoff`.

Deploy não faz parte deste plano: só com pedido do dono.
