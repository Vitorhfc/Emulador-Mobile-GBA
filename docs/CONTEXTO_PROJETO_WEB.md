# Contexto do Projeto: GBA Player

Documento para ser enviado à IA junto com o pedido de uma tarefa. Descreve o escopo, a estrutura e o papel de cada arquivo. Com ele, a IA deve saber **quais arquivos pedir** antes de editar.

## 1. Resumo

Emulador de Game Boy Advance no navegador. É uma interface (HTML/CSS/JS puro) sobre o **EmulatorJS** (núcleo **mGBA**), carregado por CDN. Não tem backend, build, bundler nem dependências instaláveis.

Funcionalidades: carregar ROM (`.gba`, `.zip`, `.7z`), aceleração configurável, remapeamento de teclas, pausar/reiniciar/estado, exportar/importar save, abrir ROM e importar/enviar saves de uma pasta do Google Drive, modo maximizado, layout responsivo.

## 2. Restrições técnicas

- Site 100% estático, servido por HTTP (precisa de servidor por causa do EmulatorJS e do Drive; `file://` não serve).
- **Scripts clássicos, sem ES modules.** Todos compartilham o escopo global (`const`/`let`/`function` de topo são visíveis entre arquivos).
- **A ordem dos `<script>` e `<link>` em `index.html` importa.** Um arquivo só pode usar o que foi declarado nos anteriores (ou dentro de funções chamadas depois do carregamento).
- Sem framework, sem TypeScript, sem npm.
- Textos da interface e comentários em **português do Brasil**.
- ROMs e saves nunca vão para o repositório (`_.gitignore`, que deve ser renomeado para `.gitignore`).
- Nunca colocar *client secret* nem token do Google no código. O Client ID OAuth e a chave de API não são segredos e ficam em `config.js` (restringidos ao domínio do site no Google Cloud).

## 3. Estrutura

```
.
├── index.html
├── _.gitignore
├── css/
│   ├── base.css
│   ├── components.css
│   ├── layout.css
│   ├── rom-picker.css
│   ├── console.css
│   ├── key-panel.css
│   ├── help.css
│   ├── drive-dialog.css
│   ├── immersive.css
│   └── responsive.css
├── docs/
│   └── README.md
└── js/
    ├── config.js
    ├── utils.js
    ├── keymap.js
    ├── state.js
    ├── rom-loader.js
    ├── speed.js
    ├── save.js
    ├── key-remap.js
    ├── keyboard-input.js
    ├── emu-controls.js
    ├── layout.js
    ├── drive-api.js
    ├── drive-ui.js
    └── main.js
```

## 4. Ordem de carga (não alterar sem necessidade)

**CSS** (cascata): `base` → `components` → `layout` → `rom-picker` → `console` → `key-panel` → `help` → `drive-dialog` → `immersive` → `responsive`.
`immersive.css` e `responsive.css` ficam por último de propósito: sobrescrevem regras anteriores.

**JS**: `config` → `utils` → `keymap` → `state` → `rom-loader` → `speed` → `save` → `key-remap` → `keyboard-input` → `emu-controls` → `layout` → `drive-api` → `drive-ui` → `main`.

Dependências que impõem essa ordem:
- `utils.js` usa `STORAGE` indiretamente via `keymap.js` (`loadKeys`) e precisa vir antes dele.
- `state.js` executa `loadKeys()` e consulta o DOM na carga, então depende de `config`, `utils` e `keymap`.
- `main.js` roda por último porque chama funções de vários módulos.

## 5. Arquivos: papel e conteúdo

