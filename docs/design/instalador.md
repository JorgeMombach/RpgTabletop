# Instalador, aviso de versão nova e repositório público (B-03)

Desenho aprovado pelo dono em 2026-12-31. Feitas: as fases 1 a 5, que saíram na 0.29.0, e a 6, que sai na 0.30.0.

## Por quê

- O mestre baixa cada versão à mão e não sabe quando saiu uma nova.
- O `.exe` portátil leva uns 10 s para abrir, porque extrai o app a cada vez. Já extraído, abre em uns 2 s.
- O repositório vai ficar privado quando o dono assinar o GitHub Pro, e release de repositório privado só abre para colaborador.
- O app tem poucos usuários (amigos do dono, no Windows). A solução tem que ser pequena.

## Decidido

| Assunto | Decisão |
|---|---|
| Certificado (Windows e Mac) | Não pagar. O aviso do SmartScreen e o do Gatekeeper continuam |
| Instalador | Só no Windows. Linux e Mac seguem com `.AppImage` e `.dmg` |
| Portátil | Continua nos três sistemas, com **aviso e link** de download. Não se troca sozinho |
| Atualização automática | Só no instalador do Windows |
| CI/CD de hoje | Até a fase 5, não mudou. Na 6, o CD de prod ganhou o instalador |
| Primeiro instalador | Só DEV, para testar. Aceito, o de produção veio na fase 6 |
| Código do servidor | Compactado no build. Embaralhar, não por enquanto |
| Configurações do mestre | Num arquivo próprio do app. As do jogador ficam no navegador |
| Downloads | Um segundo repositório, público, só com os apps e um README de uso |

## Fases

Cada uma cabe numa sessão e numa branch.

### 1. Compactar o servidor (P) · feita em 2027-01-01

- `minify` no esbuild de `scripts/build.mjs` (servidor, usado também no Docker) e de `scripts/package.mjs` (app do mestre). A tela já vai compactada pelo Vite.
- **Hoje:** o servidor vai num arquivo só, sem comentários nem tipos, mas com o nome das funções.
- **Erros ilegíveis:** o build deixa um mapa em `mapas/` (fora do Git, do app e da imagem), e `npm run traduzir-erro` mostra o arquivo e a linha. **Mudou do combinado:** a CI não guarda o mapa. O mesmo commit gera sempre o mesmo, então ele é refeito a partir da versão do erro; um artefato venceria em dias.
- A ponte da extensão do Claude Desktop (`bridge.js`) também vai compactada.
- **Conferir antes:** código que dependa do nome de função ou classe (`.name`, `constructor.name`).
- **Pronto quando:** nenhum nome de função nosso aparece no `app.asar` nem na imagem, a fumaça da CI passa e um erro de teste é traduzido pelo mapa.
- **Limite:** dificulta a leitura, não impede. Proteção de verdade, só com o servidor hospedado por nós (B-04).

### 2. Configurações do mestre em arquivo próprio (P) · feita em 2027-01-01

- **Antes:** ficavam só no `localStorage` da janela, em `%APPDATA%\Jamal's Tabletop`. Sobrevivem a versões novas, mas são separadas por endereço: com a porta 3000 ocupada, o app abre na 3001 e aparece zerado.
- `configuracoes.json` na mesma pasta. O preload repõe as configurações no `localStorage` antes de a página rodar e grava quando mudam (a cada 2 s e ao fechar). **Mudou do combinado:** a página não participa, então nada mudou no client nem na ponte `window.desktop`.
- As listas ficam em `desktop/src/preferences.ts`. Chave nova no client tem que entrar numa delas, e um teste cobra.
- **Entram:** nome, tema, disposição, colunas e painéis, volume, idioma, preferências de dados e mapa, tutoriais vistos.
- **Ficam de fora:** chave de mestre, sessão, telão, rascunhos, tutorial aberto e leitura do diário, que são de cada mesa.
- Na primeira vez, aproveita o que já está no `localStorage`. Arquivo estragado: volta ao padrão, sem travar.
- **Pronto quando:** com a 3000 ocupada, o app abre com tudo no lugar.

### 3. Repositório público (M) · feita; falta rodar de verdade, na 0.29.0 ([ADR-35](../adr/ADR-35-repositorio-publico-so-para-os-downloads.md))

- **Do dono:** criar o repositório (sugestão: `jamals-tabletop`) e uma chave de acesso limitada a ele, com escrita de conteúdo, guardada no ambiente `prod` do repositório do código.
- Fluxo novo, que roda depois do **CD prod** e copia para lá a release já publicada (apps, `SHA256SUMS.txt` e notas). Se falhar, a publicação de hoje não é afetada, e dá para rodar de novo pelo botão.
- README só de uso: baixar, abrir em cada sistema, convidar jogadores, roteiro de uma sessão, opções e problemas comuns. O texto mora no repositório do código, e o fluxo copia. Assim há um texto só para manter.
- As notas da release não podem ter link para o repositório do código, que vai fechar.

### 4. Aviso de versão nova (M) · feita

- Ao abrir, o app do mestre pergunta ao repositório público qual é a última versão. Sem internet, segue calado. Nada sobre a mesa ou o mestre é enviado.
- Aviso discreto, só para o mestre, com *O que mudou* e *Baixar*. *Agora não* esconde até a versão seguinte. Nunca aparece no meio de um combate.
- O aviso usa o lugar do convite para o tutorial, que tem preferência. Depois do *Agora não*, a versão continua no menu do nome.
- *Baixar* abre no navegador o arquivo do sistema do mestre. O app só abre endereço do repositório dos downloads.
- O app DEV não avisa das versões de produção.
- **Depende da fase 3:** o endereço fica gravado no app, e se apontasse para o repositório de hoje pararia quando ele fechasse.

