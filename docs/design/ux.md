# Avaliação de UX (B-108)

Desenho do agente que usa o app como quem nunca o viu e mede onde a pessoa se perde. Aprovado pelo dono em 2026-12-30. Estado: **em uso**. Feitas uma rodada como mestre, em 2026-12-30 ([relatório](../testes/ux/2026-12-30-primeiro-combate.md)), uma como jogador no celular ([relatório](../testes/ux/2026-12-31-jogador-novo.md)) e outra como mestre, preparando a sessão ([relatório](../testes/ux/2026-12-31-preparar-sessao.md)), as duas em 2026-12-31.

## Por quê

O dono desenvolve o app e sabe onde cada coisa está: para ele, botão que funciona está bom. Um amigo achou o app complexo e não soube dizer onde. A [B-71](../backlog.md) (menus mais simples) depende de casos concretos, e falta quem os encontre.

**Dá certo se** o piloto traz pelo menos três problemas reais que o dono não conhecia, com poucos alarmes falsos. **Dá errado se** vira uma lista de regras de design citadas de cor, sem ninguém ter se perdido de verdade.

## Só roda com o sim do dono

Uma rodada gasta centenas de milhares de tokens. Vale para este agente e para o [QA](qa.md):

- **Nunca roda sozinho**, nem por fazer parte de outra tarefa (terminar um item, fechar versão, revisar uma tela).
- Quando parecer útil, a sessão **pergunta antes**, dizendo o que vai rodar, quantas rodadas e o gasto estimado.
- O sim vale para aquela execução. Rodada a mais ou outro circuito pede nova pergunta.
- Se o dono pedir a execução com essas informações já claras, o pedido é o sim.

## O que faz e o que não faz

- Usa o **app de produção** no navegador, só pela tela.
- Entrega um relatório com até cinco casos sugeridos para a B-71. **Não corrige nada e não cria caso:** o dono escolhe.
- Não procura bugs. Bug que aparecer no caminho vai numa lista à parte, curta.
- Não substitui gente. Observar uma pessoa por uns 20 minutos, sem ajudar, continua valendo.
- Fica de fora: celular de verdade, som, fluidez das animações e as janelas próprias do Electron.

## Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **Agente de UX próprio (escolhido pelo dono)** | Olhar só de experiência; reaproveita a preparação do QA | Mais um agente para manter |
| Ampliar o `qa-jogador` | Quase nada novo | Divide a atenção com bugs, e ele acha botões pelo nome interno |
| Só revisar as telas com as heurísticas | Mais barato | Não mostra onde alguém se perde |

## Como funciona

### 1. Uso (agente)

- Recebe só o endereço, um **perfil** e **objetivos**. Não recebe queixas conhecidas, nomes de painéis nem a existência do tutorial ou da busca.
- **Navega pela imagem:** olha a foto, diz o que procura e o que espera do clique, e clica por posição. Não usa `find`, `read_page`, `get_page_text` nem JavaScript: uma pessoa não acha botão pelo nome interno. Pode ampliar a foto (`zoom`) para ler, como quem chega perto da tela.
- Compara a tela antes e depois de cada clique e anota na hora, não de memória no fim.
- Preso num objetivo por umas 15 ações, registra que desistiu e segue. Se o objetivo seguinte depende dele, a sessão que coordena pode deixar pronto o que faltou, e isso vai para o relatório.

### 2. Revisão (o mesmo agente, depois do uso)

Repassa as telas que visitou com as 10 heurísticas de Nielsen. Cada problema aponta a tela, o que a pessoa sofre com ele e a heurística. Regra quebrada sem efeito para quem usa não entra.

### 3. Conferência (sessão que coordena, com acesso ao código)

- Repete os achados na tela.
- Calcula o caminho mais curto de cada objetivo.
- Mede os alvos por script nas telas visitadas.
- Descarta o que foi de propósito, com o motivo: ADRs, [pendências](../pendencias.md), backlog e as recusas do dono em [fluxos.md](fluxos.md), como a barra flutuante no clique do token.

## O que mede

| Medida | Como se conta |
|---|---|
| Concluiu? | Sozinho, com ajuda do app (tutorial, busca, dicas) ou desistiu |
| Cliques | Gastos, e o mínimo possível calculado na conferência |
| Clique sem efeito | Esperava algo e nada visível mudou |
| Caminho errado | Abriu o lugar errado e voltou |
| Hesitação | Parou para procurar: onde estava e o que procurava |
| Alvo pequeno | Menor que 24 × 24 px sem espaço livre em volta (WCAG 2.2, critério 2.5.8) |

Erro de mira ou de arraste da ferramenta não conta como problema do app. Os números são **sinal, não nota**: o agente varia de uma rodada para outra.

