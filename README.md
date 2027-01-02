# Jamal's Tabletop

<p align="center"><img src="assets/logo-selo.svg" width="160" alt="Logo do Jamal's Tabletop"></p>

Simulador de combates de RPG de mesa (base D&D 5e). Quem hospeda é o **mestre**: abre o app (uma janela própria, com o servidor da sessão dentro) e os jogadores entram pelo navegador, sem instalar nada. O app é um registro compartilhado (vida, iniciativa, slots de magia, mapa e tokens): todo cálculo de dano, movimento e alcance fica com a mesa e as fichas.

Este é o repositório do código. **Para usar o app** (baixar, abrir, convidar jogadores, opções e problemas comuns): [publico/README.md](publico/README.md), que é também a página do repositório dos downloads.

[Changelog](CHANGELOG.md) · [Especificação e decisões](SPEC.md)

## Alternativa: Docker

Para quem já usa Docker ou tem um servidor em casa. A imagem oficial é publicada a cada versão em `ghcr.io/jorgemombach/rpgtabletop` (tags `latest`, `X.Y` e `X.Y.Z`).

No container o mestre **não** é reconhecido por `localhost` (as conexões chegam pela rede interna do Docker): ele entra pelo **link com a chave**, mostrado nos logs. Os endereços de convite também não são detectados lá dentro: informe-os em `PUBLIC_URLS`.

```bash
docker run -d --name simulador -p 3000:3000 -e GM_KEY=uma-chave-sua -e PUBLIC_URLS=http://192.168.0.10:3000 ghcr.io/jorgemombach/rpgtabletop:latest
```

```bash
docker logs simulador
```

O log mostra o *Link de mestre* e os endereços dos jogadores. Para encerrar: `docker stop simulador`.

Com o [`docker-compose.yml`](docker-compose.yml) do repositório (edite `GM_KEY` e `PUBLIC_URLS` antes): `docker compose up -d`, `docker compose logs`, `docker compose down`.

- `GM_KEY`: fixe uma chave (mín. 8 caracteres) para o link do mestre não mudar a cada reinício; sem ela, uma nova é gerada a cada início.
- `PUBLIC_URLS`: o(s) endereço(s) pelos quais os jogadores chegam nesta máquina (IP da LAN e/ou do Tailscale). Se publicar em outra porta (`-p 8080:3000`), use essa porta nos endereços.
- `SOUNDS_DIR`: pasta de músicas e sons do mestre dentro do container; monte uma pasta sua nela (ex.: `-v ./sons:/sons -e SOUNDS_DIR=/sons`). Sem ela, só os sons gerados pelo app.
- A imagem roda como usuário sem privilégios, tem healthcheck em `/healthz` e encerra limpo com `docker stop`.

## Desenvolvimento

Para quem mexe no código. Requer **Node.js 20.12 ou mais novo** (testado no 24 LTS); no Windows: `winget install OpenJS.NodeJS.LTS`.

```bash
npm install
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor (3999, para não brigar com o app do mestre aberto na 3000) + Vite (5173) com hot reload. Mestre em `http://localhost:5173`, jogadores em `http://<ip>:5173` |
| `npm run typecheck` | `tsc` em shared, server, client e desktop |
| `npm test` | Testes de integração do servidor |
| `npm run build` | Gera `dist/server.cjs` (servidor num arquivo, via esbuild) e `dist/public/` (client) |
| `npm start` | Roda `node dist/server.cjs` (precisa do `build` antes). A pasta `dist/` roda em qualquer máquina com Node, sem `npm install` |
| `npm run app` | Compila e abre o app do mestre (Electron) sem empacotar — para testar a janela, o aviso ao fechar etc. |
| `npm run package` | Gera o app do **sistema atual** em `release/` (electron-builder, ADR-18): `.exe` portátil, `.dmg` ou `.AppImage`. Com `-- --instalador`, o instalador do Windows |
| `npm run versao` | Sobe a versão da branch: `package.json`, `package-lock.json` e `CHANGELOG.md` ([docs/git-flow.md](docs/git-flow.md)) |
| `npm run traduzir-erro -- erro.txt` | Traduz um erro do app publicado, que vai compactado, para o arquivo e a linha do código |
| `npm run logo` | Regera o logo a partir das letras da MedievalSharp: `client/src/components/logoPaths.ts`, o favicon no `client/index.html` e `assets/logo*.svg` |
| `npm run icon` | Regera `assets/icon.ico`, `assets/icon.png` e `assets/splash.bmp` a partir de `assets/logo.svg` (rodar depois do `npm run logo` se o logo mudou) |
| `npm run paginas` | Serve as páginas de teste visual de `docs/design/` (com as texturas do chão) em `http://127.0.0.1:5197/` |

