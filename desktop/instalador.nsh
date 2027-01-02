# Instalador do Windows (ADR-36): telas, pasta de instalação, app aberto e o que a desinstalação apaga.
# As atualizações rodam sem janela: nada das telas daqui aparece nelas, e a pasta é a da instalação de antes.

!ifndef BUILD_UNINSTALLER
  Var textoDaPasta
  Var pastaEscolhida
!endif

!macro customHeader
  LangString boasVindas ${LANG_ENGLISH} "This will install ${PRODUCT_NAME} ${VERSION} on your computer.$\r$\n$\r$\nIt does not ask for an administrator password. Next, you choose the folder."
  LangString boasVindas ${LANG_PORTUGUESEBR} "Vamos instalar o ${PRODUCT_NAME} ${VERSION} neste computador.$\r$\n$\r$\nNão é preciso senha de administrador. Na próxima tela, você escolhe a pasta."
  LangString boasVindas ${LANG_SPANISHINTERNATIONAL} "Vamos a instalar ${PRODUCT_NAME} ${VERSION} en este equipo.$\r$\n$\r$\nNo hace falta contraseña de administrador. En la siguiente pantalla eliges la carpeta."
  LangString pastaNova ${LANG_ENGLISH} "Choose where to install. The app gets a folder of its own, ${APP_PACKAGE_NAME}, inside the one you choose."
  LangString pastaNova ${LANG_PORTUGUESEBR} "Escolha onde instalar. O app fica numa pasta só dele, ${APP_PACKAGE_NAME}, dentro da que você escolher."
  LangString pastaNova ${LANG_SPANISHINTERNATIONAL} "Elige dónde instalar. La aplicación queda en una carpeta propia, ${APP_PACKAGE_NAME}, dentro de la que elijas."
  LangString jaInstalado ${LANG_ENGLISH} "Already installed on this computer: version"
  LangString jaInstalado ${LANG_PORTUGUESEBR} "O app já está instalado neste computador: versão"
  LangString jaInstalado ${LANG_SPANISHINTERNATIONAL} "La aplicación ya está instalada en este equipo: versión"
  LangString vaiTrocar ${LANG_ENGLISH} "It will be replaced by version ${VERSION}. Your settings and saved sessions are kept. To move the app, choose another folder."
  LangString vaiTrocar ${LANG_PORTUGUESEBR} "Ela será trocada pela ${VERSION}. Suas configurações e sessões salvas continuam. Para mudar o app de lugar, escolha outra pasta."
  LangString vaiTrocar ${LANG_SPANISHINTERNATIONAL} "Se reemplazará por la ${VERSION}. Tu configuración y las sesiones guardadas se conservan. Para mover la aplicación, elige otra carpeta."
  LangString semPermissao ${LANG_ENGLISH} "Windows does not allow installing in this folder:$\r$\n$R0$\r$\n$\r$\nChoose another one."
  LangString semPermissao ${LANG_PORTUGUESEBR} "O Windows não deixa instalar nesta pasta:$\r$\n$R0$\r$\n$\r$\nEscolha outra."
  LangString semPermissao ${LANG_SPANISHINTERNATIONAL} "Windows no permite instalar en esta carpeta:$\r$\n$R0$\r$\n$\r$\nElige otra."
  LangString pastaDeOutro ${LANG_ENGLISH} "Another program is already installed in this folder:$\r$\n$R0$\r$\n$\r$\nChoose another one."
  LangString pastaDeOutro ${LANG_PORTUGUESEBR} "Já há outro programa instalado nesta pasta:$\r$\n$R0$\r$\n$\r$\nEscolha outra."
  LangString pastaDeOutro ${LANG_SPANISHINTERNATIONAL} "Ya hay otro programa instalado en esta carpeta:$\r$\n$R0$\r$\n$\r$\nElige otra."
  LangString vaiSair ${LANG_ENGLISH} "This removes ${PRODUCT_NAME} from this computer.$\r$\n$\r$\nYour settings and saved sessions are kept."
  LangString vaiSair ${LANG_PORTUGUESEBR} "Isto tira o ${PRODUCT_NAME} deste computador.$\r$\n$\r$\nSuas configurações e sessões salvas continuam guardadas."
  LangString vaiSair ${LANG_SPANISHINTERNATIONAL} "Esto quita ${PRODUCT_NAME} de este equipo.$\r$\n$\r$\nTu configuración y las sesiones guardadas se conservan."
