import 'dart:collection';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import 'local_server.dart';
import 'native_bridge.dart';

/// Tela única do app: a interface web do GBA Player dentro de uma WebView.
class PlayerPage extends StatefulWidget {
  const PlayerPage({super.key, required this.server});

  final LocalServer server;

  @override
  State<PlayerPage> createState() => _PlayerPageState();
}

class _PlayerPageState extends State<PlayerPage> with WidgetsBindingObserver {
  InAppWebViewController? _web;
  late final NativeBridge _bridge;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _bridge = NativeBridge(
      server: widget.server,
      onImmersive: _setImmersive,
      onPlaying: _setPlaying,
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    WakelockPlus.disable();
    super.dispose();
  }

  // Pausa o jogo ao sair do app e retoma ao voltar (só se foi o app que pausou).
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) {
      _web?.evaluateJavascript(source: 'window.__appPause && window.__appPause();');
    } else if (state == AppLifecycleState.resumed) {
      _web?.evaluateJavascript(source: 'window.__appResume && window.__appResume();');
    }
  }

  void _setImmersive(bool on) {
    SystemChrome.setEnabledSystemUIMode(
      on ? SystemUiMode.immersiveSticky : SystemUiMode.edgeToEdge,
    );
  }

  // Mantém a tela acesa enquanto há um jogo aberto.
  void _setPlaying(bool on) {
    on ? WakelockPlus.enable() : WakelockPlus.disable();
  }

  // Botão voltar: fecha diálogo/gaveta/modo maximizado; senão confirma a saída.
  Future<void> _onBack() async {
    final handled = await _web?.evaluateJavascript(
      source: 'window.__appBack ? window.__appBack() : false',
    );
    if (handled == true || handled == 'true') return;
    if (!mounted) return;
    final leave = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Sair do GBA Player?'),
        content: const Text(
            'Salve dentro do jogo antes de sair. Saves em andamento podem se perder.'),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Ficar')),
          FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Sair')),
        ],
      ),
    );
    if (leave == true) SystemNavigator.pop();
  }

  @override
  Widget build(BuildContext context) {
    final origin = widget.server.origin;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _onBack();
      },
      child: Scaffold(
        backgroundColor: const Color(0xFFD6D2C6),
        body: SafeArea(
          child: InAppWebView(
            initialUrlRequest: URLRequest(url: WebUri('$origin/index.html')),
            // Marca o ambiente antes de qualquer script da página rodar.
            initialUserScripts: UnmodifiableListView<UserScript>([
              UserScript(
                source: 'window.__GBA_APP__ = true;',
                injectionTime: UserScriptInjectionTime.AT_DOCUMENT_START,
              ),
            ]),
            initialSettings: InAppWebViewSettings(
              javaScriptEnabled: true,
              domStorageEnabled: true,
              databaseEnabled: true,
              mediaPlaybackRequiresUserGesture: false, // som do jogo
              allowsInlineMediaPlayback: true,
              supportZoom: false,
              disableContextMenu: true,
              overScrollMode: OverScrollMode.NEVER,
              useHybridComposition: true,
              useShouldOverrideUrlLoading: true,
              mixedContentMode:
                  MixedContentMode.MIXED_CONTENT_COMPATIBILITY_MODE,
              transparentBackground: false,
              isInspectable: kDebugMode,
            ),
            onWebViewCreated: (controller) {
              _web = controller;
              _bridge.register(controller);
            },
            // Impede a WebView de navegar para fora do app.
            shouldOverrideUrlLoading: (controller, action) async {
              final url = action.request.url;
              if (url != null && url.toString().startsWith(origin)) {
                return NavigationActionPolicy.ALLOW;
              }
              return NavigationActionPolicy.CANCEL;
            },
            // A página recarrega ao trocar de ROM: volta ao estado "sem jogo".
            onLoadStop: (controller, url) {
              _setPlaying(false);
              _setImmersive(false);
            },
            // confirm()/alert() do site (ex.: confirmar a importação de um save).
            onJsConfirm: (controller, req) async {
              final ok = await _ask(req.message ?? '', cancelable: true);
              return JsConfirmResponse(
                handledByClient: true,
                action: ok
                    ? JsConfirmResponseAction.CONFIRM
                    : JsConfirmResponseAction.CANCEL,
              );
            },
            onJsAlert: (controller, req) async {
              await _ask(req.message ?? '', cancelable: false);
              return JsAlertResponse(
                handledByClient: true,
                action: JsAlertResponseAction.CONFIRM,
              );
            },
            onConsoleMessage: (controller, msg) {
              if (kDebugMode) debugPrint('[web] ${msg.message}');
            },
          ),
        ),
      ),
    );
  }

  Future<bool> _ask(String message, {required bool cancelable}) async {
    if (!mounted) return false;
    final r = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => AlertDialog(
        content: Text(message),
        actions: [
          if (cancelable)
            TextButton(
                onPressed: () => Navigator.pop(ctx, false),
                child: const Text('Cancelar')),
          FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('OK')),
        ],
      ),
    );
    return r == true;
  }
}
