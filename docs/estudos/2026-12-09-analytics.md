# Estudo: ferramentas de análise para o The GOAT

**Data:** 2026-12-09 · **Status:** proposta, aguardando decisão do dono

## 1. O que queremos responder

Três perguntas, em ordem de prioridade:

1. **De onde vêm e quantos são?** Visitas, origem (Google, Reddit, link direto), país, idioma, celular vs desktop, quais páginas de guia trazem gente.
2. **Até onde chegam no jogo?** O funil da carreira: Home → escolher modo → identidade → draft de atributos → draft da NBA → 1ª temporada → ... → veredito → compartilhar/Ko-fi. Onde a maioria desiste é onde mexer primeiro.
3. **Por que desistem?** Ver a sessão de verdade (replay): clicou errado, não entendeu o minigame, travou num botão, a tela quebrou no celular.

Métricas que valem acompanhar a partir disso:

| Métrica | O que diz |
|---|---|
| Visitante → começou carreira | A Home convence? |
| Começou → terminou o draft | O setup é longo/confuso demais? |
| Draft → 1ª temporada concluída | O loop principal prende? |
| Temporadas jogadas por carreira | Profundidade/retenção dentro da partida |
| Chegou ao veredito | Taxa de "terminou o jogo" |
| Veredito → compartilhou / Ko-fi | Viralidade e receita |
| Abandono por minigame (tentativas, desistências) | Dificuldade mal calibrada |
| Core Web Vitals (LCP, CLS, INP) | Site lento afasta antes de jogar |

## 2. O detalhe que decide tudo no nosso caso

O jogo é **uma SPA de URL única**: Home, Setup, Draft, Temporada, Veredito são `state.phase`, não páginas. Ferramentas que só contam *pageviews* veem "1 visita em `/`" e mais nada. **Para ver a jornada dentro do jogo precisamos de eventos customizados.** A boa notícia: toda troca de tela passa por um único ponto (`state.phase` em `src/App.tsx`), então um `useEffect` ali registra a jornada inteira sem espalhar código pelas telas e sem tocar no `engine/` (que continua puro).

Outros fatos do projeto que pesam:

- Hospedado no **Cloudflare Pages**; Cloudflare Web Analytics já está ativo na zona (injeção automática do beacon).
- **Sem cadastro/login, save em localStorage.** A política de privacidade promete "não usa cookies, não cria perfil" para métricas. Qualquer ferramenta que fuja disso exige atualizar `privacidade.html` e, dependendo do caso, banner de consentimento (LGPD/GDPR).
- **AdSense já está no ar** e usa o CMP do Google para consentimento na UE/UK. Não temos CMP próprio.
- Público majoritariamente BR (LGPD), mas com versão EN (pode haver tráfego europeu → GDPR).
- Projeto solo, sem backend: preferir SaaS gratuito a hospedar algo.

## 3. Opções avaliadas

| Ferramenta | Custo | Cookies / consentimento | Funis e jornada | Replay de sessão | Encaixe |
|---|---|---|---|---|---|
| **Cloudflare Web Analytics** | Grátis | Sem cookies | Não (só pageviews) | Não | Ótimo para a pergunta 1 e Web Vitals. Já citado na política. |
| **PostHog Cloud** | Grátis até 1M eventos/mês e 5 mil gravações/mês | Pode rodar sem cookies (persistência em memória) | Sim: funis, caminhos (paths), retenção, tendências | Sim | Cobre as perguntas 2 e 3 numa ferramenta só. |
| **Umami Cloud** | Grátis até ~100 mil eventos/mês, 6 meses de retenção | Sem cookies | Funis e jornadas básicos | Não | Simples e leve, mas limite baixo e sem replay. |
| **Plausible** | Pago (~US$9/mês) | Sem cookies | Funis via metas | Não | Bom, mas paga pelo que Umami/PostHog dão de graça. |
| **Google Analytics 4** | Grátis | Usa cookies → consentimento | Sim, porém complexo | Não | Interface pesada, amostragem, exige banner. Sobreposição com o resto. |
| **Microsoft Clarity** | Grátis, sem limite | Usa cookies; desde out/2025 exige sinal de consentimento para EEA/UK/Suíça | Funis simples | Sim + mapas de calor | Excelente de graça, mas o PostHog já dá replay; considerar só se quisermos mapas de calor. |