!macroend

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TEXT "$(boasVindas)"
  !insertmacro MUI_PAGE_WELCOME
!macroend

!macro customUnWelcomePage
  !define MUI_WELCOMEPAGE_TEXT "$(vaiSair)"
  !insertmacro MUI_UNPAGE_WELCOME
!macroend

# Pula a tela "para mim ou para todos": é sempre para quem instala, o que já ficou decidido ao abrir.
!macro customInstallMode
  Abort
!macroend

!macro customInit
  # Com telas, o electron-builder dá à pasta o nome do .exe, que é o mesmo no app DEV e no de produção: um cairia em cima do
  # outro. Aqui cada um fica na sua, como era no instalador sem telas.
  !insertmacro GetDParameter $R0
  ${if} $R0 == ""
  ${andIf} $perUserInstallationFolder == ""
    ${GetParent} "$INSTDIR" $R0
    StrCpy $INSTDIR "$R0\${APP_PACKAGE_NAME}"
  ${endIf}

  StrCpy $pastaEscolhida $INSTDIR
  StrCpy $textoDaPasta "$(pastaNova)"
  ${if} $perUserInstallationFolder != ""
  ${andIf} ${FileExists} "$perUserInstallationFolder\${APP_EXECUTABLE_FILENAME}"
    ReadRegStr $R0 HKCU "${UNINSTALL_REGISTRY_KEY}" DisplayVersion
    StrCpy $textoDaPasta "$(jaInstalado) $R0. $(vaiTrocar)"
  ${endIf}
!macroend

# A tela da pasta é nossa, e não a do electron-builder (allowToChangeInstallationDirectory): a dele aceita qualquer caminho
# que contenha o nome do app e não confere se dá para gravar.
!macro customPageAfterChangeDir
  !define MUI_DIRECTORYPAGE_TEXT_TOP "$textoDaPasta"
  !define MUI_DIRECTORYPAGE_VARIABLE $pastaEscolhida
  !define MUI_PAGE_CUSTOMFUNCTION_LEAVE conferirPasta
  !insertmacro MUI_PAGE_DIRECTORY

  Function conferirPasta
    ${NSD_GetText} $mui.DirectoryPage.Directory $R0
    ${do}
      StrCpy $R1 $R0 1 -1
      ${if} $R1 != "\"
        ${break}
      ${endIf}
      StrCpy $R0 $R0 -1
    ${loop}

    # Sempre numa pasta com o nome do app, menos se for a da instalação de antes.
    ${GetFileName} "$R0" $R1
    ${if} $R0 != $perUserInstallationFolder
      ${if} $R1 != "${APP_PACKAGE_NAME}"
        StrCpy $R0 "$R0\${APP_PACKAGE_NAME}"
      ${endIf}
      # O desinstalador é o último arquivo gravado: uma cópia interrompida não tem, e instalar por cima a conserta.
      ${if} ${FileExists} "$R0\Uninstall*.exe"
      ${andIf} $R0 != $perUserInstallationFolder
        MessageBox MB_OK|MB_ICONEXCLAMATION "$(pastaDeOutro)"
        Abort
      ${endIf}
    ${endIf}

    # Antes de tirar a versão que já está instalada, confere se dá para gravar.
    ClearErrors
    CreateDirectory "$R0"
    FileOpen $R1 "$R0\teste-de-gravacao.tmp" w
    ${if} ${Errors}
      RMDir "$R0"
      MessageBox MB_OK|MB_ICONEXCLAMATION "$(semPermissao)"
      Abort
    ${endIf}
    FileClose $R1
    Delete "$R0\teste-de-gravacao.tmp"
    RMDir "$R0"
    StrCpy $INSTDIR $R0
  FunctionEnd
