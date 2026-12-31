; فروش‌یار — نصب‌کننده ویندوز (NSIS)
; نصب در سطح کاربر (بدون نیاز به دسترسی مدیر)، شورت‌کات دسکتاپ و منوی استارت
; داده‌های کاربر (localStorage داخل %APPDATA%\ForoshYar) هنگام حذف حفظ می‌شود
; متن‌ها همه با ترتیب منطقی فارسی (هرگز معکوس ننوشته نمی‌شوند) — ویندوز خودش راست‌چین رندر می‌کند

Unicode true
!include "MUI2.nsh"

!define APP_NAME "فروش‌یار"
!define APP_ID "ir.foroshyar.desktop"
!define APP_VERSION "1.3.0"
!define APP_BUILD_VERSION "1.3.0.10300"
!define APP_PUBLISHER "Mohammadamin Mohabbati"
!define APP_SITE "mailto:mohammadaminmohabbatii@gmail.com"
!define SRC_DIR "/home/z/my-project/dist-desktop/staging/app"
!define ICO_FILE "/home/z/my-project/dist-desktop/staging/icon.ico"

Name "${APP_NAME}"
OutFile "/home/z/my-project/dist-desktop/staging/ForoshYar-Setup-1.3.0.exe"
InstallDir "$LOCALAPPDATA\ForoshYar"
InstallDirRegKey HKCU "Software\${APP_ID}" "InstallDir"
RequestExecutionLevel user
SetCompressor /SOLID lzma

; اطلاعات نسخه نصب‌کننده — آیکون و مشخصات در Explorer ویندوز
VIProductVersion "${APP_BUILD_VERSION}"
VIAddVersionKey "ProductName" "${APP_NAME}"
VIAddVersionKey "FileDescription" "نصب‌کننده ${APP_NAME} ${APP_VERSION}"
VIAddVersionKey "FileVersion" "${APP_BUILD_VERSION}"
VIAddVersionKey "ProductVersion" "${APP_VERSION}"
VIAddVersionKey "CompanyName" "${APP_PUBLISHER}"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 ${APP_PUBLISHER}"

!define MUI_ABORTWARNING
!define MUI_ICON "${ICO_FILE}"
!define MUI_UNICON "${ICO_FILE}"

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
  DetailPrint "بستن نسخه در حال اجرا (در صورت وجود)"
  nsExec::Exec 'taskkill /IM ForoshYar.exe /F /T'
  Sleep 400

  ; فایل‌های برنامه
  File /r "${SRC_DIR}\*.*"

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