Regras do projeto (fluxo, testes, changelog e definição de pronto) estão no [CLAUDE.md](CLAUDE.md); os passo a passos de cada assunto (ação nova, **padrões de interface**, teste em tela, desempenho, publicar versão) estão em [.claude/skills/](.claude/skills/). Como o trabalho é tocado (sessões, backlog, decisões e onde está cada coisa): [docs/como-trabalhar.md](docs/como-trabalhar.md).

**Teste em tela (só em `npm run dev`):** no console do navegador, `window.rpgDev` monta cenas prontas (`await rpgDev.cena("ponte")`), tira a foto do mapa em tamanho real para `.dev/fotos/` (`await rpgDev.foto("nome")`) e manda ações do jogo (`rpgDev.act`). Com `?bench` no endereço, `window.rpgBench.run()` mede o desempenho (ou `run(["zoom"])` só um cenário).

**Arte da tela de entrada:** coloque uma imagem em `client/src/assets/login-bg.jpg` (ou `.png`/`.webp`) e ela vira o fundo da tela de entrada no próximo build. Sem o arquivo, o fundo é o padrão (o tapete de couro da mesa à luz de vela).

### Fluxo de trabalho e CI

O passo a passo, com os comandos, está em [docs/git-flow.md](docs/git-flow.md). Em resumo:

- O trabalho vai numa branch (`feat/…`, `fix/…`, `docs/…`) que sai da `develop` e volta para ela.
- A `master` é protegida e só recebe, por Pull Request aprovado, `develop`, `release/X.Y.Z` ou `hotfix/…`.
- Todo PR roda os **Testes** no Linux e no Windows: typecheck, testes e build (aba **Checks**).
- O PR para a `master` roda também:
  - **Executáveis**: o app do mestre (Electron) de Windows, Linux e macOS, com teste de fumaça. Ficam 1 dia em **Artifacts**, na página da execução.
  - **Build e teste de fumaça** da imagem Docker.
  - **Origem e versão do PR**: a branch é uma das três, e quem mexeu no app subiu a versão.
- **App de teste:** *Actions → CD dev → Run workflow*, a partir de qualquer branch. Sai um *Jamal's Tabletop DEV*, com faixa e dados próprios, que pode ficar aberto junto com o normal.

### Publicar uma versão

1. Na branch que vai para a `master`, com as mudanças escritas em *Não lançado* no [CHANGELOG.md](CHANGELOG.md), suba a versão e faça o commit:

   ```bash
   npm run versao
   ```

2. Abra o PR para a `master` e faça o merge.
3. O workflow **CD prod** vê a versão nova, testa tudo, gera o app dos 3 sistemas e a imagem Docker e só então publica a GitHub Release (com `.exe`, `.dmg`, `.AppImage` e `SHA256SUMS.txt`), a imagem no GHCR e a tag. Merge sem versão nova não publica nada.

### Estrutura

```
shared/   tipos do estado, contrato dos eventos Socket.IO, limites, regra de distância e versão
server/   Express + Socket.IO; estado em memória, ações (src/actions), permissões e filtro por papel
client/   Vite + React + Zustand; mapa com react-konva (src/map)
desktop/  app do mestre (Electron): janela, tela de abertura e aviso ao fechar; usa o startServer do server
scripts/  build (dist/), pacote do app (release/), versão, ícone e notas de release
assets/   ícones do app
docs/     guia visual (identidade, paleta, componentes)
.github/  CI (testes, app dos 3 sistemas, Docker) e release
```

A versão do app é o campo `version` do `package.json` raiz: aparece na interface, no console e no `/healthz`.

