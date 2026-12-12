# Contexto do projeto: GBA Player mobile (Flutter)

Complemento de `CONTEXTO_PROJETO_WEB.md`. Tudo que está lá sobre `assets/web/` continua valendo
(scripts clássicos, ordem de carga, português do Brasil, sem módulos).

## Camadas

- **Web (`assets/web/`)**: interface e lógica do emulador. Roda igual no navegador e no app.
- **Ponte (`js/mobile-bridge.js`)**: só ativa com `window.__GBA_APP__` (injetado pelo Flutter no início do documento).
  Chama o app com `native(nome, ...args)` (wrapper de `flutter_inappwebview.callHandler`; sem app, resolve `null`).
- **Flutter (`lib/`)**: servidor local, WebView e handlers nativos. Não conhece o emulador.

## Handlers nativos (`lib/native_bridge.dart`)

| Handler | Entrada | Saída |
| --- | --- | --- |
| `pickRom` | – | `{ name, url }` (url relativa `/__file/<token>`), `{ error }` ou `null` se cancelou |
| `pickSave` | – | `{ name, data(base64) }`, `{ error }` ou `null` |
| `shareSave` | `nome`, `base64` | `true`/`false` |
| `googleSignIn` | – | `{ token, email, expiresIn }` ou `{ error }` (`popup_closed`, `access_denied`, `native-<código>`) |
| `googleSignOut` | – | – |
| `haptic` | – | – |
| `setImmersive` | `bool` | – (esconde barras do sistema) |
| `setPlaying` | `bool` | – (mantém a tela acesa) |

## Ganchos JS chamados pelo Flutter

`window.__appBack()` (botão voltar; `true` se fechou algo), `window.__appPause()` e `window.__appResume()` (ciclo de vida do app).

## Convenção de substituição

Como não há módulos, a ponte troca funções globais por nome (`window.startEmulator = ...`). Isso só funciona para
funções chamadas **pelo nome** em outros arquivos. Funções registradas direto como listener
(`addEventListener('click', exportSave)`) não podem ser trocadas: por isso `save.js` expõe `downloadSave`.
Ao criar novos pontos de extensão, siga o mesmo padrão.

## Classes no `body`

`app` (rodando no app Flutter) e `touch` (dispositivo de toque: mostra os controles na tela), além das listadas na seção 8 do documento web.
