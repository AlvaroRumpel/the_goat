# Evolução e potencial do jogador

Data: 2026-12-22
Estado: **aprovado pelo dono em 2026-12-22**. Nada implementado ainda.
Plano: `docs/superpowers/plans/2026-12-22-evolucao-potencial.md`
Escopo: engine (módulo novo de crescimento), `state.ts`, corte de lenda no veredito, telas de pré-temporada, balanço e Hub.

Cada decisão está marcada como **[dono]** (ele escolheu ou confirmou na conversa) ou **[proposta]** (escolha minha, que ele pode vetar na leitura).

## 1. Por que

Pedido do dono: que a pessoa consiga **entender e ver** a evolução do próprio jogador, para continuar no jogo. "Talvez com pontos, com médias melhores, com especulações, com notícias."

O que existe hoje:
- `ageMultiplier` já faz o jogador subir de 78% a 100% entre 19 e 26 anos, mas igual para os 8 atributos e sem nenhuma decisão.
- O Hub mostra os atributos no valor de auge desde os 19 anos. A subida fica escondida.
- O foco da pré-temporada dá um bônus que some no fim da temporada.
- PostHog, 9 a 21/12/2026: de 166 sessões que terminam alguma temporada, 50 param na 1ª e 88 param até a 3ª. O auge só chega na 8ª.
- PostHog, últimos 60 dias: em 295 drafts, overall p10 77, mediana 82, p90 86, máximo 89. As travas de calibração de 95 e 99 medem builds que ninguém tirou.

Que a evolução visível aumente a permanência é hipótese. A seção 9 diz como medir.

## 2. Objetivos e limites

**Objetivos**
- Mostrar, a cada temporada, o que mudou e o que pode mudar na próxima.
- Fazer o foco da pré-temporada deixar marca permanente.
- Fazer o teto subir ou cair conforme as temporadas.
- Dar a cada treino um efeito nos números do jogador e outro no time ou na carreira.
- Funcionar em 3 temporadas (duelo 1v1).

**Fora de escopo**
- Minutos em quadra (o motor não tem esse conceito).
- Tela nova ou passo a mais na pré-temporada: a decisão continua sendo uma, entre 4 focos.
- Direção visual (sessão própria) e regras do duelo (sessão própria).
- Mudar o draft ou a distribuição de overall.

**O que faria isto dar errado**
- Uma escolha de treino estragar a carreira.
- A trava do GOAT afrouxar.
- Carreiras em andamento sumirem.

## 3. Abordagens consideradas

| | O que é | Prós | Contras |
|---|---|---|---|
| 1. Só mostrar a subida | telas exibem o que já acontece | sem calibração nem save | jogador não decide nada |
| 2. Treino direciona | o foco acelera 2 atributos até um teto fixo | decisão real, auge preservado | teto não gera suspense |
| 3. Potencial que muda | o teto varia com as temporadas | drama, notícias | mexe na calibração |

**[dono]** Escolheu as três combinadas: a subida visível, o treino direcionado e o potencial que muda, pela camada extra de complexidade. Eu havia recomendado só a 2.

## 4. Regras

### 4.1 Teto e forma
Cada atributo passa a ter dois números:
- **Teto** (`ceil`): começa no valor da build do draft, já com malus.
- **Forma** (`form`): fração do teto disponível hoje. Começa em 0,78 aos 19 anos.

Valor atual = `ceil × form`. O teto é sempre visível. **[dono]**

### 4.2 O que cada treino faz **[dono]**

| Foco | Atributos | Bônus da temporada (já existe) | Efeito novo |
|---|---|---|---|
| Pontuação | `three`, `finishing` | +2 ppg | só o crescimento |
| Defesa | `defense`, `rebounding` | +0,02 de `winPct` | só o crescimento |
| Liderança | `passing`, `handles` | +0,03 de `winPct` | companheiros jovens evoluem (4.5) |
| Saúde | `physical`, `clutch` | metade do risco de lesão | físico maior suaviza a queda pós-29 |

Os bônus de temporada não mudam de valor.

### 4.3 Crescimento, dos 19 aos 26 anos
Aplicado ao fim de cada temporada, usando o foco daquela temporada:
- O total a distribuir no ano é `8 × (ageMultiplier(idade+1) − ageMultiplier(idade))`, ou seja, a mesma subida média de hoje.
- Cada um dos 2 atributos treinados tem peso 2,5. Cada um dos outros 6 tem peso 0,5 (soma 8).
- `form` não passa de 1. O que sobra é redistribuído entre os que ainda não chegaram, na proporção dos pesos.
- Ao completar 26 anos, todos estão em 1. Nenhuma escolha de treino estraga o auge.

