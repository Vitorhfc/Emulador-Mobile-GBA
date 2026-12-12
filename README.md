# GBA Player (mobile, Flutter)

App Android/iOS do GBA Player. O emulador é o **EmulatorJS (núcleo mGBA)**, que é WebAssembly e não existe em Dart:
o app Flutter hospeda a interface web de referência numa WebView e acrescenta o que o celular precisa
(seletor de arquivos, compartilhar save, login do Google, controles na tela).

```
┌──────────────────────── app Flutter ────────────────────────┐
│ lib/local_server.dart   servidor HTTP em 127.0.0.1:8723      │
│        │ serve assets/web/** e, sob token, a ROM escolhida   │
│        ▼                                                     │
│ lib/player_page.dart    InAppWebView ──► http://127.0.0.1:8723/index.html
│        ▲                                       │             │
│ lib/native_bridge.dart  ◄── callHandler ───────┘             │
│   pickRom · pickSave · shareSave · googleSignIn/Out ·        │
│   haptic · setImmersive · setPlaying                         │
└──────────────────────────────────────────────────────────────┘
```

## Como gerar o projeto

Requer Flutter ≥ 3.22 no PATH.

```bash
bash setup.sh      # cria android/ e ios/, aplica manifest e rede, roda pub get
flutter run
flutter build apk --release
```

iOS: veja `platform/ios/README_IOS.md` (o `setup.sh` só aplica o ajuste de rede, e só no macOS).

## O que mudou em relação à referência web

A interface é a mesma (`assets/web/`). Alterações nos arquivos da referência:

| Arquivo | Mudança |
| --- | --- |
| `index.html` | viewport sem zoom; `<link>` de `css/mobile.css`; `<script>` de `mobile-bridge.js` e `touch-controls.js` antes de `main.js` |
| `js/save.js` | a parte que baixava o arquivo virou `downloadSave(data)`, para o app trocá-la pelo compartilhamento nativo. `exportSave` continua igual para o navegador |

Arquivos novos:

| Arquivo | Papel |
| --- | --- |
| `js/mobile-bridge.js` | liga o site ao app. Troca por nome `startEmulator`, `downloadSave`, `requestDriveToken`, `loadGIS`, `setImmersive`, `driveErrorMessage`; substitui `romInput.click` e `saveFileInput.click` pelos seletores nativos; define `__appBack`, `__appPause`, `__appResume`. Sem `window.__GBA_APP__` não faz nada |
| `js/touch-controls.js` | direcional, A/B, L/R, Start/Select, acelerar e menu, com multitoque (diagonal, arrastar entre botões) e vibração |
| `css/mobile.css` | layout dos controles (retrato: tela em cima e controles embaixo; paisagem: botões flutuando nas laterais) |

Ordem de carga: `mobile-bridge.js` e `touch-controls.js` entram **depois** de `drive-ui.js` e **antes** de `main.js`.

## Configuração do Google Drive (login nativo)

O Google bloqueia OAuth dentro de WebView, então o login usa o SDK nativo (`google_sign_in`).
No Google Cloud, no mesmo projeto do site:

1. Crie um Client ID OAuth do tipo **Android** com o pacote `br.com.gbaplayer.gba_player` e o SHA-1 da sua chave
   (debug: `cd android && ./gradlew signingReport`). O código não precisa de ID: o Android resolve por pacote + SHA-1.
2. Na **chave de API** do site, inclua `http://127.0.0.1:8723/*` nas restrições de referenciador. O app abre o site
   a partir dessa origem; sem isso a leitura de pasta pública sem login retorna 403.
3. O escopo `drive` é restrito: com a tela de consentimento em "Teste", adicione as contas de teste.

Sem esses passos o app funciona normalmente, menos o Drive.

## Limitações conhecidas

- **Precisa de internet para abrir o emulador**: o núcleo mGBA e o `loader.js` vêm do CDN do EmulatorJS
  (`EJS_CDN` em `config.js`), como na referência. Para funcionar offline seria preciso empacotar `data/` do EmulatorJS
  nos assets e apontar `EJS_CDN` para `/emulatorjs/`.
- A porta 8723 é fixa porque `localStorage` e IndexedDB (teclas, velocidade, estados salvos) são por origem.
  Se a porta estiver ocupada, o app usa outra e essas configurações não são reaproveitadas.
- Estados salvos (`stateSave`/`stateLoad`) ficam no IndexedDB da WebView; limpar os dados do app apaga.
- Se o gamepad virtual do EmulatorJS aparecer duplicado, ajuste o seletor `[class*="ejs_virtualGamepad"]` em `css/mobile.css`.

## Estrutura

```
lib/            main.dart · player_page.dart · native_bridge.dart · local_server.dart
assets/web/     interface web (referência + arquivos novos acima)
platform/       AndroidManifest.xml, network_security_config.xml, notas de iOS
docs/           CONTEXTO_PROJETO_WEB.md (original) · CONTEXTO_MOBILE.md
setup.sh        gera android/ e ios/ e aplica os ajustes
```
"# Emulador-Mobile-GBA" 