### `index.html`
Estrutura completa da página. Contém:
- Sprite SVG com ícones (`<symbol id="i-...">`, usados via `<use href="#i-...">`).
- `header.topbar`: marca, chip de status (`#statusChip`, `#led`, `#statusText`) e botão de painéis (`#panelToggle`).
- `#dropzone`: tela de escolha da ROM (input `#romInput`, erro `#error`).
- `#stage`: tela de jogo, com `.console` (barra superior, `#game`, barra de status com botões), `.drawer` com `aside.side-left` (Velocidade e Save do jogo) e `aside.side-right` (Teclas), `#fsExit` e `.hud`.
- `details.help`: ajuda com controles padrão.
- `#driveOpen`: botão "Abrir do Google Drive" dentro do `#dropzone` (tela inicial).
- `dialog#driveDialog`: diálogo do Google Drive: conta (`#driveConnect` com o botão "Entrar com o Google" ou `#driveConnected` com e-mail e "Sair"), campo do link da pasta `#driveFolder` (sempre visível), `#driveInfo` e `#driveFiles` (listas `#driveRomList` e `#driveSaveList` e os botões de enviar/baixar o save do jogo atual).
- Os `<link>` e `<script>` na ordem de carga.

### JavaScript (`js/`)

**`config.js`**: constantes globais.
- `EJS_CDN`, `VALID_EXT`.
- `SPEED_MIN` (1.1), `SPEED_MAX` (20), `SPEED_DEFAULT` (2).
- `SAVE_MAX_BYTES` (131072), `SAVE_DEFAULT_MSG`, `KEY_HINT`.
- `STORAGE` (chaves do localStorage, ver seção 6).
- `GOOGLE_CLIENT_ID` (Client ID OAuth do site; habilita o login), `GOOGLE_API_KEY` (chave de API do site; lê pastas públicas sem login), `DRIVE_SCOPE` (`.../auth/drive`, necessário para ler arquivos que não foram criados pelo site), `DRIVE_FOLDER` (pasta usada com login quando não há link), `DRIVE_SAVE_EXT` (`sav`, `srm`), `DRIVE_FILES`.

**`utils.js`**: `$(id)` (getElementById), `getGM()` (`EJS_emulator.gameManager`), `storageGet/storageSet/storageRemove` (localStorage com try/catch).

**`keymap.js`**: definição das ações e teclas.
- `KEY_ACTIONS`: lista de `{ id, label, idx, def, pad, custom? }`. `idx` é o índice do botão no EmulatorJS, `def` a tecla padrão, `pad` o botão equivalente no gamepad. A ação `ff` (Acelerar) é `custom: true` (não é botão do GBA).
- `KEY_GROUPS`: agrupamento exibido no painel (Direcional, Botões, Sistema).
- `KEY_NAMES` (keyCode → nome), `KEYCODE_BY_NAME`, `KEY_PRETTY`, `KBD_TEXT`.
- `prettyKey`, `defaultKeys`, `loadKeys`.

**`state.js`**: referências a elementos do DOM e variáveis de estado compartilhadas (ver seção 7). Precisa existir antes de qualquer função que as use.

**`rom-loader.js`**: escolha da ROM e início do emulador.
- `startEmulator(file)`: valida extensão, troca `#dropzone` por `#stage`, define as globais `EJS_*` e injeta `loader.js` do EmulatorJS.
- `onGameStart()`: callback `EJS_onGameStart`; marca `emuReady`, instala hooks, habilita botões, aplica velocidade.
- `showError`, `setChip`.
- Listeners de clique, teclado e drag-and-drop no dropzone. `#changeRom` recarrega a página (`location.reload()`).

**`speed.js`**: aceleração.
- `clampSpeed`, `fmtSpeed`, `applySpeed` (desliga, ajusta a razão e religa o fast-forward no núcleo via `gm.toggleFastForward` e `gm.setFastForwardRatio`), `updateSpeedUI`, `setSpeed(v, persist)`, `restoreSpeed`.
- Listeners de `#speedToggle`, botões `.seg-btn` e `#speedCustom`.

**`save.js`**: save do jogo.
- `setSaveStatus`, `saveFileName`, `getSaveData` (lê via `gm.getSaveFile()`), `exportSave`, `importSave(source, label)` (aceita `File` ou `Uint8Array`; valida tamanho; grava com `gm.FS.writeFile`, `gm.loadSaveFiles()` e reinicia).
- Listeners de `#saveExport`, `#saveImport`, `#saveFile`.

