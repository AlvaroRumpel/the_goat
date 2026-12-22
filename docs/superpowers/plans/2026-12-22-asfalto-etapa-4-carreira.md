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
- [ ] **Parada: o dono olha esta tela.**

### Task 2 em diante (depois do aval)
Resultado do jogo e série; criação e draft da NBA; pré-temporada e temporada correndo; balanço, painel, propostas e trocas; aposentadoria. Detalhe escrito depois da Task 1, com o que o dono disser.
