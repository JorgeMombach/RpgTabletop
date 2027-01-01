# Instalador do Windows (ADR-36): como saber se o app está aberto, ao instalar, atualizar e desinstalar.
# A checagem padrão do electron-builder chama o PowerShell até seis vezes (~20 s por atualização) e fecha o app à força,
# o que derrubaria a mesa de quem reabriu logo depois de fechar. Aqui: o .exe em uso não abre para escrita.
!macro customCheckAppRunning
  StrCpy $R1 0

  esperaFechar:
    IfFileExists "$INSTDIR\${APP_EXECUTABLE_FILENAME}" 0 appFechado
    ClearErrors
    FileOpen $R0 "$INSTDIR\${APP_EXECUTABLE_FILENAME}" a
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
