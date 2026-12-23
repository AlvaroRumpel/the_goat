# Duelo 1 contra 1 por convite: design

**Data:** 2026-12-22 · **Estado:** aprovado pelo dono em 2026-12-22 · **Implementação:** etapa 0 (protótipo do embate) construída e aprovada pelo dono em 2026-12-22 ("Divertido, segue"). Etapa 1 construída no mesmo dia no branch `claude/duelo-1v1-16968e` pelo plano [`2026-12-22-duelo-1v1-etapa-1.md`](../plans/2026-12-22-duelo-1v1-etapa-1.md), tarefas 1 a 10, e aprovada pelo dono em 2026-12-22: roda só na máquina dele, com `npm run dev:duelo`. Banco na Cloudflare, master e publicação (tarefa 11) pedem OK dele, um a um.

Marcação usada neste documento: **[dono]** = escolhido pelo dono na conversa; **[proposta]** = decisão minha, apresentada ou não, aceita pelo dono ao aprovar o documento; **[construtor]** = quem implementar decide.

## 1. O que é e por quê

Duas pessoas que se conhecem se enfrentam no The GOAT. Uma manda um convite, cada uma monta um jogador, vive 3 temporadas e as duas se encontram num embate jogado de verdade, posse contra posse.

Pedido do dono: código de convite, montar jogador, 3 temporadas, ver a evolução, comparar quem foi melhor e quem foi pior, e jogar um contra o outro. O embate "tinha que ser uma experiência bem bacana".

Por que agora: o convite seria o primeiro canal em que um jogador traz outro. Mais da metade das visitas vem do Google e só 4 sessões tocaram em compartilhar em 30 dias. O tráfego (35 a 85 visitas por dia) não sustenta fila com desconhecidos. Cerca de 70% joga no celular.

**Objetivos**
- Um duelo completo entre dois conhecidos, sem conta e sem exigir os dois online juntos.
- O embate é o clímax: cada um ataca e defende com as próprias mãos.
- As temporadas importam no embate, mas não o decidem.

**Fora do escopo:** desconhecidos, ranking, chat, conta, prêmio, ao vivo, mais de 2 pessoas, dois humanos na mesma liga simulada.

**Seria um fracasso, mesmo funcionando, se:** montar ataque parecesse preencher formulário; o convite travasse a pessoa que ficou esperando; as temporadas decidissem tudo antes do embate; o duelo apagasse ou alterasse a carreira solo salva.

## 2. A cena completa

"Você" cria e "Rafa" recebe.

1. Você toca em **DUELO** na Home, põe nome e número. Nasce um código e um link. Já pode jogar.
2. Você monta o jogador, joga 3 temporadas e monta 5 ataques. Manda o link (antes ou depois disso).
3. Rafa abre o link, vê quem desafiou, põe nome e número e faz o mesmo.
4. Quando os dois têm jogador, temporadas e ataques prontos, sai a comparação das 3 temporadas e a vantagem no placar.
5. Rafa defende os seus 5 ataques. Toca em **AVISAR** e o WhatsApp abre com o mesmo link.
6. Você volta, vê como Rafa defendeu seus ataques, sabe de quantos pontos ele precisa e defende os 5 dele.
7. Resultado, lance a lance. Rafa abre o mesmo link e vê o que você fez.

A regra é simétrica: quem ficar pronto primeiro espera, e cada lado pode defender assim que **os dois** estiverem prontos. Não importa quem criou. Se os dois defenderem ao mesmo tempo, tudo bem: o resultado sai quando as 10 posses terminarem.

## 3. Regras até o embate

| Regra | Valor | Origem |
|---|---|---|
| Cartas | As mesmas lendas, na mesma ordem, para os dois. 2 resorteios, como hoje; resortear só pula para a próxima carta | [proposta] |
| Regras do roubo e do malus | Iguais às da carreira | [proposta] |
| Idade inicial | 22 anos, só no duelo (§3.1) | [dono] |
| Times | 3 ofertas para cada lado (candidato ao título, reconstrução, mercado grande), sem time em comum entre os dois lados | [proposta] |
| Liga | Cada um tem a sua, partindo do mesmo elenco inicial | [proposta] |
| Sorte das temporadas | Independente para cada lado | [proposta] |
| Ritmo | O do modo rápido: escolha do treino, eventos interativos e balanço; sem jogos assistidos | [proposta] |
| Troca de time no meio da temporada | Não aparece; recusada automaticamente | [proposta] |
| Temporadas | 3 | [dono] |

