# The GOAT

**Início de sessão: leia `HANDOFF.md` antes de qualquer tarefa.** Ele tem o estado atual, arquitetura, decisões travadas, débitos e backlog. Mantenha-o atualizado ao fim de trabalhos relevantes (nova feature, deploy, decisão de design).

## Regras do projeto

- `src/engine/` é TS puro: sem React, sem localStorage, sem `Math.random` — toda aleatoriedade via `Rng` injetado (seed). Quebrar isso quebra o replay do save.
- Toda string visível ao usuário passa por i18n (`src/data/i18n/pt.json` + `en.json`, paridade de chaves testada). Nunca hardcodar texto em componente.
- Fórmulas do `season.ts` e pesos do `verdict.ts` são contrato — calibração ajusta constantes, nunca a forma. GOAT gate (score ≥ 1950 + carreira icônica) é decisão do dono; não afrouxar.
- Sem fotos/logos reais de NBA — nomes ok.
- Testes: vitest só no engine/state/data. Dois projetos (`vite.config.ts`): `npm test` = `unit` (~30s, exclui calibração), `npm run test:calibration` = travas de distribuição (~7min), `npm run test:all` = os dois. Playthrough completo manual: `node tests/e2e-playthrough.mjs`; duelo: `node tests/e2e-duelo.mjs` (com `npm run dev:duelo` no ar).
- Antes de commitar: `npm test` + `npx tsc -p tsconfig.app.json --noEmit`. Se mexeu em constante de `season.ts`/`verdict.ts` ou em qualquer consumo de RNG, rode também `npm run test:calibration`. Se um duelo passar a dar outro resultado, suba `DUEL_VER` (`src/engine/duelo/rules.ts`).
- Deploy: `npm run build && npx wrangler pages deploy dist --project-name=the-goat --branch=master`, da raiz do repositório (leva `functions/` e `wrangler.toml`) e com `CLOUDFLARE_ACCOUNT_ID` da conta pessoal (o login vê duas).
- Mudou regra, modo ou dado guardado? Atualize no mesmo deploy os guias pt/en, a privacidade (com a data) e o `lastmod` do sitemap.
