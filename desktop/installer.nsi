; فروش‌یار — نصب‌کننده ویندوز (NSIS)
; نصب در سطح کاربر (بدون نیاز به دسترسی مدیر)، با شورت‌کات دسکتاپ و منوی استارت
; داده‌های کاربر (localStorage داخل %APPDATA%\ForoshYar) هنگام حذف حفظ می‌شود

Unicode true
!include "MUI2.nsh"

!define APP_NAME "فروش‌یار"
!define APP_ID "ir.foroshyar.desktop"
!define APP_VERSION "1.3.0"
!define APP_PUBLISHER "Mohammadamin Mohabbati"
!define APP_SITE "mailto:mohammadaminmohabbatii@gmail.com"

Name "${APP_NAME}"
OutFile "ForoshYar-Setup-${APP_VERSION}.exe"
InstallDir "$LOCALAPPDATA\ForoshYar"
InstallDirRegKey HKCU "Software\${APP_ID}" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma

!define MUI_ABORTWARNING
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"

; زبان‌ها — فارسی پیش‌فرض، انگلیسی هم موجود است
!insertmacro MUI_LANGUAGE "Farsi"
!insertmacro MUI_LANGUAGE "English"

; صفحه‌های نصب
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

; صفحه‌های حذف
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

Function .onInit
  SetShellVarContext current
FunctionEnd

Section "Install" SecMain
  SetOutPath "$INSTDIR"

  ; بستن نسخه در حال اجرا قبل از کپی
  DetailPrint "بستن نسخه در حال اجرا (در صورت وجود)…"
  nsExec::Exec 'taskkill /IM ForoshYar.exe /F /T'

  ; فایل‌های برنامه
  File /r "app\*.*"

  ; ثبت اطلاعات حذف و مسیر
  WriteRegStr HKCU "Software\${APP_ID}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\${APP_ID}" "" "$INSTDIR\ForoshYar.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}" \
    "DisplayName" "${APP_NAME}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}" \
    "DisplayVersion" "${APP_VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}" \
    "Publisher" "${APP_PUBLISHER}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}" \
    "URLInfoAbout" "${APP_SITE}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}" \
    "DisplayIcon" "$INSTDIR\ForoshYar.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}" \
    "UninstallString" "$INSTDIR\Uninstall.exe"
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}" \
    "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}" \
    "NoRepair" 1
  WriteUninstaller "$INSTDIR\Uninstall.exe"

  ; شورت‌کات‌ها
  CreateDirectory "$SMPROGRAMS\${APP_NAME}"
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk" "$INSTDIR\ForoshYar.exe"
  CreateShortCut "$SMPROGRAMS\${APP_NAME}\حذف ${APP_NAME}.lnk" "$INSTDIR\Uninstall.exe"
  CreateShortCut "$DESKTOP\${APP_NAME}.lnk" "$INSTDIR\ForoshYar.exe"
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  nsExec::Exec 'taskkill /IM ForoshYar.exe /F /T'
  Sleep 600

  ; شورت‌کات‌ها
  Delete "$DESKTOP\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}\حذف ${APP_NAME}.lnk"
  RMDir "$SMPROGRAMS\${APP_NAME}"

  ; فایل‌های برنامه — توجه: پوشه %APPDATA%\ForoshYar (داده کاربر) حفظ می‌شود
  RMDir /r "$INSTDIR"

  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}"
  ; کلید Software\${APP_ID} حفظ می‌شود تا مسیر نصب در نصب مجدد یاد بماند
SectionEnd