**Por que não 19 anos, como na carreira.** Simulação, ainda sem a evolução, de 150 pares no motor de hoje, modo rápido, um lado roubando sempre o maior atributo e o outro ao acaso (mediana da pontuação por jogo do lado que draftou bem):

| | Começa aos 19 | Começa aos 24 |
|---|---|---|
| Pontos por jogo nas 3 temporadas | 5,5 / 5,7 / 6,0 | 11,2 / 13,0 / 14,7 |
| Termina "Peladeiro" no veredito | 95% | 68% |

Aos 19 os dois seriam novatos com números quase iguais. Nos dois casos o veredito de carreira não serve de placar, então o duelo não usa `computeVerdict`.

**Por que ligas separadas.** `GameState`, `league.ts` e o calendário conhecem um humano só. Pôr dois na mesma liga refaz esse modelo e a contagem de RNG, e ainda obrigaria um a esperar o outro a cada temporada.

### 3.1 Idade inicial: 22 anos [dono]

Medido em 2026-12-22 com o motor do branch `claude/evolucao-potencial-fb07e0`: 60 drafts, 4 focos, 3 times, sempre o mesmo foco nas 3 temporadas. A tabela acima é de antes da evolução, quando a proposta era 24.

| Começa aos | Pontos por jogo (mediana) | Atributos treinados | Os outros seis | Treinar x não treinar, no fim |
|---|---|---|---|---|
| 19 | 4,5 / 4,6 / 4,8 | +19 | +4 | 15 |
| 21 | 5,1 / 5,9 / 7,3 | +16 | +6 | 10 |
| 22 | 6,1 / 7,4 / 9,5 | +14 | +7 | 7 |
| 24 | 9,3 / 11,4 / 13,6 | +10 | +5 | 5 |

Aos 24 a escolha do treino quase some; aos 19 os números da temporada não andam. Aos 22 as duas coisas aparecem. O dono escolheu 22 em 2026-12-22, no lugar dos 24 da primeira versão deste documento.

## 4. Quem foi melhor em cada temporada

Nota da temporada **[proposta]**:

```
nota = ppg + 1 × apg + 2 × rpg
     + (vitórias / 82 − 0,5) × 75
     + 4 × fase alcançada nos playoffs   (fora 0, 1ª rodada 1, semi 2, conferência 3, final 4, campeão 5)
     + 1 × prêmios                        (allstar, mvp, dpoy, scoring, fmvp, mip; sem roy e sem ring)
```

A nota existe só no duelo. Não altera `season.ts` nem `verdict.ts`. As vitórias vêm da tabela final da temporada, não de `SeasonResult`, que não as guarda.

Constantes medidas em 2026-12-22 com o motor da master, já com a evolução: 400 montagens (metade pelo maior atributo, metade ao acaso), 4 focos, 3 times, 3 temporadas começando aos 22. Percentual de temporadas vencidas contra o mesmo jogador com outra escolha:

| Fórmula | Pontuação | Defesa | Liderança | Saúde |
|---|---|---|---|---|
| Primeira versão (1,4 / 1,1 / 45 / 3 / 2) | 59% | 46% | 57% | 38% |
| Esta | 54% | 50% | 56% | 40% |

Por time: candidato ao título 55%, reconstrução 45%, mercado grande 50%. Entre jogadores diferentes, quem montou melhor vence a temporada em 87% das vezes. **Trava de aceitação:** nenhum foco e nenhum tipo de time vence mais de 60% nem menos de 40%. Saúde fica rente ao limite de baixo; se o motor mudar, a trava avisa e ajustam-se as constantes, não a forma.

