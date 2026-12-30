---
name: proximo-item
description: Começar, continuar ou encerrar o trabalho num item do backlog do Jamal's Tabletop (docs/backlog.md) - pegar o próximo item pronto ou um B-NN pedido, ler só o necessário, planejar, e ao parar registrar as Notas para a próxima sessão. Use quando pedirem "próximo item", "pegue o B-NN", "continue o B-NN", um pedido novo que vira item, ou quando a sessão for encerrar ou trocar de assunto.
---

# Trabalhar num item do backlog

## Começar

1. **Achar o item:** em `docs/backlog.md`, o pedido (`B-NN`) ou o primeiro com status `pronto para fazer`, de cima para baixo. Ler **só o item** (busca pelo `### B-NN` e leitura do trecho), não o arquivo inteiro.
2. **Contexto mínimo:** os documentos e ADRs que o item cita, as *Notas* (se está continuando) e as skills do assunto (tabela no `CLAUDE.md`). Para achar código, `docs/arquitetura.md` e busca por nome; varredura grande, subagente de busca.
3. **Branch:** se ainda não há, a partir da `develop` atualizada: `feat/…`, `fix/…`, `chore/…` ou `docs/…`. Defeito urgente no que está publicado: `hotfix/…`, a partir da `master`. Nunca commitar direto na `master` nem na `develop` (`docs/git-flow.md`).
4. **Status:** `em andamento (branch)` no item.
5. **Plano:** item G ou com escolha do dono, propor em fases e esperar o "segue". Visual novo: página de teste antes (ADR-22). Item P/M com caminho claro: fazer direto.

## Pedido novo

Virar item antes de fazer (exceto se for pequeno e o dono quiser direto): `B-NN` seguinte no fim da *Fila*, no formato do backlog (por quê, pronto quando, testes, onde mexer).

## Durante

- A definição de pronto do `CLAUDE.md` vale inteira: teste que falha antes e passa depois, conferência em tela com foto de antes/depois quando aparece (skill `teste-visual`), medição dos cenários tocados quando pesa (skill `desempenho`).
- Defeito pequeno achado no caminho: uma linha em `docs/pendencias.md`; trabalho grande: item novo no backlog. Não desviar do item.
- No fim de cada etapa: CHANGELOG (`[Não lançado]`), roteiro da versão em `docs/testes/<versão>.md`, `npm run format` rodado (o CI confere com `format:check`) e os comandos de commit prontos para o dono (ele commita). Esperar o "segue".

## Parar (terminou, a sessão vai encerrar ou mudou de assunto)

Atualizar o item **antes** de parar:

- **Status:** `feito (vX.Y.Z)` quando sair na versão (até lá, `feito, na branch …`), ou continua `em andamento`.
- **Notas:** o que foi feito (com os arquivos principais), o que falta, decisões tomadas e o porquê, medições (antes/depois), e qualquer armadilha achada. Escrever para quem não viu a conversa.
- Decisão que muda como o projeto é feito: ADR novo em `docs/adr/` (+ índice).
- Se a conversa ficou longa (muitas trocas, muitas leituras grandes), sugerir ao dono abrir sessão nova para o próximo passo, com a frase pronta: *"Continue o B-NN"*.
