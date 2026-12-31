# QA que joga (B-83)

Desenho do agente que testa o app como quem joga. Aprovado pelo dono em 2026-12-26. Piloto e os outros oito circuitos rodados no mesmo dia, na 2.21.0; estado: **rodada completa feita**, achados no B-84, feito na 2.22. Em 2026-12-28 rodou o décimo circuito, *emboscada*, com as novidades da 2.24: achados no B-97 do [backlog](../backlog.md). Em 2026-12-29, o décimo primeiro, *andares* (grupo dividido): bugs corrigidos na 2.26 e sobras no B-103. Em 2026-12-30, o décimo segundo, *aparencia* (temas e disposições da tela): achados no B-106.

## Por quê

O dono encontra bugs toda vez que joga: os testes do servidor conferem regras, não o uso. Falta alguém que percorra o app inteiro, como mestre e como jogador, e traga bugs, fluxos confusos e caminhos longos demais.

**Dá certo se** o relatório traz problemas reais que o dono não conhecia, com passos que ele consegue repetir. **Dá errado se** vira uma lista de alarmes falsos que ele precisa filtrar.

## O que faz e o que não faz

- Testa o **app de produção** (`npm run build` + `node dist/server.cjs`) no navegador, só pela tela.
- Caminho feliz, caminhos tortos e exploração livre.
- Entrega um relatório. **Não corrige nada** e não cria item no backlog: quem decide é o dono.
- **Só roda com o sim do dono** (2026-12-30), pelo gasto de tokens: a sessão pergunta antes, com o circuito e o gasto estimado. A regra é a mesma da [avaliação de UX](ux.md).
- Não substitui os testes do servidor, nem o de desempenho.
- Fica de fora: som, fluidez e sensação das animações, celular de verdade (B-62 em espera) e as janelas próprias do Electron.

## Caminhos considerados

| Caminho | A favor | Contra |
|---|---|---|
| **Agente QA + skill que coordena (escolhido pelo dono)** | Quem testa não vê o código; cada circuito tem a própria conversa; os achados são conferidos por outra sessão | Duas peças para manter; gasta mais |
| Só uma skill, na sessão principal | Mais simples | Quem testa enxerga o código e passa a desculpar o que vê; a conversa fica enorme |
| Testes gravados (Playwright) | Repetem barato; impedem que um bug volte | Só conferem o que já se sabe; não dizem que um menu confunde. Podem vir depois, para os bugs achados |

## As duas peças

### Agente `qa-jogador` (`.claude/agents/qa-jogador.md`)

- **Ferramentas:** só as do navegador do app (navegar, clicar, digitar, arrastar, fotografar, ler a página e o console). Sem ler arquivos, sem terminal e sem executar JavaScript na página: se não dá para fazer pela tela, é achado.
- **O que ele sabe:** o papel dele, os endereços do mestre e do jogador, o circuito e as regras de produto que evitam alarme falso (o app registra e não calcula dano, movimento é livre, jogador não vê a vida dos mobs, nada fica salvo ao fechar).
- **Como age:** tenta primeiro sem ajuda, como quem nunca viu a tela, e anota onde hesitou. Depois de cada ação importante, confere **as duas telas**, a do mestre e a do jogador.
- **Antes de reportar um bug:** repete. Se não repetir, reporta como *intermitente*.
- **Devolve** os achados em texto, com o caminho das fotos, e a lista do que **não** conseguiu testar.

### Skill `testar-app` (`.claude/skills/testar-app/SKILL.md`)

1. Compila e sobe o app numa porta só do QA, com chave de mestre de teste e `localhost` sem virar mestre sozinho.
2. Chama o agente com um circuito. **Um por vez**: o navegador é um só.
3. Confere os achados com acesso ao código: repete cada bug, junta os repetidos e tira o que já está em `docs/pendencias.md`, no backlog ou decidido num ADR.
4. Escreve o relatório e derruba o servidor.

## Circuitos

1. Primeira sessão e convite
2. Construção de mapa
3. Cenas e mundo gerados
4. Aliados, inimigos e fichas
5. **Combate (piloto)**
6. Luz, névoa e clima
7. Jogador e permissões
8. Salvar, carregar e reconectar
9. Uma sessão inteira, do começo ao fim

Cada um vira um arquivo curto em `.claude/skills/testar-app/circuitos/`, com **objetivos** ("derrube um inimigo e siga o combate"), nunca com cliques: o caminho é o que está sendo testado.

### Piloto: combate

- **Caminho feliz:** jogador cria personagem com ataque; mestre cria inimigos e põe em campo; iniciativa, turnos, mira, ataque, dano, cura, condição com duração, queda, levantar e encerrar.
- **Caminhos tortos:** valor vazio, negativo, enorme ou com letras; dano acima da vida; remover quem está na vez; recarregar a página no meio do turno; jogador agir fora da vez; mestre e jogador mexendo no mesmo personagem; cancelar a mira no meio; desfazer várias vezes; inimigo oculto revelado durante o combate.
- **Exploração livre** no fim, com limite de ações.

## Relatório (`docs/testes/qa/<data>-<circuito>.md`)

- **Resumo:** o que foi testado, o que não foi e os achados por tipo.
- **Bug:** gravidade (trava, atrapalha, detalhe), passos, o esperado, o que aconteceu, quantas vezes repetiu e a foto.
- **Fluxo confuso:** o objetivo, os cliques gastos, onde hesitou e um caminho mais curto. Alimenta a B-71.
- **Melhoria:** uma linha com o motivo.
- **Descartados na conferência**, com o porquê: mostra se o agente está dando alarme falso.

As fotos ficam em `.dev/qa/`, fora do Git.

## O que já foi provado (2026-12-26, build da 2.21.0)

- Mestre em `http://localhost:<porta>/?gm=<chave>` e jogador em `http://127.0.0.1:<porta>/` convivem no mesmo navegador: são endereços diferentes, e cada um guarda a própria identidade. O servidor sobe com `--no-gm-loopback --gm-key <chave de teste> --no-open --no-detect-addresses`.
- Criar personagem, arrastar da lista para o mapa e mover o token funcionam só pela tela, e o mestre vê a mudança.
- Quase todo botão e campo tem nome legível para o agente. O mapa é imagem: ali ele depende das fotos.
- As fotos ficam salvas em arquivo e servem de prova.

## A provar no piloto

- O agente limitado recebe mesmo só as ferramentas do navegador.
- Ele acerta alvos pequenos no mapa com vários tokens juntos.
- O mestre e **dois** jogadores ao mesmo tempo (o segundo exige um terceiro endereço, como `127.0.0.2`).
- Com o painel do navegador escondido, animações e tempos podem sair errados: achado de lentidão só vale com o painel à vista.

## Fases

1. **Piloto:** agente, skill e circuito de combate. Medida: achados reais, alarmes falsos, gasto de tokens e, se o dono mandar bugs conhecidos, quantos ele achou sozinho.
2. **Ajuste** com o que o piloto ensinar; decidir com o dono se segue.
3. **Os outros circuitos**, um por vez.
4. **Rodada completa** antes de lançar versão, se compensar.
