# Asfalto: a nova cara do The GOAT

**Data:** 2026-12-22 · **Estado:** aprovado pelo dono em 2026-12-22 · **Implementação:** não iniciada

Marcação: **[dono]** = escolhido pelo dono na conversa. **[proposta]** = decisão minha, para o dono conferir. **[construtor]** = quem implementar decide.

Referência visual: [`docs/design-handoff/asfalto/`](../../design-handoff/asfalto/). `inicio-draft-arquetipo.jpg` e `minigames.jpg` mostram as seis telas. `index.html#asfalto`, aberto no navegador, é o mockup jogável. Ele compara cinco direções e uma mistura; só vale a Asfalto (código com a letra `D` em `novas.js`, `mini.js` e `mini.css`; bonecos em `rig.js`).

## 1. O que é e por quê

O jogo tem hoje cara de jornal antigo: fundo bege, tinta preta, manchete vermelha. Funciona, mas não parece basquete, e toda lenda aparece igual (nome e um anel com as iniciais).

Pedido do dono: mais animação, partículas e efeitos, uma tela mais bonita, "uma estética mais basquetebolística". Ele viu cinco direções e uma mistura, todas jogáveis, e escolheu a **Asfalto**. **[dono]** A mistura caiu por ser "muito colorida, muito chamativa". **[dono]**

A ideia: uma quadra de rua à noite. O jogo inteiro é desenhado a giz no asfalto, sob a luz de um poste, e os títulos são pichados. Cada lenda tem corpo, pose e uniforme da época dela.

Há também uma razão nos números. De 15 a 21/12/2026: 459 visitas ao início, 324 começaram, 208 terminaram o draft, 153 passaram da tela de arquétipo, 101 fecharam a primeira temporada, 21 chegaram ao veredito. Perto de 70% no celular. Um quarto dos que terminam o draft sai na tela de arquétipo, em cerca de 4 segundos. Nas sessões do mesmo período (medido em 22/12), 191 chegaram a essa tela, 132 tocaram no botão e as 132 avançaram; as outras 59 saíram sem que nenhum toque chegasse ao botão. Então o botão funciona. Sobram duas explicações, e os dados não separam uma da outra:
- a tela não convence: devia ser a recompensa e é uma lista de barras, com os pontos fracos em vermelho;
- um anúncio fixo no rodapé cobre o botão no celular, e o toque vai para o anúncio.

O desenho novo trata das duas (§6, etapa 1).

## 2. Metas

**Metas**
- Reconhecer o jogo por um print, sem ler o nome.
- Cada lenda diferente da anterior na tela do draft.
- A tela de arquétipo vira prêmio: mostra quem o jogador criou antes de mostrar o que falta nele.
- Mesmo vocabulário visual em todas as telas, minigames incluídos, e pronto para o duelo 1 contra 1 e para a evolução de atributos.

**Fora do escopo**
- Regras, fórmulas, calibração, RNG e save. `src/engine/` não muda.
- O problema de rolagem do draft, tratado em outra sessão.
- Mecânica do duelo e da evolução. Aqui só entram as peças visuais que as duas vão usar (§9).
- Som e modo claro.

**Se acontecer, falhou, mesmo funcionando**
- Voltou a ficar colorido.
- O jogador atravessa telas escuras e beges na mesma carreira.
- Texto corrido ou número de comparação em letra de spray.
- A animação faz esperar para jogar, ou o jogo engasga em celular mediano.

## 3. Limites

- Sem foto nem logo reais da NBA. Nomes, sim. Os bonecos são desenho próprio e representam uma época e um estilo de jogo; não são retrato de ninguém.
- Todo texto visível em `pt.json` e `en.json`, com as mesmas chaves.
- Vite, React e CSS puro. Nenhuma dependência nova.
- O ritmo do lance a lance é conteúdo e continua com a animação desligada.
- O Windows do dono informa "movimento reduzido". Uma animação que só existe em CSS atrás dessa regra nunca aparece para ele.
- `--ad-h` é a altura reservada no rodapé para anúncio. Hoje vale 0, ou seja, nada está reservado. Toda tela nova precisa funcionar também com 60 px.
- `tests/e2e-playthrough.mjs` encontra elementos por classe, por `data-testid` e por texto visível. As classes ficam; muda a aparência delas. Onde um texto mudar, o teste muda junto. Ele também trata qualquer `<canvas>` como tela de veredito: passa a procurar `.verdict-screen`, para a poeira e o cartão poderem usar canvas em outras telas.

