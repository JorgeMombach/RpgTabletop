---
name: testar-app
description: QA do Jamal's Tabletop - um agente sem acesso ao código joga no app de produção, como mestre e como jogador, e sai um relatório de bugs, fluxos confusos e melhorias. Use quando pedirem para testar o app, rodar o QA, testar um circuito (combate, mapa, fichas...) ou procurar bugs jogando. Não é para conferir uma mudança pontual na tela (isso é a skill teste-visual). Gasta muitos tokens - nunca roda sozinha nem como parte de outra tarefa; só com o sim do dono.
---

# QA que joga

Desenho e motivos: `docs/design/qa.md`. Quem joga é o agente `qa-jogador`; esta sessão prepara, confere e escreve. **Não corrija nada aqui:** o dono decide o que vira item.

## 0. Só com o sim do dono

Uma rodada gasta de 200 a 350 mil tokens. Nunca rode por conta própria, nem para fechar item ou versão: pergunte antes, dizendo o circuito, quantas rodadas e o gasto estimado. O sim vale só para aquela execução; outro circuito ou rodada a mais pede nova pergunta. Se o dono já pediu a execução com isso claro, o pedido é o sim.

## 1. Escolher o circuito

Um arquivo em `circuitos/` por circuito. Sem pedido específico, pergunte qual. **Um por vez:** o navegador é um só.

## 2. Subir o app

1. `npm run build` (pule se o `dist/` já é do código atual).
2. `preview_start` com o nome `qa` (`.claude/launch.json`): porta 3997, chave de mestre de teste, e `localhost` sem virar mestre sozinho.
3. Mesa sempre limpa: se o servidor já estava no ar, `preview_stop` e suba de novo.
4. Confira na página que é o app do QA. Porta ocupada faz o servidor pular para a seguinte.
5. **A mesa tem que estar vazia:** em *Na sessão* só pode aparecer quem você abriu. Aba do QA esquecida em outra sessão se reconecta sozinha e divide a identidade com o jogador: feche-a.

Endereços:

| Quem | Endereço |
|---|---|
| Mestre | `http://localhost:3997/?gm=mestre-de-teste-qa` |
| Jogador 1 | `http://127.0.0.1:3997/` |
| Jogador 2 | `http://127.0.0.2:3997/` |

Endereços diferentes de propósito: o navegador guarda a identidade por endereço. Ela sobra entre rodadas (nome e escolhas de tela); para uma primeira visita de verdade, use endereços ainda não usados (`127.0.0.3`, `127.0.0.4`…; o do mestre também aceita `?gm=`).

## 3. Chamar o agente

`qa-jogador`, com o prompt contendo: os endereços, o texto **inteiro** do circuito (ele não lê arquivos), a versão do app e o tamanho das telas (1280 × 800 em cada aba, com `resize_window`, antes de começar). O app do Claude **limpa esse tamanho** quando o turno da sessão acaba ou o painel muda de largura, e a mesa pode cair no layout de celular: diga ao agente para refazer o tamanho quando isso acontecer. As fotos saem reduzidas; para ler detalhe, `zoom`. Não conte bugs conhecidos nem o que mudou há pouco: isso vicia o teste.

Enquanto ele joga, não use o navegador. Se o tipo `qa-jogador` não aparecer, a sessão começou antes de o arquivo existir: abra uma nova. Não troque por outro agente, que teria acesso ao código.

## 4. Conferir

Para cada bug, com acesso ao código:

1. Repita os passos na tela.
2. Procure em `docs/pendencias.md`, `docs/backlog.md` e `docs/adr/`: já é conhecido ou foi decidido assim?
3. Ache a causa provável no código, sem mexer.
4. Classifique: **confirmado**, **não repetiu**, **já conhecido** ou **de propósito**.

Fluxo confuso não precisa ser provado, mas confira a contagem de cliques e se já não há atalho.

## 5. Relatório

`docs/testes/qa/<AAAA-MM-DD>-<circuito>.md`, em linguagem de quem usa o app:

- **Resumo:** versão, o que foi testado, o que não foi, quantos achados de cada tipo e o gasto do agente.
- **Bugs confirmados**, do mais grave ao menor: passos, esperado, aconteceu, quantas vezes repetiu, foto e causa provável em uma linha.
- **Fluxos confusos:** objetivo, cliques, onde hesitou, caminho mais curto.
- **Melhorias:** uma linha cada.
- **Descartados na conferência**, com o porquê.

Copie as fotos citadas para `.dev/qa/<data>-<circuito>/` (fora do Git).

## 6. Fechar

Pare o servidor (`preview_stop`), feche as abas do QA e acrescente os achados à lista do B-84 em `docs/backlog.md`, sem repetir os que já estão lá (some o circuito novo ao antigo). Atualize as *Notas* do B-83.