**Vantagem [dono]:** cada temporada vencida vale 1 ponto no começo do embate. Notas iguais numa temporada: ninguém pontua.

## 5. O embate

Dez posses: cada lado ataca 5 vezes e defende 5 vezes. Os atributos são os que o jogador tem **ao fim da 3ª temporada**.

### 5.1 Montar o ataque
Para cada posse, de 1 a 3 dribles e uma finalização **[proposta]**:

- **Dribles:** cruzar para a esquerda, cruzar para a direita, giro, hesitação, entre as pernas (`crossL`, `crossR`, `spin`, `hesi`, `legs` da Muralha).
- **Finalizações:** arremesso de 3 (vale 3), infiltrar pela esquerda ou pela direita (2), finta e arremesso (2).

Cada drible tem um ganho e um risco, para a escolha ter graça **[proposta]**:

| Drible | Ganho | Risco |
|---|---|---|
| Cruzar | Desloca para o lado escolhido, rápido | Expõe a bola por pouco tempo |
| Entre as pernas | O próximo movimento sai mais rápido e desloca mais | Expõe a bola por mais tempo |
| Giro | O maior deslocamento, sem expor a bola | O mais lento: a defesa tem tempo de se recompor |
| Hesitação | Quebra o ritmo: quem desliza cedo demais fica fora de posição | Não desloca; contra quem espera parado, só gasta um drible |

O mesmo drible não pode se repetir em seguida. **Trava:** contra a mesma defesa mediana, nenhuma sequência rende mais de 15% acima da média das outras.

Os 5 ataques são montados antes de ver qualquer dado do outro lado e não mudam depois de enviados. "Ver como ficou" mostra a sequência animada contra um defensor parado, sem dizer a chance de cesta. É preciso ter pelo menos 2 finalizações diferentes entre os 5 ataques, para a defesa não acertar no automático.

### 5.2 Defender
São os mesmos comandos e a mesma leitura da Muralha (`src/engine/minigames/defense.ts`): deslizar, contestar, roubar. O motor é **derivado** dela, não uma simples troca da origem dos movimentos, e a Muralha do Arcade não muda. As diferenças:

- O ataque segue a lista à risca. Um roubo errado custa uma pausa ao defensor, mas não insere drible extra no ataque.
- Defensor no ar não faz o ataque mudar de finalização.
- A finta sempre termina em arremesso.
- A infiltração contida termina em finalização marcada.

Cada jogada tem uma resposta e um risco:

| O ataque faz | A defesa responde com | Se errar |
|---|---|---|
| Cruza ou passa entre as pernas (bola exposta) | Roubar | 2ª tentativa errada na posse = falta, 2 lances livres |
| Infiltra | Ficar na frente | Batido: bandeja fácil |
| Arremesso de 3 | Contestar | Arremesso livre |
| Finta | Não pular | Cai na finta: arremesso livre, ou falta |

A posse sempre termina: não existe passe nem estouro de tempo.

### 5.3 Atributos
Reaproveita `attrMods` e `skillOf` onde couber:

- Ataque: controle de bola acelera os dribles e protege do roubo; arremesso de 3, finalização e decisão definem a chance de cesta (3 pontos, infiltração, e finta, nessa ordem).
- Defesa: físico define a velocidade do deslize; defesa define a chance de roubo e de toco.

Rebote e passe não entram no embate. Eles já contam na nota da temporada.

### 5.4 Chance de cesta
`chance = base da finalização + habilidade do atacante − qualidade da marcação`, limitada entre 5% e 95%, sorteada com `Rng` local semeado por (seed do duelo, lado, posse). As constantes saem do protótipo **[construtor]**, dentro destes alvos **[proposta]**:

- Jogadores iguais e defesa mediana: cerca de 1 ponto por posse, uns 5 por embate.
- Defesa parada, sem tocar em nada: o ataque marca bem mais (alvo de 1,4 ou mais por posse).
- Contra a mesma defesa mediana, nenhuma finalização rende mais de 20% acima da média das outras duas.

### 5.5 Placar final
Vantagem + pontos dos 5 ataques. Maior soma vence. Empate: vence quem ganhou mais temporadas; persistindo, a maior soma das 3 notas; persistindo, empate declarado.