## 4. Caminhos considerados

| Caminho | Prós | Contras |
|---|---|---|
| **1. Base escura primeiro, depois tela por tela** | O jogo fica coerente desde o primeiro dia; dá para medir cada etapa | Por um tempo, telas ainda não refeitas têm a cor nova e o desenho antigo |
| 2. Uma tela completa por vez | A primeira tela sai perfeita | O jogador passa do escuro ao bege no meio da carreira |
| 3. Tudo de uma vez | Estreia mais bonita | Demora mais e não dá para saber o que fez as pessoas ficarem |

Recomendei o 1 e o dono deixou comigo: "siga como achar melhor". **Vale o 1.**

## 5. As regras da Asfalto

### 5.1 Cor

Três cores com função. O resto é claro ou escuro.

| Papel | Nome | Valor | Contraste no fundo |
|---|---|---|---|
| Fundo | `--bg` | `#1C1E22` | |
| Cartão, faixa | `--surface` | `#25282E` | |
| Selecionado leve, hover | `--surface-2` | `#2F333A` | |
| Texto e traço de giz | `--text` | `#F4F1E8` | 14,8 |
| Texto secundário | `--text-dim` | `#B4B2AA` | 7,9 |
| Borda de controle inativo | `--line` | `#7C818A` | 4,3 |
| Filete decorativo | `--line-soft` | `#3E434B` | |
| Laranja | `--accent` | `#FF6B1F` | 5,9 |
| Texto sobre laranja ou giz | `--on-accent` | `#17181B` | 6,2 no laranja |
| Laranja claro, para texto pequeno | `--accent-soft` | `#FFB48A` | 9,7 |
| Adversário | `--rival` | `#8EC5FF` | 9,2 |
| Luz do poste | `--lamp` | `#FFB45E` | só em brilho |

- **Laranja** é o que é seu, o que você pode pegar agora e o botão principal. Um botão laranja por tela.
- **Azul-claro** é o adversário e nada mais.
- **Erro, derrota e perda não ganham cor própria.** O que deu certo é cheio; o que deu errado é só contorno, com um X de giz e a palavra. Assim o vermelho atual some sem perder a informação, e quem não distingue cores lê igual. **[proposta]**
- Laranja sobre giz não passa no contraste (2,5). Em peça selecionada, de fundo giz, texto e número são escuros. O mockup errava isso no "96".

Os nomes atuais (`--paper`, `--ink`, `--red`) descrevem o jornal, e `--ink` serve hoje de texto e de fundo. Trocar só os valores deixaria texto claro em fundo claro. A etapa 0 migra cada uso para o papel certo e apaga os nomes antigos. **[proposta]**

| Hoje | Passa a ser |
|---|---|
| `--ink` como texto, traço ou barra | `--text` |
| `--ink`, `--ink-2`, `--ink-3` como fundo de faixa ou botão escuro | `--surface`, `--surface-2`, `--line-soft` |
| `--paper`, `--paper-2` como fundo de tela | `--bg` |
| `--paper-3` | `--surface` |
| `--red` em título, número em destaque, foco, você nos minigames | `--accent` |
| `--red` em erro, atributo baixo, lance perdido | contorno e X, como acima |
| `--ink` como adversário nos minigames | `--rival` |
| `--accent-warm` | `--accent` se é seu, `--text` se é relógio |
| `--dim`, `--body-dim`, `--on-ink-dim`, `--on-red-dim` | `--text-dim` |
| `--rule`, `--rule-soft`, `--track` | `--line-soft` |

### 5.2 Letra

