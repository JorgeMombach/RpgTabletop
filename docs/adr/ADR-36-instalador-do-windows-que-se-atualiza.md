# ADR-36 — Instalador do Windows que se atualiza

- **Status:** aceito pelo dono para o app DEV (B-03, fase 5). O de produção (fase 6) depende do aceite dele depois do teste.
- **Contexto:** o portátil extrai o app a cada abertura (uns 10 s), e cada versão nova é baixada à mão. O dono não vai pagar certificado nem servidor.
- **Decisão:**
  - Instalador NSIS do electron-builder, por usuário: sem administrador e sem perguntas. Só no Windows; o portátil continua nos três sistemas.
  - O app instalado se atualiza com o `electron-updater`: baixa só com o sim do mestre, confere o SHA-512 e instala **ao fechar**, nunca com a mesa aberta.
  - O app sabe que foi instalado pelo `app-update.yml`, que só o pacote do instalador leva. O portátil segue com o aviso da fase 4.
  - O DEV sai por um fluxo próprio (`instalador-dev.yml`), só pelo botão, e fica numa pré-release fixa do repositório dos downloads, a `instalador-dev`, refeita a cada execução.
- **Alternativas:**
  - Uma pré-release por versão DEV: encheria a página que os usuários veem, e alguém teria que apagar as velhas.
  - Baixar só a diferença entre versões: economiza download, mas exige guardar os arquivos das versões antigas. Fica para quando o tamanho incomodar.
  - Instalador que pergunta a pasta: mais telas para o usuário, sem ganho para ele.
- **Consequências:**
  - Sem certificado, o SmartScreen avisa na primeira instalação.
  - Quem tiver a chave `DOWNLOADS_TOKEN` consegue mandar um programa para os computadores com o app instalado. Por isso ela fica só nos ambientes do GitHub, escreve num repositório só e não entra no job que compila.
  - Atualizar leva uns 12 s depois de fechar, medido no notebook do dono. Por uns 10 s o app não está na pasta, e o atalho não abre.
  - A checagem de "app aberto" é nossa (`desktop/instalador.nsh`). A do electron-builder gastava uns 20 s e fechava o app à força; a nossa espera e desiste. Quem reabre o app no começo da atualização continua na versão de antes e recebe a oferta de novo.
  - Computador desligado no meio da cópia deixa a pasta pela metade: instalar de novo por cima conserta.
  - Os números do DEV vêm das execuções desse fluxo, e não batem com os do CD dev.
