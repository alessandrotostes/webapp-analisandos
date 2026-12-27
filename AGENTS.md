# AGENTS.md — WebApp Analisandos

Consulte [verification/feature-map.yaml](verification/feature-map.yaml) para o mapa canônico de rotas, fluxos e invariantes sob a ótica do usuário, e [guardrails.config.json](guardrails.config.json) (stack `typescript`, preset `react-layered`) para os limites arquiteturais executáveis.

## Comandos de Verificação (use sempre a CLI)

- `npm run verify` — *inner loop* rápido (`arch:check` + `tsc --noEmit` + testes unitários)
- `npm run verify:all` — pipeline completo (`arch:check` + `build` + unitários + E2E)
- `npm run arch:check` — valida fronteiras de camadas, hooks/timers banidos e cobertura do domínio
- `npx guardrails-verify features` — lista as features mapeadas
- `npx guardrails-verify e2e <spec>` — executa um spec E2E específico

## Princípios Operacionais

1. **Determinismo antes de prosa:** se uma correção puder virar tipo, teste ou regra em `arch.config.json`, codifique-a lá em vez de expandir este Markdown.
2. **Jardinagem (ratchet):** `tooling/arch-baseline.json` trava a dívida legada. Nunca aumente a baseline; ao remover ocorrências legadas, rode `npm run arch:update-baseline`.
3. **Sem rotas de fuga:** não use `@ts-ignore`, `@ts-nocheck`, `eslint-disable` nem comentários para justificar *workarounds*. Corrija a causa raiz.
4. **Provas na entrega (navegador aberto):** localmente, a validação E2E executa **com navegador visível aberto** (`headless: false` fora do CI) para inspeção em tempo real durante o processo.
5. **Workflow e Git:** nunca faça commit sem aprovação explícita do usuário; mantenha arquivos temporários em `scratch/`.