- **Rubik Spray Paint**: título de tela, nome da lenda, arquétipo, desfecho e **um** número de destaque por tela (Overall, escolha do draft). Mínimo de 28 px, em maiúsculas. Mais nada.
- **Barlow Condensed** (500, 600, 700): todo o resto. Texto corrido a partir de 16 px, rótulo a partir de 13 px. Números de tabela e placar com largura fixa.
- **Barlow** (400, 600): só nos parágrafos das páginas de texto (guias, sobre, privacidade), onde a condensada cansa.
- O nome digitado pelo jogador fica em Barlow Condensed, porque pode ter caractere que o spray não tem.
- O spray completo pesa 120 KB; pedindo ao Google Fonts só maiúsculas, acentos do português, dígitos, `ª` e hífen, cai para 52 KB. Entram também apóstrofo e ponto, por causa de nomes como O'Neal e World B. Free. Com os três pesos da Barlow Condensed (66 KB), o app baixa perto de 118 KB. Medido em 22/12/2026.
- Os rótulos em maiúsculas de máquina de escrever saem. Elas estão digitadas nos arquivos de texto: 234 das 719 frases em pt e 214 em en. A etapa 0 passa todas para texto normal, com inicial maiúscula, sem mudar o que dizem. Siglas (PTS, MVP, PPG) ficam. A seta do botão "Retomar" sai. O ponto no meio (`·`) fica só onde separa dados curtos. **[proposta]**

### 5.3 Material

- Fundo com grão de asfalto em imagem repetida, sem filtro calculado na hora, e a luz do poste vindo do alto, à direita.
- Traço de giz de 3 px, cantos irregulares (`12px 7px 14px 8px`).
- Linhas de quadra de giz como desenho de fundo: meia-lua, garrafão, círculo central. Alambrado só no início, no Arremesso e na Muralha.
- Botão principal: laranja, texto escuro, 56 px de altura. Os demais: contorno de giz. Quando a tela tem um `btn--ink` sozinho, ele é o principal e fica laranja; se houver um `btn--primary` junto, `btn--ink` vira contorno. **[proposta]**
- Desativado: contorno tracejado em `--line`.

### 5.4 Bonecos

Um componente desenha todos, a partir do `rig.js` do mockup: contorno de giz, corpo escuro, uniforme laranja (seu ou da lenda) ou azul-claro (adversário).

- **Pose** vem do atributo mais alto; empate segue `SLOT_ORDER`. Já existem finalização, drible, três, defesa, gancho (serve para físico) e guarda. Faltam **passe**, **rebote** e **clutch**.
- **Época** define calção, meia, cabelo e acessório. Já existem 60, 70, 80, 2000 e 2010. Faltam **50, 90 e 2020**.
- São 200 lendas para 64 combinações. Um número derivado do `id` escolhe lado, corte de cabelo da época, faixa, munhequeira e manga; o físico engrossa o corpo. A mesma lenda sai sempre igual. **[proposta]**
- **Camisa de lenda sem número.** O banco de dados não tem os números reais, e um Jordan com 47 quebra o encanto. O número aparece no seu jogador, que escolheu o dele. **[proposta]**
- **No Modo GOAT**, que esconde os valores, toda lenda usa a pose de guarda. A pose pelo atributo mais alto entregaria a resposta. **[proposta]**
- Seu jogador: pose do seu maior atributo, uniforme dos anos 2020, seu número.

### 5.5 Movimento

Quatro gestos, sempre os mesmos:

| Gesto | Onde | Duração |
|---|---|---|
| **Desenhar a giz** | bonecos e linhas da quadra ao entrar | até 0,9 s |
| **Pichar** | títulos, da esquerda para a direita | 0,5 s |
| **Riscar** | X laranja sobre a lenda roubada | 0,35 s |
| **Poeira de giz** | roubo, cesta, toco e revelação | até 1,2 s, no máximo 60 grãos |

