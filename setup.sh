#!/usr/bin/env bash
# Gera as pastas android/ e ios/ com o Flutter e aplica os ajustes de plataforma deste projeto.
# Rode uma vez, na raiz do projeto:  bash setup.sh
set -euo pipefail

command -v flutter >/dev/null || { echo "Flutter não encontrado no PATH."; exit 1; }

# `flutter create .` pode mexer em pubspec/lib: guarda os nossos e restaura depois.
tmp="$(mktemp -d)"
cp pubspec.yaml "$tmp/pubspec.yaml"
cp -r lib "$tmp/lib"

flutter create --project-name gba_player --org br.com.gbaplayer --platforms android,ios .

cp "$tmp/pubspec.yaml" pubspec.yaml
rm -rf lib && cp -r "$tmp/lib" lib
rm -rf "$tmp" test/widget_test.dart

# Android
mkdir -p android/app/src/main/res/xml
cp platform/android/AndroidManifest.xml android/app/src/main/AndroidManifest.xml
cp platform/android/network_security_config.xml android/app/src/main/res/xml/network_security_config.xml

# iOS (só no macOS): libera HTTP para o servidor local
plist="ios/Runner/Info.plist"
if [ -f "$plist" ] && [ -x /usr/libexec/PlistBuddy ]; then
  /usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity dict" "$plist" 2>/dev/null || true
  /usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity:NSAllowsLocalNetworking bool true" "$plist" 2>/dev/null || true
else
  echo "iOS: aplique o ajuste de platform/ios/README_IOS.md manualmente."
fi

flutter pub get
echo
echo "Pronto. Rode:  flutter run     (ou: flutter build apk --release)"
