# Backlog

A fila do que fazer. Uma sessão de agente (ou uma pessoa) pega **o primeiro item "pronto para fazer"** de cima para baixo, faz numa branch própria e, ao parar, atualiza o item. Itens feitos saem daqui no fechamento da versão (o histórico até a 2.16 está em [historico/backlog-ate-2.16.md](historico/backlog-ate-2.16.md)); o que o usuário percebe vai para o CHANGELOG.

## Como usar

- **Pedido novo do dono** vira um item no fim de *Fila* (ou onde ele mandar), com o número seguinte (`B-NN`). Ideia solta, sem decisão, vai para *Ideias*.
- **Antes de começar:** ler só o item, os documentos e ADRs que ele cita e as skills do assunto (tabela no `CLAUDE.md`). Item grande ou com escolha do dono: propor o plano em fases e esperar o "segue".
- **Pronto** é o do `CLAUDE.md` (typecheck, testes, teste em tela com antes/depois quando aparece, medição quando pesa, CHANGELOG e roteiro de teste) mais o *Pronto quando* do item.
- **Ao parar** (terminou, sessão acabou ou mudou de assunto): atualizar o status e as *Notas* (o que foi feito, o que falta, decisões e o porquê). É isso que a próxima sessão lê; a conversa não vai junto.
- **Decisão que muda como o projeto é feito** vira um ADR em [adr/](adr/README.md).
- **Defeito pequeno achado no caminho** (não quebra o uso): uma linha em [pendencias.md](pendencias.md), na área dele.

### Formato do item

```markdown
### B-NN — Título curto (P | M | G) · status
- **Por quê:** o que o dono quer e para quê (palavras dele quando der).
- **Pronto quando:** o que dá para conferir no fim.
- **Testes:** unitário (qual arquivo/caso), em tela (cena e o que comparar), desempenho (quais cenários), ou "não se aplica" com o motivo.
- **Onde mexer:** caminhos prováveis e documentos/ADRs de referência.
- **Notas:** (a sessão escreve ao parar) feito, falta, decisões.
```

Tamanho: P = uma sessão curta; M = uma sessão; G = dividir em fases (cada fase cabe numa sessão). Status: `ideia` → `pronto para fazer` → `em andamento (branch)` → `feito (vX.Y.Z)` ou `em espera (motivo)`.

## Fila

### B-01 — Pintar água 50 vezes ficou mais lento (M) · feito, na branch feat/ajustes-2.17
- **Por quê:** desempenho é prioridade. No teste de desempenho, o cenário `water50` foi de p95 50 ms (2026-11-25, `docs/desempenho/2026-11-25-zoom-agua.json`) para 67 ms (2026-12-01, `2026-12-01-relevo.json`).
- **Pronto quando:** a causa está achada e, se for regressão, o `water50` volta a ≤ 50 ms sem perder o mar aberto nem a costa (2.16) — ou está explicado por que o custo novo é o preço de algo aprovado, com o número registrado.
- **Testes:** `rpgBench.run(["water50"])` antes e depois (e `repeatWater` para separar ruído); testes de água (`server/test/water.test.ts`) verdes; foto do mar aberto e de um lago antes/depois (`rpgDev.cena("mar")`).
- **Onde mexer:** suspeitos são o preenchimento do mar aberto (`SEA_FILL_CELLS` em `shared/src/water.ts`, campo maior a cada traço) e a moldura no Worker (`client/src/map/ground/waterWorker.ts`). Skill `desempenho` (seção *Achar a causa de uma piora*). [design/mar.md](design/mar.md), [design/agua.md](design/agua.md).
- **Notas:** (2026-12-01) **Não é regressão do código; é o ambiente da medição.**
  - A/B no mesmo navegador, 1600 × 900, cada lado com servidor e Vite próprios e limpos (worktrees temporárias, portas 3988/3989 e 5183/5184): `edfe2d7` (o dos 50 ms) deu `repeatWater(50)` p95 50,1 e 50,0; o código atual (2.16.0) deu 50,0 e 50,0, e o `run(["water50"])` deu 50,1 e 50,0 ([2026-12-01-agua-limpo.json](desempenho/2026-12-01-agua-limpo.json)). As tarefas longas de cada ação têm a mesma mediana nos dois (54–56 ms).
  - No dev de sempre (5173/3999), o mesmo código e o mesmo estado da mesa deram 66,6, 66,6 e 83,2. A diferença: havia um **Chrome conectado ao mesmo dev** (o `npm run dev` abre uma aba sozinho, `open: true` em `client/vite.config.ts`). Essa aba entra como mestre, segue a cena de teste e redesenha a cena pesada a cada ação, disputando processador e placa de vídeo com a medição. As medições de 2026-12-01 (`arraste`, `relevo`) provavelmente pegaram isso.
  - Onde vai o tempo de cada ação (para quem for otimizar depois): o `state:full` dispara um render do React no microtask logo após a mensagem do socket (o Zustand usa `useSyncExternalStore`, faixa síncrona); render ~10–20 ms (o shell inteiro, `DesktopShell`, re-renderiza a cada ação; muitos `Box`/`Tooltip` do Mantine) e o resto da tarefa (~30 ms) é commit e efeitos. Os handlers do socket, o ack e o desenho na placa (`GroundRenderer.render` ~2 ms) são baratos. Tudo medido no dev (React em modo de desenvolvimento, mais lento que o empacotado).
  - O p95 do `water50` anda em degraus de quadro (50 = 3 quadros, 66,6 = 4): tarefas de 30–60 ms ficam na fronteira, então uma rodada só não separa piora de ruído.
  - Para não repetir (decisão do dono: skill + aviso no teste): rota de dev `GET /__dev/conexoes` (`server/src/app.ts`, só com `--dev` e só do próprio computador; teste em `server/test/dev-connections.test.ts`) conta as conexões que entraram na mesa; o `rpgBench` (`client/src/bench/bench.ts`) pergunta ao começar, avisa no console se há mais de uma e grava `connections` no relatório do `run`. Skill `desempenho`: passo "Só esta aba na mesa" e o roteiro do A/B com worktree. Conferido no dev com o Chrome aberto: `connections: 2` e o aviso no console. Sem linha no CHANGELOG nem no roteiro de teste: só muda o teste de desempenho do desenvolvimento.