- Nada bloqueia o toque: o botão responde desde o primeiro quadro, e tocar na tela leva ao fim da animação.
- Em repouso, só a poeira na luz do poste, no início (até 14 grãos, parada com a aba escondida).
- Sem confete, brilho holográfico, zoom, tremor de tela ou paralaxe.
- **Liga e desliga dentro do jogo.** "Animações" fica no início e no painel de carreira, ao lado do cronômetro. Vem ligada para todos, mesmo com o sistema pedindo movimento reduzido: é o que faz o dono ver o próprio jogo, e segue a decisão 17 do `HANDOFF.md`. Desligada, os quatro gestos e as transições de enfeite vão direto ao quadro final. Continua o que é conteúdo: sorteio de nomes, números contando, jogos entrando um a um, lance a lance, relógio e roleta do veredito. A chave não entra nos ganchos de tempo de `useMotion.ts`. A escolha fica guardada fora do save e sobrevive a uma nova carreira. **[proposta]**
- As regras de `prefers-reduced-motion` do CSS atual passam a obedecer a essa chave.

## 6. Telas, em ordem de prioridade

Cada etapa tem plano, revisão e PR próprios. As etapas 0 e 1 vão ao ar juntas: a base sozinha seria só uma troca de cor. As demais podem ir uma a uma. Quem publica é o dono. **[proposta]**

Tamanhos de conferência: 390×664 (celular com a barra do navegador aberta), 390×664 com `--ad-h` em 60 px, 390×844 e 1440×900. Em 360 de largura nada pode sair da tela.

### Etapa 0. Base

Todas as telas com fundo, letra, botões, bordas, cartões, tabelas e barras novos, sem mudar a disposição. Os 33 ícones e os 30 brasões de time trocam só de cor; nenhum é redesenhado. Inclui a chave de animações, o componente de boneco com as poses e épocas que faltam, os quatro gestos, as páginas de texto, a parte fixa do `index.html`, o `theme-color`, o manifesto e as cores do cartão de compartilhar.

O primeiro passo da etapa é uma folha com todos os bonecos, poses e épocas, no tamanho do celular. O dono aprova a folha antes de qualquer tela depender dela.

`docs/DESIGN.md` descreve um visual dourado de dois ciclos atrás. A seção 7 dele é reescrita com o §5 daqui.

### Etapa 1. Draft das lendas e arquétipo

**Anúncio fixo.** Só o dono enxerga, no painel do AdSense, se o anúncio de rodapé ("âncora") está ligado. Se estiver, a recomendação é desligá-lo antes de publicar esta etapa: no draft falta altura, e a comparação de antes e depois ficaria misturada com ele. Se ele ficar ligado, `--ad-h` passa a reservar a altura do anúncio. **[proposta]**

**Draft.** Uma tela só, sem rolar em 390×664. Com 60 px de anúncio ela pode rolar, mas o botão de roubar fica visível.

```
Rodada 3 de 8              ▬▬▬▭▭▭▭▭
ALLEN                      Anos 2000
IVERSON
            ( boneco, meia-lua )
──────────────────────────────────
[ Arremesso 3PT 68 ] [ Finalização 85 ]
[ −1 em Rebote     ] [ −2 em Rebote   ]
        ... 4 linhas de 2 ...
[     Roubar Drible 96      ] [ Outra ·2 ]
```

- Os 8 atributos cabem em 2 colunas. Cada peça traz nome, preço e valor da lenda. Se o valor que fica com você for menor, uma linha diz "vira 94".
- Já roubado: contorno tracejado e "Já é seu".
- O botão de roubar está sempre no mesmo lugar, desativado até a escolha. Hoje ele aparece depois e empurra a tela. A correção da rolagem do draft está com outra sessão e ainda não apareceu em nenhum branch. O plano desta etapa começa conferindo isso: se ela já entrou, o comportamento dela fica; se não, avisar aquela sessão antes de mexer em `AttrDraft.tsx`.
- Trocar de lenda é um botão menor ao lado, com quantas trocas restam.
- O boneco ocupa a altura que sobrar, no mínimo 130 px. Abaixo disso a tela rola.
- A média projetada aparece junto do botão quando há escolha.
- Roubo: X laranja sobre a lenda, poeira, peça preenchida. A próxima lenda é desenhada em seguida. O sorteio de nomes de 0,7 s continua; o boneco começa quando o nome para.
- Desktop: boneco à esquerda, atributos à direita, até 1040 px de largura.

**Arquétipo.** A ordem muda: quem você é, de onde veio, o que custou, seguir.