**Gravidade:** 0 não é problema · 1 acabamento · 2 menor · 3 maior, atrapalha de verdade · 4 impede de usar. Pesam a frequência, o tamanho do tropeço e se ele se repete depois de a pessoa aprender.

## Piloto: "meu primeiro combate"

**Perfil:** mestre que já joga RPG de mesa e nunca abriu o app. Sabe o que é iniciativa, CA e ponto de vida; não sabe nada desta tela.

**Objetivos** (assim, sem dizer onde fica):

1. Preparar um mapa simples.
2. Descobrir como chamar os jogadores.
3. Pôr um personagem e três inimigos no mapa.
4. Começar o combate e passar uma rodada, com ataque e dano.
5. Encerrar o combate e guardar a sessão para outro dia.

**Condições:**

- Computador, 1280 × 800, em português.
- Duas rodadas independentes, com o mesmo texto. A segunda não sabe da primeira. O que aparece nas duas é mais confiável; o que aparece numa só entra marcado assim.
- Cada rodada começa com o servidor recém-aberto e num endereço ainda não usado, para as dicas de primeira visita aparecerem.
- O servidor sobe com um endereço de convite de teste (`--public-urls`). Sem ele, a tela de convite fica diferente da que o mestre vê em casa: foi o que atrapalhou o QA em 2026-12-26.
- O objetivo 5 termina ao chegar no botão que salva: baixar arquivo fica de fora.

**Gasto estimado:** 430 a 690 mil tokens nas duas rodadas, mais a conferência. A base são as rodadas do QA (216 a 344 mil cada); navegar só por imagem pode sair mais caro. Se a primeira passar de 400 mil, a sessão para e pergunta antes da segunda.

## As peças

| Peça | O que é |
|---|---|
| `.claude/agents/ux-usuario.md` | O agente: como navegar, o que anotar, as heurísticas e o formato da resposta |
| `.claude/skills/avaliar-ux/SKILL.md` | Perguntar antes, preparar, chamar, conferir e escrever |
| `.claude/skills/avaliar-ux/circuitos/primeiro-combate.md` | Perfil e objetivos do piloto |
| `.claude/skills/avaliar-ux/circuitos/jogador-novo.md` | Perfil e objetivos do jogador, no celular |
| `.claude/skills/avaliar-ux/circuitos/preparar-sessao.md` | Perfil e objetivos do mestre que prepara a sessão |
| `.claude/skills/avaliar-ux/mestre-de-teste.mjs` | O mestre automático do circuito do jogador |
| `.claude/skills/avaliar-ux/medir-alvos.js` | O script que mede os botões pequenos da tela aberta |
| `.claude/launch.json` | Entrada `ux`, com porta própria e o endereço de convite de teste |
| `docs/testes/ux/<AAAA-MM-DD>-<circuito>.md` | O relatório; as fotos ficam em `.dev/ux/`, fora do Git |

## Relatório

- **Resumo:** versão, perfil, o que concluiu e o gasto.
- **Tabela por objetivo**, com as medidas das duas rodadas lado a lado.
- **Problemas**, do mais grave ao menor: o que a pessoa tentava, o que aconteceu, por que confunde, gravidade, em quantas rodadas apareceu e a foto.
- **Até cinco casos sugeridos para a B-71**, com o caminho de hoje e um mais curto.
- **Descartados na conferência**, com o porquê.
- **Bugs vistos no caminho**, se houver.

## O que já foi provado (2026-12-30, build da 2.27.1)

- O app da avaliação sobe na porta 3996 com o endereço de convite de teste (visto na saída do servidor; a tela de convite não foi aberta).
- Um endereço ainda não usado (`127.0.0.9`) abre como primeira visita: pede o nome e oferece o tutorial.
- A aba que o painel abre sozinha em `localhost` entrava como jogador lembrado e deixava o passo *Convidar jogadores* já marcado. A entrada `ux` passou a abrir em `ux.localhost`, e a mesa começa vazia.
- O medidor funciona na tela inicial do mestre: 64 alvos, 18 menores que 24 px em um dos lados e nenhum reprovado, porque todos têm espaço em volta.

## A provar no piloto

- O agente recebe só as ferramentas da lista dele: clicar, fotografar e abrir o endereço.
- O agente trabalha bem só com a imagem, sem os nomes internos.
- Ele age como novato, e não como quem já conhece programas parecidos.
- As duas rodadas concordam no que é mais grave.
- O gasto cabe na estimativa.

## Fases

1. **Criar as peças** e conferir que o agente só recebe as ferramentas certas.
2. **Piloto**, com o sim do dono antes de rodar.
3. **Decidir com o dono:** seguir, ajustar ou parar. Se seguir, os candidatos são o jogador novo e o mestre experiente.