Conta feita entre jogadores iguais, com cerca de 5 pontos por lado: quem venceu 2 temporadas a 1 ganha o embate em 65% das vezes, e quem venceu 3 a 0 em cerca de 82%. As temporadas pesam e a virada continua possível.

### 5.6 Formato 3 + 2 + 1 (2026-12-23, muda o tamanho do embate) [dono]
O dono achou 5 posses repetitivas e pediu 3, com 2 arremessos e 1 tática. Vale sobre o que este documento diz de "5 posses", "5 ataques" e placar.

- **Arremesso, duas rodadas de 5 bolas:** livre e com marcador. Mesmas distâncias para os dois. Só a mira decide; o atributo só alonga a guia.
- **Tática, uma jogada na prancheta:** mesmo time, mesma defesa. Nota de 0 a 100 pelo espaço criado e pela habilidade de quem arremessa; perder a bola dá zero.
- **Placar:** temporadas vencidas + desafios vencidos (1 ponto cada, empate não dá ponto) + pontos dos 3 ataques. Desempates como no §5.5.
- **Quando:** cada um joga os desafios sozinho, antes de montar os ataques. A comparação aparece junto com a das temporadas, quando os dois terminam.
- **Abordagens:** desafios contra o outro ao vivo (exigiria os dois juntos), só comparar sem ponto (perde a graça), ou valendo 1 ponto, a escolhida por nós, a confirmar com o dono.

## 6. Quando alguém some

| Situação | O que acontece |
|---|---|
| Ninguém aceita em 7 dias | O convite vence e é apagado do servidor. O jogador montado continua no aparelho de quem criou, que pode gerar **outro convite com ele** (mesma seed, código novo) |
| O convidado entrou e um dos dois não ficou pronto em 7 dias desde a entrada | O duelo se encerra sem vencedor. Quem ficou pronto pode gerar outro convite com o mesmo jogador |
| Um já defendeu e o outro não termina a defesa em 3 dias | Quem espera ganha o botão **FECHAR COM O COMPUTADOR**. Até ele tocar, o outro ainda pode jogar |
| Duelo terminado | Fica acessível por 30 dias depois do resultado e então é apagado |
| Os dois ficaram prontos e o duelo não terminou, seja quem for que parou | 30 dias depois de os dois ficarem prontos, encerra sem vencedor e é apagado |

A defesa do computador usa os atributos do ausente e uma política fixa e determinística, de força mediana. As posses que o ausente já defendeu valem. O resultado mostra que aquelas posses foram do computador.

Os prazos contam no relógio do servidor. Não há aviso automático: não pedimos e-mail nem telefone. O botão AVISAR abre o compartilhamento do aparelho com texto pronto e o link.

## 7. Telas (conteúdo, sem estilo)

A aparência vem da sessão de personalidade visual. Aqui só o que cada tela precisa dizer.

```
HOME                 [ NOVA CARREIRA ]  [ DUELO ]     Duelos em aberto: "Rafa · sua vez"
CRIAR / ENTRAR       "Você desafiou" | "Alvaro te desafiou"  · nome · número · [COMEÇAR]
CONVITE              código + [ENVIAR CONVITE] [COPIAR] · "Você já pode jogar"
MONTAGEM             a tela de hoje + "Vocês dois recebem estas mesmas lendas"
TIME                 as 3 ofertas de hoje, sem posição de draft
TEMPORADA (x3)       treino → evento, se houver → balanço curto · T1 T2 T3
ATAQUES              ataque n de 5 · dribles 1-3 · finalização · [VER COMO FICOU] [PRÓXIMO] → revisar → [TRAVAR]
ESPERA               o que falta e de quem · [AVISAR] · prazo
COMPARAÇÃO           T1, T2, T3 lado a lado: nota, números, prêmios, evolução → "Você entra com 2 x 1"
SUA DEFESA           "Rafa parou 3 dos seus 5" (replay) → "Rafa precisa de..." → 5 posses
RESULTADO            placar, vencedor, melhor lance, evolução dos dois · [REVANCHE] [COMPARTILHAR]
ERROS                código não existe · convite vencido · já tem duas pessoas · sem internet (tentar de novo)
```