```
80 Overall
          ( seu boneco no círculo central )
              PONTUADOR
  Você existe para marcar pontos...
  O preço: Rebote 57 e Defesa 62.
 [ Clutch 97    ][ Drible 96     ][ 3PT 95        ]
 [ de K. Bryant ][ de A. Iverson ][ de S. Curry   ]
 [          Ir para o Draft da NBA          ]
  Ver os 8 atributos
```

- As três peças são seus maiores valores finais e de quem vieram.
- "O preço" cita os dois menores atributos abaixo de 70 e, se houver mais, "e mais 2". Sem nenhum, usa a frase que já existe.
- O botão aparece sem rolar em 390×664, com e sem os 60 px de anúncio. A lista completa abre abaixo dele, então nada do que existe hoje se perde.
- Sequência: círculo, boneco, Overall contando, nome pichado, poeira. Até 1,6 s, com o botão ativo desde o começo.

### Etapa 2. Início

Alambrado, linhas da quadra, `THE` em giz e `GOAT` em laranja pichados, seu boneco subindo para a enterrada, frase e botão. Com carreira salva, "Retomar" é o botão laranja e "Nova carreira" vira contorno. Os três passos, idioma, cronômetro, animações e links ficam abaixo. "EDIÇÃO ÚNICA · Nº 1" sai, porque era piada de jornal. O texto para buscadores não muda. Desktop: título e botões à esquerda, boneco à direita.

O título é texto de verdade e aparece em Barlow Condensed até o spray carregar, no mesmo espaço reservado.

### Etapa 3. Minigames

Motor, regras e controles não mudam. Muda o desenho.

- **Arremesso:** mesma vista lateral. Você, o marcador azul-claro, tabela e rede de giz, mira pontilhada de giz.
- **Jogada:** mesma vista de cima. Você e os companheiros são círculos laranja numerados, os adversários são X azul-claro, as rotas são giz.
- **Muralha:** a câmera sai do alto e vai para trás do seu jogador, como no mockup. As posições do motor (`attX`, `defX`, `attDist`) são as mesmas; só muda como viram desenho. A bola acende quando dá para roubar. **[proposta]**
  - Os lados da tela ficam como hoje: esquerda da tela é esquerda no controle. A câmera atual fica atrás do atacante, então uma virada literal espelharia tudo. "Infiltra à direita" quer dizer direita da tela.
  - Nome do movimento em texto ao lado do atacante, sem o símbolo. A legenda de símbolos existe porque eles não eram entendidos; sem símbolo, ela sai.
  - Tendências e os últimos quatro movimentos num cartão, contenção em outro, relógio no placar. As dicas de gesto ficam no "Está pronto?" e nos botões.
- Condição para a câmera nova: o dono joga a Muralha no `lab.html` e entende para onde o atacante vai tão bem quanto hoje. Se não, ela volta à vista de cima com o desenho de giz.
- Placar, "Está pronto?", lances livres e desfecho seguem a mesma linguagem. Só o nome do minigame usa spray; "Só rede" e os outros gritos ficam em Barlow Condensed, porque em spray se lia "redo".
- Arrastar no palco não pode selecionar texto da página. No mockup isso cancelava o toque seguinte.

### Etapa 4. A carreira

Não há mockup destas telas. Elas usam as peças aprovadas, e a primeira versão montada é mostrada ao dono antes do resto da etapa.

- **Criação** (modo, nome e número): seu boneco veste o número enquanto ele é escolhido.
- **Draft da NBA:** número da escolha pichado, três ofertas em cartões de giz.
- **Pré-temporada:** quatro focos como jogadas de prancheta.
- **Temporada correndo:** jogos entram como marcas numa parede. Vitória cheia, derrota só contorno.
- **Jogo:** placar em cartão de giz, lance a lance em texto limpo. Risco por traços: um para seguro, dois para ousado, três para temerário. Relógio final em laranja.
- **Resultado do jogo:** VITÓRIA, DERROTA ou CAMPEÃO pichado, com o seu boneco comemorando ou de guarda baixa. Poeira só em vitória.
- **Balanço, painel de carreira, propostas e trocas:** tabelas claras no escuro, sua linha em laranja. Títulos ganhos viram marcas de giz na parede.
- **Aposentadoria:** quadra vazia, luz mais baixa. O papel de carta sai.