### 4.4 Potencial **[dono]**
Ao fim de cada temporada jogada **até os 26 anos, inclusive**, o teto dos 2 atributos treinados muda:
- **Temporada boa: +2.** Pelo menos um prêmio, ou `playoffRun` em `semi`, `conf`, `finals` ou `champion` (venceu uma série).
- **Temporada ruim: −1.** `playoffRun === 'missed'` e nenhum prêmio.
- **Outros casos: 0.**
- Limites por atributo: de −4 a +8 em relação ao draft, sempre entre 40 e 99.

São 8 temporadas com efeito (19 a 26). Ordem: primeiro o teto, depois a forma.

### 4.5 Companheiros **[dono]**
Se o foco da temporada foi Liderança, depois do `advanceOffseason` cada jogador do seu time com até 25 anos (idade já atualizada) e que não seja rookie ganha +2 de `ovr`, com teto de 99. É permanente e fica com o jogador da liga: se você sai do time, eles não vão junto.

Com +1 a simulação quase não mudou os anéis (1,25 → 1,39 por carreira com build 95, dentro do ruído de 80 carreiras). Por isso +2.

### 4.6 Declínio
Depois dos 26, a forma é igual para todos: `ageMultiplier(idade, ceil.physical)`. O treino não segura o declínio. Quando segurava, o GOAT com build 99 foi a 3,0% (trava: 2%). O foco segue dando o bônus de temporada, e Liderança segue melhorando os companheiros.

### 4.7 Lenda **[dono]**
Meta: cerca de **1 em cada 20** carreiras de drafts reais, jogadas até os 40 anos. O corte de `legend` em `verdict.ts` cai de 950 para cerca de 750, e o valor final sai da calibração (seção 8). É a única mudança em `verdict.ts`. Pesos, corte de 1950 e exigências do GOAT ficam intactos.

## 5. Exemplo ano a ano

Build 90 real, já com malus: 87 de arremesso, 99 de finalização, 96 de defesa, 80 de rebote. Valores no início da temporada, supondo só temporadas boas.

| Idade | 19 | 20 | 21 | 22 | 26 |
|---|---|---|---|---|---|
| Hoje: arremesso | 68 | 71 | 73 | 76 | 87 |
| Treino de pontuação: arremesso | 68 | 76 | 85 | **93** | 95 |
| ...teto do arremesso | 87 | 89 | 91 | 93 | 95 |
| Treino de defesa: defesa | 75 | 84 | 93 | **99** | 99 |
| Treino de defesa: rebote | 62 | 70 | 79 | 86 | 88 |
| Overall, hoje | 70 | 73 | 76 | 79 | 90 |
| Overall, com treino | 70 | 73 | 76 | 79 a 80 | 91 |

O overall quase não muda: o treino muda o **perfil**, e o potencial soma pouco no total. Com teto parado, o ppg das 3 primeiras temporadas vai de 11,1 / 13,4 / 15,6 (hoje) para 11,1 / 15,2 / 19,3 treinando pontuação.

## 6. Engine e estado

### Módulo novo: `src/engine/growth.ts` (puro, zero RNG)
```ts
export interface Growth {
  ceil: Record<SlotId, number>
  form: Record<SlotId, number>   // 0..1
}
FOCUS_ATTRS: Record<Focus, [SlotId, SlotId]>
initGrowth(build, age): Growth             // form = ageMultiplier para todos
advanceGrowth(growth, build, age, focus | null, season): Growth   // 4.3, 4.4 e 4.6
currentBuild(build, growth, age): Build
mentorTeammates(before, after, teamId): { league, best }          // 4.5
```
`focus` nulo (save antigo no meio da temporada) distribui o crescimento por igual e não mexe no teto.

### As fórmulas de `season.ts` não mudam
`currentBuild` devolve uma `Build` com `attributes[s] = ceil[s] × form[s] / ageMultiplier(age, ceil.physical)` e `overall` por `computeOverall` (média arredondada, como hoje). O motor multiplica por `ageMultiplier`, como sempre, e obtém exatamente `ceil × form`. Até 29 anos o multiplicador não depende do físico, e depois de 26 a forma é uniforme, então a conta fecha em todas as idades.

A forma das fórmulas fica intacta, mas o comportamento muda: cada atributo passa a ter ritmo próprio. **Ok explícito do dono dado na aprovação deste documento (2026-12-22).**

`archetype` continua o do draft, sem recalcular. **[proposta]** Mudar de posição no meio da carreira mudaria os bônus de rebote e assistência.