Placar durante a posse:

```
 POSSE 3 DE 5        ALVARO 7 x 6 RAFA
 Rafa ataca · você defende       [ ← ] [ CONTESTAR ] [ ROUBAR ] [ → ]
```

A primeira posse de cada pessoa tem o cartão de regras que o Arcade já usa. A pessoa pode sair entre posses e retomar. As telas precisam funcionar por toque e por teclado, como a Muralha hoje.

## 8. Abordagens consideradas

**Embate**
| Opção | A favor | Contra |
|---|---|---|
| Plano contra plano, os dois assistem | Mais simples, resultado imediato | Ninguém joga no clímax |
| **Posse contra posse [dono]** | Humano contra humano sem horário marcado | Quem termina primeiro precisa voltar uma vez |
| Ao vivo | Mais emocionante | Atraso e queda de rede estragam dribles de meio segundo; exige horário |

**Onde guardar**
| Opção | A favor | Contra |
|---|---|---|
| Tudo no link | Sem servidor, sem custo | Links longos, até três trocas manuais, sem prazo garantido |
| **Cloudflare: Pages Functions + D1 [dono]** | O site já está lá, código curto, um link só | Primeiro backend do projeto; sem região na América do Sul |
| Supabase | Região em São Paulo | Plano grátis pausa após 7 dias de pouca atividade; o pago parte de US$ 25/mês |