!macroend

# A checagem padrão do electron-builder chama o PowerShell até seis vezes (~20 s por atualização) e fecha o app à força,
# o que derrubaria a mesa de quem reabriu logo depois de fechar. Aqui: o .exe em uso não abre para escrita.
!macro customCheckAppRunning
  StrCpy $R1 0
  # Ao mudar de pasta, o app que pode estar aberto é o da pasta de antes.
  StrCpy $R2 $INSTDIR
  ${if} $perUserInstallationFolder != ""
    StrCpy $R2 $perUserInstallationFolder
  ${endIf}

  esperaFechar:
    IfFileExists "$R2\${APP_EXECUTABLE_FILENAME}" 0 appFechado
    ClearErrors
    FileOpen $R0 "$R2\${APP_EXECUTABLE_FILENAME}" a
    IfErrors 0 soltaArquivo
    # Até 15 s: ao atualizar, o app acabou de ser fechado e ainda pode estar saindo.
    IntOp $R1 $R1 + 1
    Sleep 500
    IntCmp $R1 30 0 esperaFechar 0
    # Sem janela (atualizando), desiste: a versão de antes continua, e o app oferece a atualização de novo.
    StrCpy $R1 0
    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(appCannotBeClosed)" /SD IDCANCEL IDRETRY esperaFechar
    SetErrorLevel 2
    Quit

  soltaArquivo:
    FileClose $R0

  appFechado:
!macroend

# O app reabriu no instante em que a atualização começava, e a versão antiga não pôde sair: desiste sem mostrar erro.
!macro customUnInstallCheck
  IfErrors 0 +2
  Return
  ${if} $R0 != 0
    ${ifNot} ${Silent}
      MessageBox MB_OK|MB_ICONEXCLAMATION "$(uninstallFailed): $R0"
    ${endIf}
    SetErrorLevel 2
    Quit
  ${endif}
!macroend

# Desinstalar de verdade (não a troca de versão) apaga também o instalador baixado: ~150 MB que ninguém acharia.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    RMDir /r "$LOCALAPPDATA\${APP_PACKAGE_NAME}-updater"
  ${endif}
!macroend

# O padrão do electron-builder apaga a pasta inteira, também a cada atualização, e levaria uma sessão que o mestre tivesse
# salvo nela. Aqui saem só as partes do app (lista feita por scripts/package.mjs). Vão primeiro para uma subpasta, para
# voltarem todas se uma estiver em uso.
!macro guardarParte NOME
  ${if} $R3 == ""
  ${andIf} ${FileExists} "$INSTDIR\${NOME}"
    ClearErrors
    Rename "$INSTDIR\${NOME}" "$INSTDIR\versao-anterior\${NOME}"
    ${if} ${Errors}
      StrCpy $R3 "${NOME}"
    ${endIf}
  ${endIf}
!macroend

!macro devolverParte NOME
  ${if} ${FileExists} "$INSTDIR\versao-anterior\${NOME}"
    Rename "$INSTDIR\versao-anterior\${NOME}" "$INSTDIR\${NOME}"
  ${endIf}
!macroend

!macro customRemoveFiles
  !include "${PROJECT_DIR}\dist\partes.nsh"
  # Fora da pasta, para ela poder sair.
  SetOutPath $TEMP
  StrCpy $R3 ""
  RMDir /r "$INSTDIR\versao-anterior"
  CreateDirectory "$INSTDIR\versao-anterior"
  !insertmacro cadaParte guardarParte
  ${if} $R3 != ""
    !insertmacro cadaParte devolverParte
    RMDir "$INSTDIR\versao-anterior"
    Abort "$R3"
  ${endIf}
  !insertmacro guardarParte "${UNINSTALL_FILENAME}"
  RMDir /r "$INSTDIR\versao-anterior"
  # Só sai se ficou vazia.
  RMDir "$INSTDIR"
!macroend