### B-02 — Medir a 2.16 no PC com placa integrada (P) · em espera (depende do dono)
- **Por quê:** os ganhos do bloco de desempenho da 2.16 (arraste no palco, resolução automática, relevo no Worker) só aparecem em máquina fraca; aqui elas não perdem quadros.
- **Pronto quando:** o dono anotou, com *Mostrar fps*, o fps parado, arrastando e com água/clima, e se a *resolução* baixou sozinha; o resultado está nas *Notas* e, se ainda engasgar, há item novo com o caso.
- **Testes:** roteiro em [testes/2.16.md](testes/2.16.md), seção de desempenho.
- **Onde mexer:** nada até o resultado. [adr/ADR-21-resolucao-dinamica-e-qualidade-do-mapa.md](adr/ADR-21-resolucao-dinamica-e-qualidade-do-mapa.md).
- **Notas:** —

### B-03 — Instalador com atualização (G) · em espera (custo, desde 2026-11-04)
- **Por quê:** trocar o executável portátil por instalador com atualização automática ou opcional.
- **Pronto quando:** a definir quando sair da espera. Sem certificado pago o Windows mostra aviso; no Mac, sem assinatura, a atualização automática provavelmente não funciona.
- **Testes:** a definir (empacotamento: `npm run package`, checks de executáveis da CI).
- **Onde mexer:** `scripts/package.mjs`, `desktop/`; skill `publicar-versao`; [adr/ADR-18-app-do-mestre-com-electron.md](adr/ADR-18-app-do-mestre-com-electron.md).
- **Notas:** —

### B-04 — Hospedagem sob demanda, sem VPN (G) · em espera (custo)
- **Por quê:** a VPN incomoda, mas dá para jogar. Decisão já tomada: servidor ligado só durante a sessão (umas 5 horas), sem previsão de comercializar; o mestre salva o arquivo no fim e carrega na próxima, como hoje.
- **Pronto quando:** a definir. Antes: comparar máquina paga por hora, planos gratuitos com conexão em tempo real e túnel a partir do PC do mestre, sem instalar nada nos jogadores; medir envio dos mapas e estabilidade contra a VPN; pesquisar preços na hora.
- **Testes:** a definir.
- **Onde mexer:** imagem Docker e chave de mestre já existem ([adr/ADR-13-docker-como-forma-secundaria-de-rodar.md](adr/ADR-13-docker-como-forma-secundaria-de-rodar.md), [adr/ADR-12-chave-de-mestre-como-alternativa-ao.md](adr/ADR-12-chave-de-mestre-como-alternativa-ao.md)).
- **Notas:** junto com isto: permissão de mestre e jogadores escolhida ao criar a sala.

### B-05 — Assinatura dos executáveis (P) · em espera (certificados pagos)
- **Por quê:** tirar o aviso do SmartScreen no Windows e do Gatekeeper no Mac.
- **Pronto quando:** a definir quando houver certificado.
- **Testes:** release na CI com os executáveis assinados.
- **Onde mexer:** workflow de release, `scripts/package.mjs`; skill `publicar-versao`.
- **Notas:** —

## Ideias

(soltas, sem decisão; sobem para a *Fila* quando o dono decidir)
