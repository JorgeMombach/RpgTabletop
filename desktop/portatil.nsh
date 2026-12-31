# Lançador do .exe portátil (B-107): abrir de novo com o app aberto traz a mesa para a frente, sem extrair por cima.
# O electron-builder não deixa trocar o roteiro do portátil; scripts/package.mjs chama estas macros dentro dele.
# Nomes por pacote (UNPACK_DIR_NAME): duas versões do app continuam abrindo juntas, cada uma na sua pasta.

!define APP_ABERTO "$INSTDIR\${PRODUCT_FILENAME}.exe"
!define TEMPO_ESGOTADO 258

# Antes de limpar a pasta e extrair. $1 = trava de quem está usando a pasta; $2 = aviso de "app aberto".
!macro usarAppAberto
  System::Call 'kernel32::CreateMutex(p 0, i 0, t "Local\${UNPACK_DIR_NAME}-pasta") p .r1'
  System::Call 'kernel32::CreateEvent(p 0, i 1, i 0, t "Local\${UNPACK_DIR_NAME}-aberto") p .r2'

  esperaPasta:
    System::Call 'kernel32::WaitForSingleObject(p r1, i 300) i .r3'
    IntCmp $3 ${TEMPO_ESGOTADO} 0 pastaLivre pastaLivre
    # Outro lançador está com a pasta: extraindo ou apagando (espera) ou com o app aberto (usa o dele).
    System::Call 'kernel32::WaitForSingleObject(p r2, i 0) i .r3'
    IntCmp $3 0 mostraAberto esperaPasta esperaPasta

  pastaLivre:
    # O lançador pode ter sido encerrado à força com o app aberto: o .exe em uso não abre para escrita.
    IfFileExists "${APP_ABERTO}" 0 extrai
    ClearErrors
    FileOpen $4 "${APP_ABERTO}" a
    IfErrors mostraAberto
    FileClose $4
    Goto extrai

  mostraAberto:
    # O app só abre uma janela: o segundo avisa o primeiro, que vem para a frente, e sai (desktop/src/main.ts).
    ${StdUtils.GetAllParameters} $R0 0
    BgImage::Destroy
    Exec '"${APP_ABERTO}" $R0'
    Quit

  extrai:
!macroend

!macro appAbriu
  System::Call 'kernel32::SetEvent(p r2)'
!macroend

# Dois cliques quase juntos: o app do segundo pode abrir antes, e o deste lançador se fecha. A pasta só pode ser
# apagada quando ninguém mais estiver usando o .exe.
!macro appFechou
  esperaUso:
    ClearErrors
    FileOpen $4 "${APP_ABERTO}" a
    IfErrors 0 semUso
    Sleep 500
    Goto esperaUso
  semUso:
    FileClose $4
  System::Call 'kernel32::ResetEvent(p r2)'
!macroend