**`key-remap.js`**: painel de teclas.
- `saveKeys`, `onKeysChanged` (recalcula `gameKeyCodes`), `buildDefaultControls(map)` (formato lido pelo EmulatorJS), `applyKeysLive`, `setKeyStatus`, `renderKeys`, `startListening`, `stopListening`.
- Captura `keydown`/`keyup` na fase de captura enquanto `listening` está ativo; teclas repetidas são trocadas entre as ações. Listener de `#keysReset`.

**`keyboard-input.js`**: indicador de teclado e repasse das teclas.
- `kbdState()` retorna `'active' | 'window' | 'field'`; `refreshKbd`, `trackKey`, `releaseHeldKeys`, `emuMenuIsOpen`, `forwardKey` (usa `gm.simulateInput(0, idx, 0|1)`).
- Listeners globais de `keydown`/`keyup` (captura) que repassam as teclas ao núcleo quando o foco não está na tela do jogo e tratam a tecla de aceleração.

**`emu-controls.js`**: botões do emulador e hooks no EmulatorJS.
- `syncPlayUI`, `syncEmuMenu`, `observeEmuMenu`, `barButton(name)`, `openEmuMenu(button)`, `installEmuHooks(emu)` (envolve `changeSettingOption` e `togglePlaying`).
- Listeners de `#playToggle`, `#restartBtn`, `#stateSave`, `#stateLoad`, `#gamepadBtn`, `#settingsBtn`. Estado e menus reaproveitam os botões da barra nativa do EmulatorJS (`emu.elements.bottomBar`).

**`layout.js`**: modo maximizado e gaveta.
- `nudgeResize`, `showExitBtn`, `setImmersive(on)`, `setDrawer(open)`. Listeners de `#fsToggle`, `#fsExit`, `#panelToggle`, `#drawerClose`, `#drawerBackdrop`, Esc e movimento do ponteiro.

**`drive-api.js`**: camada de rede do Google.
- `driveTokenValid`, `driveQuote`, `driveExt`, `parseDriveFolderLink(texto)` (link ou id → `{ id, resourceKey }` ou `null`), `driveFolderLink`, `driveLinkedFolder`, `loadGIS` (carrega `accounts.google.com/gsi/client` sob demanda), `requestDriveToken(hint)`, `tokenInfo`, `driveFetch` (usa o token se logado, senão `key=GOOGLE_API_KEY`; envia `X-Goog-Drive-Resource-Keys`), `driveApi`.
- Pastas e arquivos são objetos `{ id, resourceKey }`: `getDriveFolderName`, `findDriveFolder(nome)` (só com login), `ensureDriveFolder` (pasta do link ou a padrão, criada se faltar), `listDriveFolder`, `findDriveFile`, `downloadDriveFile(file)` (devolve `Uint8Array`), `uploadSaveToDrive` (PATCH se existir, multipart se novo).
- Não mexe na interface.

**`drive-ui.js`**: diálogo e ações do Drive.
- `setDriveMsg`, `fmtDriveDate`, `fmtDriveSize`, `showDriveAccount`, `syncDriveButtons`, `buildDriveItem`, `fillDriveList`, `renderDriveList`, `refreshDriveList` (pasta do link, com ou sem login; logado e sem link, a pasta padrão), `openDriveRom`, `importDriveSave`, `handleDriveError`, `openDriveDialog`, `driveErrorMessage`, `loginWithGoogle`, `ensureDrive(write)` (leitura de pasta do link dispensa login; gravar exige), `runDriveAction(btn, label, action, write)`.
- Listeners de login, formulário do link da pasta, enviar, baixar, sair, abrir/fechar o diálogo (pelo botão do painel de save ou por `#driveOpen`). Baixar e importar reaproveitam `importSave`.

