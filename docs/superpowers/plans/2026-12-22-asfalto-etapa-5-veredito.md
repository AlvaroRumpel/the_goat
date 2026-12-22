# Asfalto, etapa 5: veredito e o que sai do jogo

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** a tela final, o cartão de compartilhar, os ícones e a imagem de prévia no visual Asfalto.

**Spec:** `docs/superpowers/specs/2026-12-22-visual-asfalto-design.md` (§5 e etapa 5).

## Decisões
- O botão Compartilhar mora no `.dock`; "Jogar de novo" apaga a carreira, então fica no fim da página, longe dele.
- Prêmio que já está nos quatro números (anéis, MVPs) não se repete nas etiquetas; momentos iguais viram "3×".
- O cartão lê as cores de `tokens.css` em vez de copiá-las. O número da camisa é escrito pelo canvas, porque um SVG dentro de imagem não enxerga a fonte da página.
- "Compartilhar o arquétipo" (proposta da spec, cortável) fica de fora: é recurso novo na tela cuja conversão vai ser medida.

## Tarefas
- [x] Conferência: `veredito` e `goat` entram em `tests/shots-carreira.mjs`; `tests/theme.test.ts` acusa as cores do jornal em `public/` e `scripts/`.
- [x] Tela do veredito: boneco no círculo, roleta em giz, nível pichado em laranja, luz inteira só no GOAT, sem emoji no título.
- [x] Cartão 1080×1350 com boneco, mesmos dados.
- [x] Ícones (`favicon.svg`, `icon-master.svg`, PNGs) e `og-image.png` pelos scripts.
- [x] vitest, tsc, build e peso, e2e, capturas, revisão independente, HANDOFF, commits.

## Review Focus
- Carreira de uma temporada sem prêmio nem momento; 10+ títulos; 30 mil pontos.
- Nome de 22 letras no cartão; número nulo ou 0.
- Nível de duas palavras longas (pt e en) na tela e no cartão.
- Compartilhar antes de o cartão terminar de desenhar; desenho que falha.
- Celular deitado, 360 de largura, anúncio de 60 px, animações desligadas.