### `state.ts`
- Campo novo `growth: Growth | null`. `build` continua sendo a build do draft, imutável: é a base dos limites −4/+8.
- Seletor `activeBuild(state)`: `currentBuild(...)` quando há `growth`, senão `build`. Substitui **todo** uso de `state.build!` no motor a partir de `CHOOSE_OFFER`. O draft e a oferta inicial seguem com `build`.
- `CONFIRM_BUILD` cria `growth`.
- `pendingFocus` hoje é zerado em `closeRegularSeason`; passa a viver até `finishPostseason`, que grava o foco na temporada.
- `SeasonResult` ganha `focus?: Focus` e `ovr?: number` (overall efetivo daquele ano), opcionais.
- `ADVANCE` aplica `advanceGrowth` e, se for o caso, `mentorTeammates`, depois do `advanceOffseason`.
- `Headline` ganha `{ kind: 'mentor'; playerName; from; to }`, para o companheiro que mais evoluiu, comparando a liga antes e depois da offseason. Vem primeiro na lista.

O balanço mostra o antes e depois chamando `advanceGrowth` direto. É determinístico e sem RNG, então não precisa de estado extra.

### RNG
Nenhuma chamada nova, removida ou reordenada. `rngCalls` continua válido.

### Save: `thegoat:v7` permanece, sem bump
Carreiras em andamento sobrevivem. Em `loadState`:
- `build` presente e `growth` ausente, depois do draft: `growth = initGrowth(build, age)`. O valor atual de cada atributo fica igual ao de hoje.
- Temporadas antigas sem `ovr`: gráficos usam `effectiveOverall(build.overall, s.age, build.attributes.physical)`, como hoje.
- Save no meio dos playoffs com `pendingFocus` nulo: cai no caso `focus` nulo acima.

## 7. Telas

Conteúdo e regra; o visual final segue a direção da outra sessão. Toda string em `pt.json` e `en.json`.

**Pré-temporada.** Cada foco mostra o que cresce e o efeito no time, antes da escolha:
```
PONTUAÇÃO                       +2 PPG na temporada
Arremesso 3PT  68 → 75 (teto 87)   Finalização 77 → 85 (teto 99)
```
A projeção vai do valor de hoje ao da temporada seguinte, com `advanceGrowth` e teto parado. O foco pré-selecionado passa a ser o da temporada anterior; na primeira, continua Pontuação. **[proposta]**

**Balanço da temporada**, logo abaixo do banner, antes das estatísticas. **[proposta]**
```
SUA EVOLUÇÃO                          OVR 76 → 80
Arremesso 3PT   85 → 93   teto 91 → 93 ▲
Finalização     93 → 99   teto 99
Os outros seis  +2 em média
PTS 15,2 → 19,3
"Olheiros já falam: você pode passar do que se esperava."
```
`PTS` compara a temporada anterior com a que acabou. Na 1ª temporada não há comparação: a linha mostra só o valor do ano, e a evolução dos atributos já dá o antes e depois. Atributos e OVR vão do valor desta temporada ao da próxima.

Uma frase só, escolhida nesta ordem **[proposta]**:
1. passou o valor original da lenda de quem roubou o atributo ("Você passou Fulano no rebote");
2. chegou ao teto;
3. teto subiu;
4. teto caiu;
5. projeção da próxima temporada;
6. depois dos 26, auge ou queda.

**Notícias da pré-temporada.** "Com você no time, Fulano evoluiu: 71 → 73."

**Hub.** Barras com o valor atual e uma marca no teto, no lugar do valor de auge. Trajetória usa `season.ovr`.

**Outros leitores de `build` que passam a usar `activeBuild` ou `season.ovr`:** `Minigame.tsx` (alimenta `Shot`, `Playbook`, `FreeThrows`), `LeaguePanels.tsx` (`TrajectoryBars`), `Season.tsx` (`FreeAgency`, `RetireDecision`). `AttrDraft.tsx` e `lab.tsx` ficam como estão.

**Guias pt/en:** `guia-atributos`, `guia-modos`, `como-jogar` e espelhos em `en/`, onde descreverem atributos ou foco como fixos.

## 8. Recalibração

### Já medido na simulação descartável
A linha de base reproduziu o harness atual. Jogadas seguras, sem trocas, até os 40 anos.

**Lenda por treino**, com a regra completa e drafts simulados (N=300 por linha):

| Foco em todas as temporadas | Nota ≥ 750 | Nota ≥ 950 (corte atual) | Anéis por carreira |
|---|---|---|---|
| Pontuação | 5,3% | 1,3% | 0,78 |
| Defesa | 4,7% | 0,7% | 0,85 |
| Liderança | 5,3% | 1,7% | 0,87 |
| Saúde | 3,7% | 0,3% | 0,94 |
| Alternando os 4 | 7,7% | 0,7% | 0,84 |
| **Média dos 4 focos fixos (N=1200)** | **4,8%** | 1,0% | 0,86 |