**`main.js`**: inicialização (`restoreSpeed`, `onKeysChanged`, `renderKeys`, `refreshKbd`).

### CSS (`css/`)

| Arquivo | Conteúdo |
| --- | --- |
| `base.css` | Variáveis em `:root` (cores, fontes, raios), reset, `body`, `.sprite`, `.ico`, `.note` |
| `components.css` | `.readout`, `.led`, `.panel`, `.status`, `.field`, `.btn` (e variações `-wide`, `-ghost`, `-accent`, `-dark`, `-icon`, `-eject`), `.seg`/`.seg-btn` |
| `layout.css` | `.topbar`, `.bar`, `.brand`, grade do `#stage` (áreas left/center/right), `.drawer`, `.side` |
| `rom-picker.css` | `.dropzone`, `.slot`, `.cart`, `.formats`, `.error`, `.slot-drive`, `.specs` |
| `console.css` | `.console`, `.console-top`, `.ro`, `.kbd-ind`, `.screen-frame`, `.statusbar`, `.transport`, `.actions` |
| `key-panel.css` | `.key-grid`, `.key-group`, `.key-row`, `.key-btn`, `.key-btn.listening` |
| `help.css` | `.help`, `.help-body`, `.keys` |
| `drive-dialog.css` | `.dlg`, `.dlg-head`, `.dlg-body`, `.dlg-form`, `.hint`, `.or`, `.drive-info`, `.dlg-actions`, `.dlg-row`, `.drive-group`, `.drive-list`, `.drive-item`, `.drive-name`, `.drive-meta`, `.drive-empty` |
| `immersive.css` | `body.immersive`, `.fs-exit`, `.hud` |
| `responsive.css` | Media queries (ver abaixo) |

Breakpoints em `responsive.css`: `max-width: 1300px` (esconde `.lbl-optional`), `max-width: 1100px` (painéis viram gaveta lateral, aparece `#panelToggle`), `max-width: 760px` (layout de celular, botões só com ícone), `max-height: 560px` (barra compacta), `prefers-reduced-motion: reduce`.

### Outros
- `_.gitignore`: ignora `*.gba`, `*.zip`, `*.7z`, `*.sav`, `*.srm`, `*.state`, arquivos de sistema e editores. Renomear para `.gitignore`.
- `docs/README.md`: documentação do projeto (conteúdo equivalente ao README da raiz).

## 6. Configurações internas

**localStorage** (`STORAGE` em `config.js`):

| Chave | Conteúdo |
| --- | --- |
| `gba.speed` | Velocidade de aceleração (número) |
| `gba.keys` | JSON `{ idAcao: nomeDaTecla }` |
| `gba.drive.folderLink` | Link (ou id) da pasta do Drive colado pelo usuário |

O token do Drive **não** é gravado: fica só em memória (`driveToken`, `driveTokenExp`).

**Globais do EmulatorJS definidas em `startEmulator`**: `EJS_player` (`#game`), `EJS_core` (`gba`), `EJS_gameUrl`, `EJS_gameName`, `EJS_pathtodata`, `EJS_startOnLoaded`, `EJS_color` (`#c2371f`), `EJS_language` (`pt-BR`), `EJS_onGameStart`, `EJS_defaultControls`, `EJS_hideSettings` (`['ff-ratio']`, pois a velocidade é controlada pelo site).

**Objetos do EmulatorJS usados**: `window.EJS_emulator` (propriedades `paused`, `controls`, `menu`, `settingsMenu`, `controlMenu`, `elements.bottomBar`, métodos `togglePlaying`, `changeSettingOption`, `getSettingValue`) e `EJS_emulator.gameManager` (`toggleFastForward`, `setFastForwardRatio`, `getSaveFile`, `getSaveFilePath`, `loadSaveFiles`, `restart`, `simulateInput`, `FS`).

