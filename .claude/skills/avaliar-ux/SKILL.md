---
name: avaliar-ux
description: Avaliação de UX do Jamal's Tabletop - um agente usa o app de produção pela primeira vez, só olhando a tela, e sai um relatório de onde uma pessoa se perde (cliques, cliques sem efeito, caminhos errados, hesitações, botões pequenos), com casos sugeridos para a B-71. Use quando pedirem para avaliar a UX, a usabilidade ou a facilidade de uso do app. Não é para achar bugs (skill testar-app) nem para conferir uma mudança pontual na tela (skill teste-visual). Gasta muitos tokens - nunca roda sozinha nem como parte de outra tarefa; só com o sim do dono.
---

# Avaliação de UX

Desenho e motivos: `docs/design/ux.md`. Quem usa o app é o agente `ux-usuario`; esta sessão prepara, confere e escreve. **Não corrija nada e não crie caso na B-71:** o dono escolhe.

## 0. Só com o sim do dono

Nunca rode por conta própria, nem para fechar item ou versão. Pergunte antes, dizendo o circuito, quantas rodadas e o gasto estimado (o da última avaliação em `docs/testes/ux/`; sem nenhuma, 215 a 345 mil tokens por rodada, tirado do QA). O sim vale só para aquela execução; outro circuito ou rodada a mais pede nova pergunta. Se o dono já pediu a execução com isso claro, o pedido é o sim.

**Freio:** se a primeira rodada passar de 400 mil tokens, pare e pergunte antes da segunda.

## 1. Preparar

1. `npm run build` (pule se o `dist/` já é do código atual).
2. `preview_start` com o nome `ux` (`.claude/launch.json`): porta 3996, chave de mestre de teste e um endereço de convite de mentira, para a tela de convite ficar como a do mestre em casa. Confira na página que é o app desta avaliação: porta ocupada faz o servidor pular para a seguinte.
3. **Cada rodada começa do zero:** `preview_stop` e suba de novo. A mesa fica só na memória do servidor.
4. **Endereço novo a cada rodada:** o navegador guarda por endereço que a pessoa já esteve ali. Rodada 1 em `http://127.0.0.1:3996/?gm=mestre-de-teste-ux`, rodada 2 em `127.0.0.2`, e assim por diante. Veja nos relatórios anteriores quais já foram usados e anote os seus.
5. **A mesa tem que estar vazia:** aba que já entrou uma vez se reconecta sozinha, e um jogador a mais já marca *Convidar jogadores* como feito. O `preview_start` abre em `ux.localhost:3996`, onde ninguém entrou: **não entre por ali**. Feche as outras abas do app e abra o endereço da rodada.

## 2. Chamar o agente

`ux-usuario`, com o prompt contendo só:

- o endereço da rodada;
- o tamanho da tela: 1280 × 800, com `resize_window`, antes de começar;
- o trecho entre as linhas do circuito (`circuitos/`), **inteiro e sem mudar nada**.

Não diga que existem tutorial ou busca, nem nome de painel, queixa conhecida, o que mudou há pouco ou o que a outra rodada achou: isso vicia o teste.

Uma rodada por vez: o navegador é um só, e esta sessão não mexe nele enquanto o agente usa. As duas rodadas recebem o mesmo texto, cada uma num agente novo. Se o tipo `ux-usuario` não aparecer, a sessão começou antes de o arquivo existir: abra uma nova. Não troque por outro agente, que teria acesso ao código.

Se ele parar porque o objetivo seguinte depende de um que não conseguiu, deixe pronto o que falta, peça que continue (`SendMessage`) e registre no relatório.

## 3. Conferir

1. **Repita cada problema na tela.** Não aconteceu, ou foi erro de mira da ferramenta? Descarte.
2. **Procure se foi de propósito:** `docs/adr/`, `docs/pendencias.md`, `docs/backlog.md` e as recusas do dono em `docs/design/fluxos.md`.
3. **Caminho mais curto** de cada objetivo: faça-o e conte os cliques com a mesma regra do agente (tecla de ação conta um; digitar não conta).
4. **Botões pequenos:** nas telas visitadas, a 1280 × 800, cole `medir-alvos.js` inteiro no `javascript_tool`. *Reprovados* são menores que 24 × 24 px e colados em outro. Confira na foto antes de relatar: alvo dentro de um texto corrido não conta, e a caixa de marcar soma com o rótulo ao lado.
5. **Junte as rodadas:** o que apareceu nas duas vem primeiro; o que apareceu numa só fica marcado assim.
6. **Reveja a gravidade** (0 a 4). Zero é descarte.

## 4. Relatório

`docs/testes/ux/<AAAA-MM-DD>-<circuito>.md`, em linguagem de quem usa o app:

- **Resumo:** versão, perfil, o que concluiu, endereços usados e o gasto de cada rodada.
- **Tabela por objetivo:** resultado, cliques (e o mínimo), sem efeito, caminhos errados e hesitações, com as rodadas lado a lado. Lembre que os números são sinal, não nota.
- **Problemas**, do mais grave ao menor: o que a pessoa tentava, o que aconteceu, por que confunde, gravidade, em quantas rodadas e a foto.
- **Botões pequenos.**
- **Até cinco casos sugeridos para a B-71**, com o caminho de hoje e um mais curto.
- **Descartados na conferência**, com o porquê.
- **Bugs vistos no caminho**, se houver.

Copie as fotos citadas para `.dev/ux/<data>-<circuito>/` (fora do Git).

## 5. Fechar

Pare o servidor (`preview_stop`) e feche as abas usadas. Mostre os casos sugeridos ao dono e pergunte quais entram na B-71. Atualize as *Notas* do item no backlog, com o gasto real.