**Estimativa de volume:** uma carreira completa gera ~60–100 trocas de tela; registrando só marcos (seção 5) fica em ~15–25 eventos por carreira. Mesmo com 20 mil carreiras/mês ficamos bem abaixo de 1M no PostHog. No Umami, 100 mil eventos estouram com ~4–5 mil carreiras/mês.

## 4. Recomendação

**Duas camadas, ambas grátis e sem cookies:**

### Camada 1: Cloudflare Web Analytics (agora, zero código)
**Já ativo** desde 2026-08-03 (injeção automática na zona `thegoatgame.app`; painel: Analytics & Logs → Web Analytics). Dá visitas, origens, países, dispositivos, páginas de guia mais vistas e Core Web Vitals reais. A política de privacidade já prevê.

### Camada 2: PostHog para a jornada dentro do jogo
- Região **EU Cloud** (dados na UE, facilita GDPR).
- **Sem cookies e sem ID persistente** (`persistence: 'memory'`): cada visita é anônima e isolada. Mantém a promessa atual da política, sem banner. Custo: não dá para medir "voltou amanhã?" (retenção entre dias).
- **Sem autocapture** de cliques; só os eventos que definirmos. Menos ruído e menos risco de capturar texto que não deveria.
- **Replay com amostragem** (ex.: 20% das sessões) e inputs mascarados, dentro das 5 mil gravações grátis.
- Carregado de forma preguiçosa (depois do primeiro render) para não piorar o LCP.

Por que não as outras: GA4 e Clarity trazem cookies e consentimento que hoje não temos; Umami fica curto em volume e não tem replay; Plausible é pago sem vantagem para nós.

## 5. Plano de eventos (proposta)

Um único hook no `App.tsx` + poucos pontos pontuais. Nomes em inglês, `snake_case`.

| Evento | Quando | Propriedades |
|---|---|---|
| `phase_view` | toda troca de `state.phase` | `phase`, `season`, `age`, `mode` |
| `career_start` | `BEGIN_CAREER` | `mode`, `lang` |
| `career_resume` | Home → continuar save | `resume_phase` |
| `draft_done` | fim do draft de atributos | `build` |
| `minigame_result` | resolução de minigame | `kind`, `success`, `attempts` |
| `season_done` | fim de temporada | `season`, `made_playoffs`, `champion`, `focus`, `ovr` |
| `verdict` | veredito | `score`, `tier`, `seasons`, `is_goat` |
| `share_click` / `kofi_click` | botões do veredito | — |
| `lang_switch` | troca de idioma | `to` |

Com isso montamos no PostHog: funil Home → veredito, caminhos mais comuns após cada tela, distribuição de temporadas jogadas e replays filtrados por "abandonou no draft".

## 6. Decisões para o dono

1. **Aprovar Camada 1 + Camada 2** como descrito (recomendado).
2. **ID anônimo persistente?** Guardar um ID aleatório no localStorage permitiria medir retenção (quem volta), mas pela LGPD/ePrivacy isso equivale a cookie → exigiria banner de consentimento. Recomendação: **não** por enquanto; reavaliar quando houver tráfego que justifique.
3. **Replay:** ligar desde o início (amostrado) ou só depois do funil mostrar onde olhar.

## 7. Impacto no projeto

- Nova dependência: `posthog-js` (só UI; `engine/` intocado, sem RNG, calibração não afetada).
- `privacidade.html` + `en/privacy.html`: trocar "Podemos usar" por texto concreto (Cloudflare Web Analytics + PostHog, sem cookies, dados agregados/anônimos, servidor na UE).
- Chave pública do PostHog no build (`VITE_POSTHOG_KEY`); sem chave = analytics desligado (dev e testes ficam limpos).
- Teste mínimo: o hook de fase não dispara nada sem chave.

## Fontes

- [PostHog: preços](https://posthog.com/pricing) · [FAQ (limites de replay)](https://posthog.com/faq) · [PostHog EU Cloud](https://posthog.com/eu)
- [Umami Cloud FAQ](https://umami.is/docs/cloud/faq)
- [Microsoft Clarity FAQ](https://learn.microsoft.com/en-us/clarity/faq) · [Clarity: atualização de consentimento](https://clarity.microsoft.com/blog/clarity-cookie-consent-update/)