**Mapeamento padrão de teclas**: setas = direcional, `X` = A, `Z` = B, `A` = L, `S` = R, `Enter` = Start, `Shift` = Select, `Q` = acelerar.

## 7. Estado global (`state.js`)

| Variável | Uso |
| --- | --- |
| `emuReady` | Emulador iniciado e pronto para receber comandos |
| `speedActive`, `speedValue`, `ffTimer` | Estado da aceleração |
| `saveStatusTimer` | Timer da mensagem de status do save |
| `keyMap` | Mapa atual `id → nome da tecla` |
| `gameKeyCodes` | `Set` dos keyCodes que pertencem ao jogo |
| `listening` | `{ id, btn }` enquanto aguarda nova tecla; senão `null` |
| `heldKeys`, `busyTimer` | Teclas pressionadas e timer do indicador |
| `exitTimer` | Timer do botão de sair do modo maximizado |
| `driveToken`, `driveTokenExp`, `driveEmail`, `gisPromise` | Sessão do Google Drive |
| `driveFolderTitle` | Nome da pasta do Drive lida por último |

Também guarda referências a elementos: `game`, `dropzone`, `romInput`, `speedToggle`, `speedSegBtns`, `speedCustomWrap`, `speedCustom`, `speedStatus`, `saveImportBtn`, `saveExportBtn`, `saveFileInput`, `saveDriveBtn`, `saveStatus`, `keyGrid`, `keyStatus`, `playToggle`, `fsToggle`, `driveDialog`, `driveConnect`, `driveConnected`, `driveMsg`, `driveOpenBtn`, `driveFolderInput`, `driveFiles`, `driveRomList`, `driveSaveList`, `driveRomNote`, `driveSaveNote`.

## 8. Classes de estado no `body`

| Classe | Significado | Definida em |
| --- | --- | --- |
| `playing` | Jogo carregado (esconde a ajuda e ajusta a página) | `rom-loader.js` |
| `immersive` | Modo maximizado | `layout.js` |
| `show-exit` | Botão de sair do modo maximizado visível | `layout.js` |
| `drawer-open` | Gaveta de painéis aberta (telas ≤ 1100px) | `layout.js` |
| `kbd-off` | Teclado não está chegando ao jogo | `keyboard-input.js` |
| `emu-menu` | Menu nativo do EmulatorJS aberto | `emu-controls.js` |

## 9. Fluxos principais

1. **Iniciar jogo:** arquivo em `#romInput` ou drop → `startEmulator` → define `EJS_*` → injeta `loader.js` da CDN → o EmulatorJS chama `onGameStart` → `emuReady = true`, hooks instalados, botões habilitados.
2. **Teclas:** `keymap.js` define as ações → `buildDefaultControls` entrega ao EmulatorJS → `keyboard-input.js` repassa as teclas ao núcleo quando o foco não está na tela do jogo → `key-remap.js` permite trocar e aplica ao vivo (`applyKeysLive`).
3. **Aceleração:** botão ou tecla → `speedActive` → `applySpeed` desliga, ajusta a razão e religa o fast-forward → `updateSpeedUI`. Mudanças feitas no menu nativo voltam pelo hook `changeSettingOption`.
4. **Save:** exportar usa `getSaveData`; importar usa `importSave` (confirma, grava no FS do núcleo, reinicia e reaplica a velocidade).
5. **Drive:** `driveOpenBtn` (tela inicial) ou `saveDriveBtn` (jogo rodando) abre o diálogo → `refreshDriveList` lê a pasta do link colado (sem login usa a chave de API, só pasta pública) → "Entrar com o Google" (GIS, com o `GOOGLE_CLIENT_ID` do site) libera pastas privadas, a pasta padrão e o envio de saves. Sem jogo: "Jogar" baixa a ROM e chama `startEmulator`. Com jogo: "Importar" baixa o save e chama `importSave`; "Enviar save" usa `uploadSaveToDrive`; "Baixar do Drive" importa a cópia do jogo atual.
6. **Trocar ROM:** recarrega a página.

