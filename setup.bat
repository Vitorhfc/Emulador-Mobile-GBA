@echo off
rem Equivalente do setup.sh para Windows. Rode na raiz do projeto:  setup.bat
setlocal

where flutter >nul 2>nul
if errorlevel 1 (
  echo Flutter nao encontrado no PATH.
  exit /b 1
)

rem flutter create pode mexer em pubspec/lib: guarda os nossos e restaura depois.
set "TMPD=%TEMP%\gba_setup_%RANDOM%"
mkdir "%TMPD%"
copy /y pubspec.yaml "%TMPD%\pubspec.yaml" >nul
xcopy /e /i /y /q lib "%TMPD%\lib" >nul

call flutter create --project-name gba_player --org br.com.gbaplayer --platforms android,ios .
if errorlevel 1 (
  echo Falha no flutter create.
  exit /b 1
)

copy /y "%TMPD%\pubspec.yaml" pubspec.yaml >nul
rmdir /s /q lib
xcopy /e /i /y /q "%TMPD%\lib" lib >nul
rmdir /s /q "%TMPD%"
if exist test\widget_test.dart del /q test\widget_test.dart

rem Android
if not exist android\app\src\main\res\xml mkdir android\app\src\main\res\xml
copy /y platform\android\AndroidManifest.xml android\app\src\main\AndroidManifest.xml >nul
copy /y platform\android\network_security_config.xml android\app\src\main\res\xml\network_security_config.xml >nul

echo iOS: aplique o ajuste de platform\ios\README_IOS.md manualmente (precisa de macOS).

call flutter pub get
echo.
echo Pronto. Rode:  flutter run     (ou: flutter build apk --release)
endlocal