### Etapa 5. Veredito e o que sai do jogo

- **Veredito:** muro de asfalto, o seu boneco, o nível pichado em laranja depois da roleta de 1,4 s. O fundo vermelho sai. No nível GOAT, e só nele, a luz do poste acende por inteiro. O emoji de cabra fica no texto compartilhado e sai do título.
- **Cartão de compartilhar:** mesma imagem de 1080×1350 e mesmos dados, em Asfalto, com o boneco.
- **Compartilhar o arquétipo:** botão secundário na tela da etapa 1, com a mesma mecânica de imagem do veredito. É o único recurso novo daqui e pode ser cortado sem afetar o resto. **[proposta]**
- Ícone do site, ícones do app e imagem de prévia do link.

## 7. Textos novos

| Chave | pt | en |
|---|---|---|
| `draft.price` (já existe, muda) | −{n} em {slot} | −{n} {slot} |
| `draft.becomes` | vira {n} | becomes {n} |
| `draft.owned` | Já é seu | Already yours |
| `draft.pickOne` | Escolha um atributo | Pick an attribute |
| `draft.rerollShort` | Outra · {n} | Swap · {n} |
| `draft.done.from` | de {name} | from {name} |
| `draft.done.price` | O preço: {list}. | The price: {list}. |
| `draft.done.more` | e mais {n} | and {n} more |
| `draft.done.all` | Ver os 8 atributos | See all 8 attributes |
| `draft.done.share` | Compartilhar arquétipo | Share archetype |
| `settings.motion` | Animações | Animations |

Fora a troca de maiúsculas (§5.2), os demais textos ficam, salvo os que descrevem o desenho antigo, como "ímãs vermelhos" na regra da Jogada. Chaves sem uso saem dos dois arquivos.

## 8. Como saber que ficou pronto

Em cada etapa:
1. `npm test`, `npx tsc -p tsconfig.app.json --noEmit` e `node tests/e2e-playthrough.mjs` passam. A calibração não precisa rodar, porque motor e RNG não mudam.
2. Capturas nos tamanhos do §6, em pt e en, com animações ligadas e desligadas, revisadas uma a uma.
3. Contraste de 4,5 em texto e 3 em título e controle. Foco de teclado visível.
4. Animação sem engasgo com o processador limitado a um quarto. Aumento total de JS e CSS até 25 KB comprimidos, somadas todas as etapas.
5. O dono joga no computador dele, onde o sistema pede movimento reduzido, e vê as animações.

Depois das etapas 0 e 1 no ar, comparar 7 dias com a base de 15 a 21/12: arquétipo para draft da NBA (153 de 208, 74%) e início para começo (324 de 459, 71%). Com esse volume, diferença menor que uns 8 pontos no primeiro par pode ser acaso. Os eventos que já existem bastam.

## 9. O que as outras frentes recebem

- **Evolução e potencial:** barra com valor cheio e um risco de giz no teto; atributo que sobe usa laranja com "+2"; o que cai usa contorno com "−1". A tela de arquétipo tem espaço para o teto nas três peças.
- **Duelo 1 contra 1:** você em laranja, a outra pessoa em azul-claro, dos dois lados da conexão. O protótipo do embate pode usar o componente de boneco e a quadra de giz assim que a etapa 0 estiver pronta, e a câmera da Muralha após a etapa 3.
- **Ordem de entrada:** a etapa 0 toca quase todos os arquivos de `src/ui/` e `src/styles/`. Ela deve entrar no `master` de uma vez, e os outros branches atualizam em cima dela.

## 10. Fica com quem construir

Nomes e divisão de arquivos, técnica da poeira (canvas ou elementos), curvas de animação, geometria das poses e épocas que faltam, projeção exata da Muralha, disposição fina no desktop e divisão em commits.

## 11. Ainda não verificado

- Suavidade em celular de verdade. O mockup só foi testado em navegador de computador com largura de celular.
- Telas da etapa 4 e o veredito não têm mockup.
- Por que as 59 sessões saíram do arquétipo sem tocar no botão. São duas hipóteses (§1).