## 10. Convenções do código

- JavaScript puro, funções declaradas no escopo global, nomes em inglês (`camelCase`), textos de interface em português.
- Acesso ao DOM por `$('id')` ou pelas referências de `state.js`.
- Ícones via sprite SVG (`<use href="#i-...">`).
- Cores e fontes sempre pelas variáveis de `base.css` (`--accent`, `--ink`, `--bezel`, etc.).
- Interface alterada por classes e atributos (`aria-pressed`, `hidden`, `data-state`), não por estilos inline.
- Erros do emulador e do Drive vão para `console.warn` e uma mensagem amigável na tela.

## 11. Armadilhas conhecidas

- Declarar algo em um arquivo e usar em outro anterior na ordem de carga causa erro. Se precisar de novo arquivo, registrar o `<script>` na posição correta em `index.html`.
- Nomes globais colidem entre arquivos (não há módulos). Verificar se o nome já existe antes de criar.
- O núcleo só relê a razão do fast-forward com ele desligado, por isso `applySpeed` desliga, ajusta e religa com atraso de 30 ms.
- Após reiniciar o jogo (`gm.restart()`), a velocidade precisa ser reaplicada (`setTimeout(applySpeed, 500)`).
- O EmulatorJS só escuta o teclado quando o foco está na tela do jogo; por isso existe o repasse em `keyboard-input.js`.
- A barra nativa do EmulatorJS fica escondida; os botões do site clicam nos botões dela (`barButton`).
- Mudanças de tamanho da área do jogo exigem `nudgeResize()` para o emulador recalcular.
- Interface visual de um painel novo normalmente exige mexer em HTML, no CSS do componente e em `responsive.css`.

## 12. Qual arquivo pedir conforme a tarefa

| Tarefa | Arquivos necessários |
| --- | --- |
| Mudar velocidade, limites ou presets | `config.js`, `speed.js`, `index.html` (painel Velocidade) |
| Adicionar/alterar tecla ou ação | `keymap.js`, `key-remap.js`, `keyboard-input.js`, `index.html` |
| Corrigir teclado ou foco | `keyboard-input.js`, `state.js`, `emu-controls.js` |
| Mudar escolha de ROM ou formatos aceitos | `rom-loader.js`, `config.js`, `rom-picker.css`, `index.html` |
| Save (importar/exportar) | `save.js`, `config.js`, `index.html` |
| Google Drive | `drive-api.js`, `drive-ui.js`, `config.js`, `drive-dialog.css`, `index.html` |
| Botões da barra do emulador | `emu-controls.js`, `console.css`, `components.css`, `index.html` |
| Modo maximizado ou gaveta | `layout.js`, `immersive.css`, `responsive.css`, `layout.css` |
| Aparência geral, cores, fontes | `base.css`, `components.css` e o CSS da área afetada |
| Layout mobile | `responsive.css`, `layout.css`, `console.css` |
| Novo painel lateral | `index.html`, `layout.css`, `components.css`, `state.js`, novo JS e `main.js` |
| Novo recurso do emulador (cheat, shader, etc.) | `emu-controls.js`, `rom-loader.js`, `index.html` |

## 13. Como a IA deve trabalhar neste projeto

1. Ler este documento antes de qualquer alteração.
2. Identificar na seção 12 quais arquivos a tarefa envolve e **pedir o conteúdo atual deles** antes de editar. Nunca reescrever um arquivo de memória.
3. Se a tarefa depender de algo não descrito aqui (comportamento interno do EmulatorJS, detalhe de CSS, trecho específico), pedir o arquivo ou o trecho em vez de supor.
4. Manter as convenções da seção 10 e respeitar a ordem de carga da seção 4.
5. Ao criar arquivo novo, informar onde ele entra em `index.html` e atualizar este documento se a estrutura mudar.
6. Entregar apenas os arquivos alterados, com o código completo de cada um, sem comentários desnecessários.
