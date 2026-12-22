# Asfalto, etapa 4 (carreira): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** as telas da carreira ganham o desenho Asfalto. A primeira, o Jogo, é mostrada ao dono antes das outras.

**Spec:** [`2026-12-22-visual-asfalto-design.md`](../specs/2026-12-22-visual-asfalto-design.md), §5 e "Etapa 4". Valem os Global Constraints do [plano das etapas 0 e 1](2026-12-22-asfalto-etapas-0-e-1.md).

**Achado (2026-12-22, medido):** em 390×664 e 390×844, na hora da escolha, a página do Jogo fica de 500 a 845 px mais alta que a tela. As opções nascem fora da vista, e no último lance o relógio de 8 s corre assim. Causa: `.game-plays` com `flex: 1` dentro de altura mínima, que cresce com o texto em vez de rolar por dentro.

## Constraints desta etapa

- Ações, ritmo do lance a lance, teclas 1/2/3 e cronômetro não mudam.
- Classes usadas pelo e2e ficam: `game-plays`, `game-play`, `game-side`, `game-decision`, `game-option`, `moment-card`, `moment-card--now`.
- A Jogada, o Arremesso e a Muralha continuam cobrindo a tela no modo Arcade.

## Review Focus

- As três opções visíveis sem rolar em 390×664, com 60 px de anúncio, no último lance com relógio.
- Jogo de cinco momentos em 360 de largura.
- Primeiro jogo da carreira, com o texto que ensina o risco.
- Cabeçalho de final: rodada, série, número do jogo e série anterior juntos.
- Celular deitado e computador.

### Task 1: Jogo (`MomentPanel`)
**Files:** `src/ui/screens/Game.tsx`, `src/ui/components/ClutchTimer.tsx`, `src/styles/base.css`; conferência `tests/shots-carreira.mjs`.
- [x] Conferência falhando: última opção abaixo da tela.
- [x] Placar em cartão de giz com o contexto dentro; adversário em azul; relógio laranja no último lance.
- [x] Momentos como marcas numa linha de giz: cheia, ✕ ou contorno.
- [x] Lance a lance rola por dentro; linha nova em giz, antigas em cinza legível.
- [x] Opções com um, dois ou três traços de risco. Desfecho em placa, poeira no acerto.
- [x] **Parada: o dono olha esta tela.** Aprovada em 22/12/2026 ("Pode fazer").

### O que vale para todas as telas seguintes
- Botão principal sempre à vista: `.dock`, preso ao pé da tela, acima do anúncio. O resto rola por baixo.
- Uma frase em spray por tela, no máximo. Derrota: giz, sem laranja.
- Checagem: `node tests/shots-carreira.mjs telas` (robô joga 60 carreiras e guarda uma amostra de cada tela). Falhou antes: 41 combinações com o botão fora da tela.
- As frases que o e2e usa como marca de fase continuam nas telas.

### Task 2: resultado do jogo e série (`GameResult.tsx`, `SeriesScreen` em `Game.tsx`, `rig.ts`)
- [x] Poses novas `cheer` (comemorando), `low` (guarda baixa), `stand` (parado, bola no quadril); `Figure` memoriza o objeto do HTML para não redesenhar a cada tecla.
- [x] Título pichado, boneco no círculo, placar com o adversário em azul, poeira só na vitória.
- [x] Série: quatro casas de cada lado (cheia = jogo ganho). Correção: fechar a final dizia "Próxima rodada"; passa a dizer que o título é seu.

### Task 3: criação e draft da NBA (`Setup.tsx`, `NbaDraft.tsx`, `OfferCard.tsx`)
- [x] Modos: os quatro cabem na tela; só o escolhido abre as três linhas, os outros mostram o resumo (`mode.*.desc`).
- [x] Identidade: boneco veste o número enquanto ele é escolhido.
- [x] Draft: número da escolha pichado, três ofertas em cartões de giz.

### Task 4: pré-temporada e temporada correndo (`Season.tsx`, `SeasonAdvance.tsx`, `src/ui/seasonView.ts`)
- [x] Quatro focos como jogadas de prancheta, em grade 2×2.
- [x] Parede com 82 marcas: vitória cheia, derrota só contorno, jogos-chave em laranja. `wallMarks` com teste em `tests/ui/seasonView.test.ts`.
- [x] Encruzilhadas (troca, lesão, vestiário): o efeito de cada escolha fica junto do botão dela; no computador o cartão deixa de ocupar a janela inteira.

### Task 5: balanço, painel, propostas e aposentadoria (`SeasonResult.tsx`, `Hub.tsx`, `LeaguePanels.tsx`, `Season.tsx`)
- [x] Tabelas claras no escuro, sua linha em laranja; corrida de prêmios diz quem ficou em segundo.
- [x] Títulos viram marcas de giz na parede (`Tally`).
- [x] Propostas: "57 → 3 em duas temporadas" lia como queda para 3; passa a mostrar antes e agora.
- [x] Aposentadoria: quadra vazia, luz mais baixa; sai `.retire-letter`.

### Task 6: conferência
- [x] vitest, tsc, build e peso, e2e, capturas em todos os tamanhos (pt, en, animações desligadas), revisão independente do diff desde `6841352`, uma passada de correções, HANDOFF, commits.

## Review Focus
- Nome de 22 letras e número 0 ou nenhum número no boneco.
- Temporada sem jogo-chave restante, primeira temporada sem manchetes, jogador fora dos playoffs.
- Save de antes do número (`career.number` nulo).
- Celular deitado, com anúncio, e texto em inglês mais longo.
- Animações desligadas: nenhuma tela depende de animação para mostrar conteúdo.
