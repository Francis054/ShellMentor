; ShellMentor Setup for Windows: a small double-click installer.
; It carries only install.ps1 (a few KB). Docker Desktop, Ollama, the AI model and
; ShellMentor itself are downloaded by install.ps1 while it runs, in a PowerShell
; window that shows each step and asks before changing anything.
; Built by make-bundle.sh:  makensis -DVERSION=... -DSRC=<dir with install.ps1> -DOUT=<exe> windows.nsi
Unicode true
!include "MUI2.nsh"

!ifndef VERSION
  !define VERSION "0.0.0"
!endif

Name "ShellMentor"
Caption "ShellMentor Setup"
OutFile "${OUT}"
RequestExecutionLevel user          ; install.ps1 asks Windows for admin rights only where it needs them (winget)
ShowInstDetails show
BrandingText "ShellMentor ${VERSION}"
VIProductVersion "1.0.0.0"
VIAddVersionKey "ProductName" "ShellMentor"
VIAddVersionKey "FileDescription" "ShellMentor Setup"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "ShellMentor"

!define MUI_ICON "shellmentor.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Set up ShellMentor on this computer"
!define MUI_WELCOMEPAGE_TEXT "ShellMentor teaches cybersecurity with real labs and a private AI mentor that runs on this computer.$\r$\n$\r$\nThis setup is small. When you press Install, a window opens that:$\r$\n$\r$\n  • installs Docker Desktop, if you don't have it$\r$\n  • uses your Ollama or LM Studio, or installs Ollama$\r$\n  • downloads an AI model that fits your memory$\r$\n  • downloads ShellMentor and starts it$\r$\n$\r$\nIt asks before each change. The first time takes 10-20 minutes and downloads 3-8 GB. You need 8 GB of memory and 20 GB of free disk."
!define MUI_FINISHPAGE_TITLE "ShellMentor setup has finished"
!define MUI_FINISHPAGE_TEXT "If it worked, your browser opened ShellMentor. Enter the unlock code the setup window showed, then create your account.$\r$\n$\r$\nUse the shellmentor command (open, stop, update, uninstall) in a new terminal, or run this setup again to update."

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_LANGUAGE "English"

Section "ShellMentor"
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  File "${SRC}/install.ps1"
  DetailPrint "Opening the ShellMentor setup window. Follow it there; this window waits for it."
  ; The window stays open at the end, also after an error, so the learner can read it.
  ExecWait `powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$$Host.UI.RawUI.WindowTitle = 'ShellMentor setup'; try { & '$PLUGINSDIR\install.ps1' } catch { Write-Host $$_ -ForegroundColor Red } finally { Write-Host; Read-Host 'Press Enter to close this window' | Out-Null }"` $0
  DetailPrint "The setup window closed (exit code $0)."
  SetOutPath "$TEMP"
SectionEnd