Limites consultados em 2026-12-22: 100 mil requisições por dia e 10 ms de CPU por requisição no plano grátis dos Workers, que as Pages Functions compartilham; D1 grátis com 5 milhões de linhas lidas e 100 mil escritas por dia. Passou do limite diário, as chamadas do duelo falham até 00:00 UTC; páginas estáticas não contam. Plano pago: a partir de US$ 5/mês.
Fontes: [limites](https://developers.cloudflare.com/workers/platform/limits/), [Pages Functions](https://developers.cloudflare.com/pages/functions/pricing/), [D1](https://developers.cloudflare.com/d1/platform/pricing/), [regiões do D1](https://developers.cloudflare.com/d1/configuration/data-location/), [Supabase](https://supabase.com/docs/guides/platform/free-project-pausing).

## 9. Construção

### 9.1 Motor
- Um módulo novo e puro em `src/engine/duelo/`: nota da temporada, ofertas sem repetição, resolução das posses a partir de (ataque, atributos, seed, comandos), defesa do computador, placar final. Sem React, sem `Math.random`, sem `localStorage`.
- O draft usa a seed do duelo. Terminado o draft, cada lado segue com uma seed própria derivada de (seed do duelo, lado) e `rngCalls` em 0.
- A carreira solo não muda em nada: mesma ordem e contagem de RNG, `thegoat:v7` intocado. **Atenção:** `gameReducer` grava em `thegoat:v7` a cada ação; o duelo precisa usar o reducer sem essa gravação e salvar em chave própria por código.
- `CONFIRM_BUILD` fixa a idade em 19; o duelo precisa de outro ponto de entrada, sem mudar o caminho solo.
- O embate roda em passos fixos de 50 ms. Os comandos são gravados como (passo, ação). O intervalo mínimo entre roubos, hoje em relógio real na UI, passa a contar em passos.
- **Mudança de versão com duelo aberto:** o duelo continua. A temporada pela metade segue a partir do estado salvo no aparelho, como a carreira solo já faz. A defesa roda sempre na versão de quem está defendendo, e o resultado gravado é o que vale. Se um replay foi feito em outra versão, a tela mostra o resultado da posse em texto, sem animação.
- Uma constante de versão do duelo sobe sempre que motor ou dados mudarem o resultado. Um teste com um duelo gravado falha se o resultado mudar sem a versão subir.

### 9.2 Servidor
Pages Functions em `functions/api/duelo/`, uma tabela D1. O servidor guarda, valida formato e aplica a ordem; **não simula**.

| Chamada | Efeito |
|---|---|
| Criar | Recebe nome, número, chave do lado A e, ao reaproveitar jogador, seed e preparo. Devolve o código |
| Entrar | Recebe nome, número e chave do lado B. Ocupa a vaga uma vez só; repetir com a mesma chave devolve a mesma vaga |
| Ler | Devolve só o que aquele lado já pode ver |
| Enviar preparo | Escolhas, resumo das temporadas e 5 ataques. Uma vez só |
| Pedir ataque n | Só com os dois prontos e as posses anteriores defendidas. Conta quantas vezes foi pedido |
| Enviar defesa n | Comandos e resultado. Uma vez só |
| Fechar com o computador | Só depois de 3 dias |

- Código de 6 caracteres, sem os que se confundem (0/O, 1/I/L). Endereço `/#duelo=ABC234`: o trecho depois do `#` não vai para nenhum servidor, e um caminho novo cairia no `404.html`.
- Chave secreta de cada lado gerada **no navegador**, guardada no aparelho antes do envio; o servidor guarda só o hash. Assim, uma resposta perdida não tranca ninguém do lado de fora. Quem abrir o link em outro navegador não consegue jogar: a tela explica e quem está no navegador original pode copiar um **link pessoal** para continuar em outro aparelho.
- Os ataques do outro nunca chegam ao navegador antes da hora.
- Limite de 16 KB por envio, tipos e faixas validados, consultas parametrizadas. Um duelo de teste ocupou menos de 1 KB em escolhas de temporada.
- Escritas repetidas por queda de rede não duplicam nada: o mesmo envio devolve o que já foi gravado.
- Limpeza dos vencidos a cada criação ou entrada; um duelo vencido nunca é devolvido, mesmo antes de ser apagado.
- Proteção contra criação em massa **[construtor]**: teto de 200 duelos novos por hora no próprio servidor e de 20 por rede (2026-12-23), sem guardar IP: só uma marca de 4 letras que muda a cada hora.

### 9.3 Trapaça
Sem ranking nem prêmio, o risco é baixo. O que fica coberto:

- **Recarregar para refazer a posse:** permitido, para não punir queda de rede, mas o resultado mostra "refez a posse 3".
- **Temporadas inventadas:** o navegador do outro refaz as 3 temporadas a partir das escolhas e compara com o resumo. Em 15 de 15 testes no Node o resultado foi idêntico.
- **Não coberto:** alguém com conhecimento técnico pode forjar os comandos da defesa. Aceito.

Refazer as 3 temporadas custou de 15 a 77 ms de CPU por jogador, com a máquina carregada; o plano grátis permite 10 ms. Um ranking futuro pediria o plano pago.

O motor usa `Math.pow`, que pode variar na última casa entre navegadores. Por isso a divergência só vira aviso na tela depois de medida em Chrome, Safari e Firefox. Até lá, vira evento de medição. Versões diferentes do motor não são comparadas, e vale o resultado gravado.

## 10. Privacidade e medição

- O servidor guarda: nome do jogador (texto livre), número, escolhas, resumos, ataques, comandos, datas. Sem conta, e-mail ou telefone, e sem gravar IP no nosso banco.
- A tela de nome avisa que a outra pessoa vai ver esse nome.
- `privacidade.html` e `en/privacy.html` mudam **no mesmo deploy**: hoje dizem que o progresso não vai para nossos servidores e que não mantemos dados pessoais em servidor próprio. Precisam dizer o que o duelo guarda, por quanto tempo, que fica na Cloudflare fora do Brasil, e como pedir remoção antes do prazo, com o código, pelo contato que já está na página.
- Código e chave (no link pessoal) viajam depois do `#`. Um script no início do `<head>`, antes do AdSense, guarda os dois na aba e limpa o endereço. Eles nunca entram em evento. Nomes ficam bloqueados na gravação de sessão nas telas do duelo.
- Eventos: duelo criado, convite enviado, entrou, ficou pronto, defendeu, terminou, fechou com computador, revanche, divergência. Isso mostra em que passo os duelos morrem.
- Todo texto em `pt.json` e `en.json`. Quem abre um convite sem ter escolhido idioma vê o do navegador (português ou inglês). Hoje o app abre sempre em português nesse caso, e o idioma mora dentro de `thegoat:v7`; o duelo guarda o seu à parte.

## 11. Tamanho e etapas

É um projeto, não uma mudança pequena. Três etapas, cada uma com valor próprio.

**Etapa 0: protótipo do embate.** Descartável, local, já com a direção visual escolhida, sem servidor nem temporadas. O dono monta 5 ataques, defende 5 e vê a revelação. Responde se é divertido, se 3 dribles e 5 posses são o tamanho certo e quais são as constantes. Uma posse de 3 dribles dura cerca de 3 segundos: se ficar curta, testar 4 ou 5 dribles. As constantes são provisórias e serão medidas de novo quando a evolução existir. **Se não for divertido, paramos e revemos o §5.**

**Resultado da etapa 0:** o dono jogou e aprovou. Ficam 3 dribles e 5 posses, e o §5 não muda. Regras e constantes de partida estão em `src/engine/duelo/clash.ts`. Entre jogadores iguais: 1,08 ponto por posse contra defesa mediana, 1,44 contra defesa parada, sequência mais forte 12% acima da média. Com atributos vindos da evolução: 1,0 por posse, e nenhum foco vence menos de 44% nem mais de 56% dos embates sem a vantagem.

**Etapa 1: primeira versão.**
- Convite, entrada, montagem, 3 temporadas, 5 ataques, 5 defesas, comparação, resultado.
- Prazos, fechar com o computador, reaproveitar jogador, link pessoal.
- Política de privacidade pt/en, eventos, textos pt/en.
- Compartilhar só por texto e link. Revanche cria um duelo novo, um só para os dois: quem pede espera, o outro aceita (pedido do dono depois do primeiro teste).

**Depois, só se os números pedirem:** imagem do resultado para compartilhar, histórico entre os mesmos amigos, aviso visível de divergência, prévia personalizada do link, guia do modo, ao vivo com as mesmas regras.

Para decidir se continua, olhar 30 dias após o lançamento: duelos criados, aceitos, terminados e revanches.

## 12. Dependências

**Evolução e potencial** (sessão própria, não projetada aqui). O duelo precisa que:
1. As 3 temporadas a partir dos 22 anos (22, 23 e 24) façam os atributos crescerem. Atendido: o potencial muda até os 26.
2. O treino mude atributos de forma visível em 3 temporadas e dependa só de seed e escolhas.
3. O resultado de cada temporada exponha atributos antes e depois, para a comparação.
4. O crescimento da 3ª temporada já esteja aplicado quando ela fecha, porque o duelo não passa pela virada de ano seguinte.

Atendido em 2026-12-22: a mecânica está na master.

Sem isso, o duelo funciona, mas "ver a evolução" e a ligação entre temporadas e embate ficam fracas. Por isso a etapa 1 espera essa mecânica.

**Personalidade visual** (sessão própria). Define a aparência de tudo no §7 e da Muralha. A etapa 0 espera a direção escolhida.

## 13. Como saber que está pronto

- Testes do motor do duelo: mesma entrada, mesmo resultado; toda posse termina; placar e desempates; ofertas sem time repetido; defesa do computador determinística; duelo gravado.
- Prova de que a carreira solo não mudou: testes atuais verdes, e jogar um duelo não altera `thegoat:v7`.
- Medições com trava: nota da temporada (§4) e alvos do embate (§5.4).
- Testes das chamadas do servidor: terceiro não entra, um lado não vê os ataques do outro antes da hora, envio repetido não duplica, prazos vencidos, corpo inválido.
- Um duelo inteiro com dois navegadores separados, em tela de celular, pt e en, incluindo recarregar no meio e voltar pelo mesmo link.
- `npm test`, checagem de tipos e, se alguma mudança tocar consumo de RNG, calibração.

## 14. Deixado para quem construir

Nomes de arquivos e tipos, formato exato dos dados, constantes do embate dentro dos alvos, política da defesa do computador, proteção contra criação em massa, animações.
