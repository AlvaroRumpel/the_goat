# Asfalto, etapa 3 (minigames): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Jogada, Arremesso e Muralha ganham o desenho aprovado em `docs/design-handoff/asfalto/minigames.jpg`, sem mudar motor, regra nem controle.

**Spec:** [`2026-12-22-visual-asfalto-design.md`](../specs/2026-12-22-visual-asfalto-design.md), §5 e "Etapa 3". Valem todos os Global Constraints do [plano das etapas 0 e 1](2026-12-22-asfalto-etapas-0-e-1.md).

**Architecture:** os minigames continuam lendo o motor; só a camada que transforma metros em desenho muda. A câmera da Muralha vira uma função pura (`defenseView.ts`). Os bonecos vêm do `rig.ts`, que passa a aceitar uma pose calculada (braço que acompanha a bola).

## Constraints desta etapa

- `git diff 175e395 -- src/engine src/state.ts` fica vazio.
- Esquerda da tela continua esquerda no controle; mesma escala em x para você e para ele, para "estar na frente" ser visível.
- Só o nome do minigame usa spray. Gritos em Barlow Condensed. Um botão laranja por tela.
- Ficam as classes que o e2e usa: `mg`, `mg-ready`, `mg-ready__go`, `mg-pb`, `mg-shot`, `mg-sh-svg`, `mg-defense`, `mg-result`.
- Tudo cabe sem rolar em 390×664; em 360×640 os botões de ação ficam visíveis.

## Review Focus

- Bola do Arremesso com arco alto: continua visível acima da cena, não é cortada.
- Puxada extrema (1 m em qualquer direção): o braço não quebra (NaN) nem solta do ombro.
- Ele no canto (x = ±2,5) e infiltrando: boneco e nome do movimento não somem da tela em 360.
- Animações desligadas: nenhum desfecho depende de transição para ser entendido.
- Texto em inglês e nomes longos (Gilgeous-Alexander, Antetokounmpo) no placar, no cartão e na quadra.

### Task 1: boneco com braço calculado
**Files:** `src/ui/figure/rig.ts`, `Figure.tsx`, `src/labFigures.tsx`; teste `tests/ui/rig.test.ts`.
**Produces:** `Pose` ganha `'contest'`; `FigureSpec.pose: Pose | PoseData`; `armTo(shoulder: Pt, palm: Pt): Arm`; `<Man x y k spec />` para uso dentro de um `<svg>`.
- [ ] Teste: `armTo` alcança a palma quando dá, para no comprimento do braço quando não dá, nunca devolve NaN.
- [ ] Implementar, ver passar, commit com a Task 2.

### Task 2: moldura comum
**Files:** `Minigame.tsx`, novo `Head.tsx`, `Game.tsx` (passa placar e relógio), `minigames.css`, `base.css`, i18n `mg.hint.*`.
- [ ] Placar, nome em spray, dica de uma linha, "Está pronto?" com a situação, as regras e "Jogar" sempre visível, desfecho como placa (cheia = deu certo; contorno e ✕ = não deu).
- [ ] `tests/theme.test.ts`: as letras de `mg.title.*` entram na conferência do spray.

### Task 3: Jogada
**Files:** `Playbook.tsx`, `Court.tsx`, `mg-playbook.css`.
- [ ] Vocês = círculo laranja numerado com nome; eles = X azul-claro; rotas de giz com seta; relógio e abertura ao lado do nome do minigame.

### Task 4: Arremesso e lances livres
**Files:** `Shot.tsx`, `FreeThrows.tsx`, `shotScene.tsx`, `mg-shot.css`.
- [ ] Bonecos do rig em metros reais, braço seguindo a bola, alambrado, poeira e rede balançando na cesta.

### Task 5: Muralha
**Files:** novo `defenseView.ts`, `Defense.tsx`, `defenseFlow.ts` (saem os símbolos), `mg-defense.css`; teste `tests/ui/defenseView.test.ts`.
**Produces:** `duelView(s): { him: Spot; you: Spot }`, `Spot = { x; y; k }`, em unidades de um viewBox 390×400.
- [ ] Teste: esquerda fica à esquerda; mesmo x quando alinhados; mais perto = maior e mais baixo; infiltração termina maior que você; ±2,5 fica dentro do viewBox.

### Task 6: textos, guias, conferência
- [ ] Regras, guias pt/en e HANDOFF; chaves sem uso saem.
- [ ] `npm test`, `tsc`, build, e2e, capturas de todas as fases nos tamanhos do §6, peso, revisão independente.