### 5. Instalador DEV para Windows (M) · feito, aceito pelo dono em 2027-01-02 ([ADR-36](../adr/ADR-36-instalador-do-windows-que-se-atualiza.md))

- NSIS do electron-builder, por usuário (sem administrador), com atalhos e desinstalador. Passo a passo com escolha da pasta, pedido pelo dono em 2027-01-02. Desinstalar não apaga as configurações nem as sessões.
- `electron-updater`: baixa só com o sim do mestre e instala **ao fechar**, para não derrubar a mesa.
- Fluxo próprio, só pelo botão. O app DEV já tem nome e pasta separados, então não mexe no de produção.
- O DEV se atualiza de uma pré-release fixa do repositório público, a `instalador-dev`, refeita a cada execução do fluxo.
- O cartão da fase 4 ganha *Atualizar*. O cartão mostra o andamento e fica até dizer que a versão está pronta (o menu do nome repete); se o download falhar, um aviso oferece *Tentar de novo*.
- Fechar o app no meio do download o joga fora: o app pergunta antes, com *Esperar e fechar*. Veio do primeiro teste do dono (2027-01-01), que fechou aos 33 s, com 15% baixados e nada na tela dizendo isso.
- Medido no notebook do dono: o instalado abre em 1,3 s; o instalador tem 153 MB e a atualização leva uns 12 s depois de fechar.
- **Testar:** instalar por cima, atualizar de uma versão DEV para outra, queda da internet no meio, mesa aberta, desinstalar, e o portátil e o instalado no mesmo computador.
- **Pronto quando:** o dono e os amigos atualizarem de uma versão para outra sem ajuda.

### 6. Instalador de produção (P) · feito; roda de verdade na 0.30.0

- Cada versão nova publica quatro apps: o instalador do Windows e os executáveis de Windows (portátil), Linux e Mac. Vão juntos para o repositório público, com o `latest.yml`, que anuncia a versão ao app instalado.
- O portátil continua avisando com link para o próprio portátil. Quem quiser passar para o instalado baixa o instalador uma vez: configurações e salvamentos são os mesmos.
- **Só dá para ver na versão seguinte:** a primeira atualização de produção será da 0.30.0 para a próxima.

## Fechar o repositório (quando o dono assinar o Pro)

Pode ser depois da fase 4, sem quebrar nada. Na hora:

- apagar os artefatos antigos da CI (uns 9 GB, com o prazo velho; vencem até o fim de janeiro de 2027). Os prazos de hoje já são curtos: 1 dia na CI, 3 no CD de prod e 7 no de dev;
- decidir se a imagem Docker continua pública. O dono tende a fechar. Ela leva o mesmo pacote compilado do `.exe`, não o projeto;
- conferir proteção da `master`, ambiente `prod` e cobrança.

## Limites conhecidos

| | Instala | Atualiza sozinho | Incômodo |
|---|---|---|---|
| Windows | sim | sim | SmartScreen, por falta de certificado |
| Linux | não precisa | seria possível; fora do escopo | sem atalho no menu |
| Mac | `.dmg` | não: exige app assinado | *Privacidade e Segurança › Abrir Mesmo Assim* |

Quem está na 2.28 ou antes precisa baixar à mão uma vez: essas versões não sabem procurar atualização.

## Testado e descartado: o portátil se trocar sozinho

É possível (2026-12-31, da 2.27.1 para a 2.28.0): com o app aberto o Windows não deixa mexer no `.exe`, mas com o antigo fechado o novo abre e apaga o antigo. Ficou de fora porque, com o instalador, serviria a pouca gente, e uma falha no meio deixaria a pessoa sem o app.

## Numeração

Decidida no [ADR-34](../adr/ADR-34-numeracao-0-x-ate-comecar-a-vender.md): a versão seguinte à 2.28.0 é a 0.29.0, e a regra já está em `scripts/versao.ts`. A fase 4 só pode sair em versão 0.x.

## Nomes dos arquivos

Decididos pelo dono em 2026-12-31. Os três primeiros já valem a partir da 0.29.0; o instalador, a partir da 0.30.0.

| Arquivo | Até a 2.28.0 | Agora |
|---|---|---|
| Portátil do Windows | `jamals-tabletop-2.28.0-win-x64.exe` | `jamals-tabletop-0.29.0.exe` |
| Linux | `jamals-tabletop-2.28.0-linux-x64.AppImage` | `jamals-tabletop-0.29.0.AppImage` |
| Mac | `jamals-tabletop-2.28.0-macos-arm64.dmg` | `jamals-tabletop-0.29.0.dmg` |
| Instalador do Windows | não existe | `jamals-tabletop.exe` |

- Só a versão no nome separa o portátil do instalador: o README e a página de download têm que dizer qual é qual, com o instalador primeiro.
- Sem a versão no nome, o instalador ganha um link fixo de download, que sempre traz a última.
- Se um dia houver Mac Intel ou Linux ARM, só o novo leva a arquitetura no nome.
- Os jobs da CI (`Executáveis / win-x64`…) não mudaram: são checks obrigatórios.
