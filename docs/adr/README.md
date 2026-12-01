# Decisões (ADRs)

Cada decisão de estrutura ou de produto que muda como o projeto é feito fica num arquivo curto: **contexto, decisão, alternativas e consequências**, em umas 20 linhas no máximo. A SPEC mantém o índice; o detalhe de cada assunto fica no documento de desenho dele (`docs/design/`).

Decisão nova: o próximo número livre, `ADR-NN-assunto-curto.md`, com o mesmo formato, e uma linha aqui e na seção 8 da SPEC. Decisão que troca outra: a antiga ganha "*substituído pelo ADR-NN*" no título e continua aqui (o porquê da mudança fica registrado).

- [ADR-01 — Topologia: mestre como host (cliente-servidor)](ADR-01-topologia-mestre-como-host.md)
- [ADR-02 — Conectividade remota via VPN mesh](ADR-02-conectividade-remota-via-vpn-mesh.md)
- [ADR-03 — Stack: TypeScript, Node + Express + Socket.IO, Vite + React](ADR-03-stack-typescript-node-express-socket-io.md)
- [ADR-04 — Estado em memória, sem persistência](ADR-04-estado-em-memoria-sem-persistencia.md)
- [ADR-05 — Sincronização por estado completo filtrado por papel](ADR-05-sincronizacao-por-estado-completo-filtrado-por.md)
- [ADR-06 — Sistema como registro, sem motor de regras](ADR-06-sistema-como-registro-sem-motor-de.md)
- [ADR-07 — Rolagem de dados no servidor](ADR-07-rolagem-de-dados-no-servidor.md)
- [ADR-08 — Mapa com Konva (react-konva)](ADR-08-mapa-com-konva.md)
- [ADR-09 — Identidade sem autenticação; mestre definido por ser o host](ADR-09-identidade-sem-autenticacao-mestre-definido-por.md)
- [ADR-10 — Capacidade: 1 mestre + até 6 jogadores](ADR-10-capacidade-1-mestre-ate-6-jogadores.md)
- [ADR-11 — Executável com Node SEA (Single Executable Application) — *substituído pelo ADR-18 na 2.0*](ADR-11-executavel-com-node-sea.md)
- [ADR-12 — Chave de mestre como alternativa ao loopback](ADR-12-chave-de-mestre-como-alternativa-ao.md)
- [ADR-13 — Docker como forma secundária de rodar](ADR-13-docker-como-forma-secundaria-de-rodar.md)
- [ADR-14 — CI/CD no GitHub Actions](ADR-14-ci-cd-no-github-actions.md)
- [ADR-15 — Mantine como biblioteca de componentes](ADR-15-mantine-como-biblioteca-de-componentes.md)
- [ADR-16 — Nome do produto: Jamal's Tabletop](ADR-16-nome-do-produto-jamal-s-tabletop.md)
- [ADR-17 — Salvar/carregar por arquivo (evolução do ADR-04)](ADR-17-salvar-carregar-por-arquivo.md)
- [ADR-18 — App do mestre com Electron (substitui o ADR-11)](ADR-18-app-do-mestre-com-electron.md)
- [ADR-19 — Mapa desenhado na placa de vídeo (WebGL2), dentro do palco Konva](ADR-19-mapa-desenhado-na-placa-de-video.md)
- [ADR-20 — Alterações não salvas contadas no servidor](ADR-20-alteracoes-nao-salvas-contadas-no-servidor.md)
- [ADR-21 — Resolução dinâmica e qualidade do mapa para computador fraco](ADR-21-resolucao-dinamica-e-qualidade-do-mapa.md)
- [ADR-22 — Desenho novo aprovado em página de teste antes de entrar no app](ADR-22-desenho-novo-aprovado-em-pagina-de-teste.md)
- [ADR-23 — Contexto para agentes: núcleo pequeno, passo a passo sob demanda](ADR-23-contexto-para-agentes.md)
