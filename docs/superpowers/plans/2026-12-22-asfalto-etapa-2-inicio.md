# Asfalto, etapa 2 (Início): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** a tela de Início ganha o desenho aprovado em `docs/design-handoff/asfalto/inicio-draft-arquetipo.jpg`.

**Spec:** [`2026-12-22-visual-asfalto-design.md`](../specs/2026-12-22-visual-asfalto-design.md), §5 e "Etapa 2". Valem os Global Constraints do [plano das etapas 0 e 1](2026-12-22-asfalto-etapas-0-e-1.md).

**Architecture:** só `Home.tsx` e CSS. O boneco é o `Figure` que já existe, na pose de finalização. O alambrado dos minigames vira a classe `.fence`, usada pelos três lugares que o §5.3 permite.

## Constraints desta etapa

- Ações, save e textos existentes não mudam; saem as chaves `home.*` sem uso.
- Ficam `btn--ink` em "Nova carreira", `btn--primary` em "Retomar", `.home-footer` e o cronômetro como primeiro `.chip` "Ligado" (o e2e usa).
- Primeira dobra: título, boneco, frase e botões, sem rolar, nos cinco tamanhos do §6. Uma ponta do que vem abaixo fica visível.
- O alambrado cobre a largura da janela sem criar rolagem lateral.
- Título: texto de verdade, altura fixa antes e depois da fonte.

## Review Focus

- Com carreira salva, nome longo e em 360 de largura: linha do save e dois botões cabem.
- "Nova carreira" apaga o save: o aviso está junto do botão.
- Fonte do Google bloqueada: título legível, nada pula de lugar.
- Celular deitado (844×390): botão principal alcançável.
- Desktop com barra de rolagem: nada passa da largura.

### Task 1: Início
**Files:** `src/ui/screens/Home.tsx`, `src/styles/asfalto.css`, `src/styles/minigames.css`, `src/ui/minigames/Minigame.tsx`, i18n; conferência em `tests/shots.mjs`.
- [x] Conferência: botão principal dentro da tela com e sem save, título sem passar da largura.
- [x] Tela, desktop, celular deitado.
- [x] `npm test`, `tsc`, build, e2e, capturas, revisão independente, HANDOFF.