## Status

O app está em **alfa**. Depois da 2.28.0, a numeração voltou para 0.x: a versão seguinte é a 0.29.0, e a 1.0.0 fica para quando ele estiver pronto.

| Entregável | Status |
|---|---|
| E1–E7 — Simulador jogável (sessão, combatentes, dados, mapa, iniciativa, magias, ciclo da batalha) | ✅ v1.0.0 |
| E8 — Preparação para distribuição | ✅ v1.1.0 |
| E9 — Imagem Docker | ✅ v1.1.0 |
| E10 — Executável (Node SEA; substituído pelo app Electron na 2.0) | ✅ v1.1.0 |
| E11 — CI/CD e releases | ✅ v1.1.0 |
| E13 — Correções e identidade (Jamal's Tabletop) | ✅ v2.0.0 |
| E14 — Base de UX (Mantine) | ✅ v2.0.0 |
| E15 — NPCs neutros e condições | ✅ v2.0.0 |
| E16 — Dados no combate | ✅ v2.0.0 |
| E17 — Mapa: rotação, escala e áreas de magia | ✅ v2.0.0 |
| E19 — Efeitos persistentes no mapa | ✅ v2.0.0 |
| E20 — Identidade visual "Grimório sombrio" | ✅ v2.0.0 |
| E18 — Salvar e carregar sessão | ✅ v2.0.0 |
| E12 — App do mestre com janela própria (Electron) | ✅ v2.0.0 |
| Correções do app no macOS e no Windows | ✅ v2.0.1 |
| E21 — Quem está na luta (iniciativa em campo, ocultos, animais, conjurados) | ✅ v2.1.0 |
| E22 — Dados à vista (log destacável, rolagem animada) | ✅ v2.2.0 |
| E24 — Animações do campo e mudança de estado dos efeitos | ✅ v2.3.0 |
| E25 — Som (música, ambiente e efeitos para todos) e efeito Ácido | ✅ v2.4.0 |
| E26 — Melhorias da mesa (nomes, rolagens, log sincronizado) e clima no mapa | ✅ v2.5.0 |
| E23 — Celular e tablet (jogadores) | ✅ v2.6.0 |
| Som mais realista e barulho dos dados | ✅ v2.7.0 |
| Melhorias da mesa: ficha, combate, mapa (cenas, desenho, paredes e portas), base de tradução | ✅ v2.8.0 |
| Névoa de guerra (pintada, cômodo e visão dos personagens), tochas, regras da mesa, chefe com fases, abas do mestre, inglês e espanhol completos | ✅ v2.9.0 |
| Cara de jogo (tokens, paredes, mesa, efeitos, trilha de iniciativa, atalhos), setas dos jogadores, borracha, Luz sagrada e correções da mesa | ✅ v2.10.0 |
| Tochas fixas no mapa, andar com o mapa por W, A, S, D, correções de desempenho e dos dados | ✅ v2.11.0 |
| Configurações, baús com loot, armas no inventário, ficha completa em janela, ataques e magias com busca, pincel de efeitos, CA opcional | ✅ v2.12.0 |
| Cenário (objetos, paredes novas, painel Construir), fichas em arquivo, chat e sussurro, rolagens secretas e salvas, pausa, Dungeondraft, altura e direção, ver como jogador, catálogo SRD 5.1, tabelas aleatórias, hora do jogo | ✅ v2.13.0 |
| Diário da campanha, grid hexagonal e criação de mapa (terreno, água animada, vento, relevo, luz e sombras, paredes e janelas em alta definição, pisos, pontes, píer e escadas) | ✅ v2.14.0 |
| Troca do motor do mapa (objetos, sombras, névoa, efeitos e clima na placa de vídeo), moldura da cena, mar, terrenos novos, fontes de luz novas e desempenho (zoom, água, visão) | ✅ v2.15.0 |
| Desempenho em computador fraco (medidor de fps, arraste leve, resolução automática e qualidade do mapa), ponte por cima dos objetos, sombras suaves, objetos redesenhados e correções do mar, do clima e do aviso de não salvo | ✅ v2.16.0 |
| Mapa mais leve (placa de vídeo dedicada, partes do mapa juntas na placa, animações sem parar ao arrastar e dar zoom, pincéis sem derrubar o fps), terreno redesenhado, prévias de ponte, escada, área e objetos, ponteiro por ferramenta e teste de desempenho no app | ✅ v2.17.0 |
| Tutoriais guiados, busca de ações (Ctrl+K), menu do botão direito, relógio do céu, modos Preparar e Jogar, efeitos de ataque e de token, objetos novos, logo novo, sombra das tochas lisa e mapa sem engasgos com chuva, chat e dados | ✅ v2.18.0 |
| Correção: árvores e objetos não piscam mais ao dar zoom ou arrastar o mapa | ✅ v2.18.1 |
| Correções da sessão de jogo (relógio do céu, som do clima, zoom, log em janela própria), cura e itens de cura, passar personagem, sussurro entre jogadores, efeito de área livre, taverna com pátio, janelas e mobília, gerador de cenas liberado e mapa mais leve (primeira água, arraste em tela grande, ações sem engasgo) | ✅ v2.19.0 |
| Montar cenas conversando com a sua IA, mapa do mundo, navios, cachoeira, gerador de deserto, fazenda, portões da cidade e cidade, casas só de telhado, objetos por categoria, busca pelos nomes do jogo e correção de segurança na conexão da mesa | ✅ v2.20.0 |
| Correções da 2.20: cenas geradas, escadas e amostras do *Construir* aparecem bem mais rápido na primeira vez, com aviso enquanto a cena carrega; token anda de casa em casa com a seta segurada; teclas, rolagem e régua corrigidas | ✅ v2.21.0 |
| Correções do QA: edições de duas pessoas na mesma ficha se juntam em vez de se apagarem, janelas perguntam antes de descartar, porta secreta e inimigos ocultos não vazam para o jogador, combate, cenas geradas e tutoriais corrigidos; arrastar token sem engasgo, mapa parado sem gastar placa e celular mais leve | ✅ v2.22.0 |
| Arraste de token com rastro, contador de movimento e aviso ao atravessar efeito com dano; setas na diagonal; ruas à mão no *Terreno*, pincel sem falhas e moldura oferecida no começo da cena | ✅ v2.23.0 |
| Combate em lote (vários tokens de uma vez e dano em área pelo log), modo telão para TV ou projetor, zonas com gatilho, marcadores na cena, conjuntos e cenas em arquivo, catálogo das 319 magias do SRD em três idiomas, resumo da sessão no diário, tempo por turno e mostrar só para alguns jogadores | ✅ v2.24.0 |
| Catálogo de 485 itens do SRD em três idiomas (armas, armaduras, equipamentos e itens mágicos) para a ficha e os baús, item não identificado, busca Ctrl+K que acha as opções das ferramentas e os catálogos, desfazer no dano e na cura do log e ajustes nas zonas com gatilho e na carta da mesa | ✅ v2.25.0 |
| Andares na mesma cena (porão, sótão, torre), com o grupo dividido e cada jogador vendo só o andar do próprio personagem; escadas que levam de um andar a outro; iniciativa dos inimigos escondida, nome da magia na área e telão que enquadra a luta | ✅ v2.26.0 |
| Levar ao andar com um clique onde a pessoa chega, ir até quem está em outro andar pela iniciativa, escada que sugere o andar vizinho; cura no painel *Dados*, aviso do personagem caído e masmorra gerada que cada jogador descobre andando | ✅ v2.27.0 |
| Manutenção: nova forma de gerar e publicar o app, sem mudança no jogo | ✅ v2.27.1 |
| Quatro temas, mapa aberto na tela toda e menus mais simples; do ataque ao dano num clique, celular que diz o que falta e *Ver como jogador* com a mesa vazia; entrada dos jogadores e abertura do app no Windows mais rápidas | ✅ v2.28.0 |
| Aviso de versão nova no app do mestre, configurações que não zeram quando o app muda de porta, arquivos com nome mais curto e numeração de volta para 0.x | ✅ v0.29.0 |
| Instalador para Windows que se atualiza sozinho, mesa salva sozinha com *Continuar de onde parou?* e sessões grandes que voltam a abrir | ✅ v0.30.0 |