Na faixa de overall que as pessoas tiram, os quatro treinos ficam equilibrados e as diferenças cabem na margem de erro (cerca de ±2,5 pontos por linha). Pontuação só dispara em builds teóricas: numa versão próxima da regra final, a build 95 virou lenda em cerca de 60% das carreiras com pontuação e 25 a 29% com liderança (hoje: 31% e 13%).

**GOAT, build 99 (N=600, trava < 2%):** pontuação 1,7% (hoje 1,5%); liderança, com o reforço dos companheiros, 0,5%. Nos 1.500 drafts simulados, nenhum GOAT.

**Evolução (N=150, treino de pontuação):** o ppg mediano da 3ª temporada vai de 7,0 para 10,1; o overall de teto mediano no fim, de 82 para 84.

**Política do draft simulado**, que a trava nova deve repetir: a cada carta, roubar o atributo livre com maior vantagem sobre a média daquele atributo em `PLAYERS`; se o valor for menor que 84 e houver sorteio extra, usar o sorteio. O resultado bate com os drafts reais (p10 78, mediana 82, p90 86, máximo 89; reais 77, 82, 86 e 89).

### Passos
1. **Testes unitários de `growth.ts`:** a soma da forma segue `8 × ageMultiplier`; tudo em 1 aos 26; limites −4/+8 e 40/99; foco nulo; `currentBuild × ageMultiplier = ceil × form` em todas as idades; `growth` recém-migrado reproduz atributos e overall de hoje, com tolerância de ponto flutuante.
2. **Adaptar o harness:** `startState` precisa criar `growth`. Sem isso ele testaria o caminho antigo e passaria à toa. O teste de carreiras aleatórias em `tests/engine/verdict.test.ts` chama as funções de `season.ts` direto, com build fixa: continua valendo como teste das fórmulas, mas não cobre a evolução. Quem cobre é a trava do passo 4.
3. **Rodar as travas atuais sem mexer nelas:** 83 lenda < 15%; 95 lenda > 20% e MVP > 50%; 79 com ppg de pico entre 12 e 19; 99 com ppg de pico entre 26 e 34 e GOAT < 2%; 95 ousado com GOAT < 4%.
4. **Trava nova com drafts simulados:** N=1200, 300 por foco, mesma política descrita acima. Lenda entre 3% e 7% na média dos quatro, GOAT < 2%. O corte de lenda sai daqui, testado entre 700 e 800, e precisa ficar acima do de superstar (650).
5. **GOAT com liderança:** build 99, N=600, < 2%. É o único foco que reforça o time de forma permanente, e o harness atual só joga com pontuação.
6. **Equilíbrio dos focos:** na população do passo 4, nenhum foco pode gerar mais que o dobro de lendas de outro, já descontada a margem de erro. Se gerar, levar os números ao dono antes de ajustar. **[proposta]**

### Se a trava do GOAT estourar
A folga com pontuação é pequena: 10 carreiras em 600, e o máximo permitido é 11. Nas builds 99, reduzir o limite do teto não adianta, porque elas já estão em 99.
- **Estourou com pontuação (99 ou 95 ousado):** ajustar as constantes de `computeTitleProb`, sem mudar a forma, e rodar de novo todas as travas, porque isso mexe nos títulos de todas as builds.
- **Estourou só com liderança:** companheiros de +2 para +1.
- **Nunca** o gate nem o corte de 1950.

`npm test`, `npx tsc -p tsconfig.app.json --noEmit` e `npm run test:calibration` antes do commit final.

## 9. Como saber se funcionou

`season_done` ganha `focus` e `ovr`. Comparar, com a mesma consulta da linha de base, a parcela das sessões que termina a 1ª temporada e para nela (50 de 166, 30%) e a que para até a 3ª (88 de 166, 53%). Outras mudanças lançadas no mesmo período vão confundir a leitura.

## 10. Duelo 1v1

- **Funciona em 3 temporadas começando aos 19:** o par treinado chega ao teto, e o teto sobe até 6 pontos. Overalls parecidos terminam com perfis bem diferentes (93 de arremesso e 80 de defesa, ou 72 e 99).
- **Começando aos 24, como o duelo propõe, a evolução fica fraca.** O par chega ao teto depois de 1 temporada, e ao fim da 3ª os outros seis também. Sobra só a mudança do teto, de até 6 pontos em 2 atributos.
- As 3 temporadas (24, 25 e 26) contam para o potencial, porque a regra inclui os 26 anos.
- É determinístico: depende só da build, dos focos e dos resultados.

**Pendência do duelo, não deste documento:** escolher entre começar aos 19 com números baixos, aos 24 com pouca evolução, ou ter uma curva própria. `initGrowth(build, age)` aceita qualquer idade inicial.

## 11. A critério de quem implementar

Nomes internos, textos finais das frases em pt/en, componentes das telas e divisão em commits. Constantes de 4.3 a 4.5 ficam juntas no topo de `growth.ts`.
