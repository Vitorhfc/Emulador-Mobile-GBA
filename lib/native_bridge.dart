import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import 'local_server.dart';

/// Funções nativas expostas ao JavaScript (assets/web/js/mobile-bridge.js),
/// chamadas lá com `flutter_inappwebview.callHandler(nome, ...args)`.
class NativeBridge {
  NativeBridge({
    required this.server,
    required this.onImmersive,
    required this.onPlaying,
  });

  final LocalServer server;
  final ValueChanged<bool> onImmersive;
  final ValueChanged<bool> onPlaying;

  /// Mesmo escopo de config.js (DRIVE_SCOPE).
  static const _driveScope = 'https://www.googleapis.com/auth/drive';
  static const _saveMaxPickBytes = 1 << 20; // o save real tem no máx. 128 KB

  final GoogleSignIn _google = GoogleSignIn(scopes: const [_driveScope]);

  void register(InAppWebViewController c) {
    c.addJavaScriptHandler(handlerName: 'pickRom', callback: (_) => _pickRom());
    c.addJavaScriptHandler(
        handlerName: 'pickSave', callback: (_) => _pickSave());
    c.addJavaScriptHandler(
        handlerName: 'shareSave', callback: (a) => _shareSave(a));
    c.addJavaScriptHandler(
        handlerName: 'googleSignIn', callback: (_) => _googleSignIn());
    c.addJavaScriptHandler(
        handlerName: 'googleSignOut', callback: (_) => _googleSignOut());
    c.addJavaScriptHandler(handlerName: 'haptic', callback: (_) {
      HapticFeedback.lightImpact();
      return null;
    });
    c.addJavaScriptHandler(handlerName: 'setImmersive', callback: (a) {
      onImmersive(a.isNotEmpty && a.first == true);
      return null;
    });
    c.addJavaScriptHandler(handlerName: 'setPlaying', callback: (a) {
      onPlaying(a.isNotEmpty && a.first == true);
      return null;
    });
  }

  /// Escolhe a ROM com o seletor nativo e a publica no servidor local.
  /// Devolve { name, url } ou null se o usuário cancelou.
  Future<Map<String, dynamic>?> _pickRom() async {
    try {
      // FileType.any: o Android não conhece o tipo MIME de .gba e escondia o arquivo.
      final r = await FilePicker
          .pickFiles(type: FileType.any, allowMultiple: false, withData: false);
      if (r == null || r.files.isEmpty || r.files.first.path == null) {
        return null;
      }
      final f = r.files.first;
      return {'name': f.name, 'url': server.shareFile(File(f.path!))};
    } catch (e) {
      debugPrint('pickRom: $e');
      return {'error': 'Não consegui abrir o seletor de arquivos.'};
    }
  }

  /// Escolhe um .sav/.srm. Devolve { name, data (base64) } ou null.
  Future<Map<String, dynamic>?> _pickSave() async {
    try {
      final r = await FilePicker
          .pickFiles(type: FileType.any, allowMultiple: false, withData: false);
      if (r == null || r.files.isEmpty || r.files.first.path == null) {
        return null;
      }
      final f = r.files.first;
      final file = File(f.path!);
      if (await file.length() > _saveMaxPickBytes) {
        return {'error': 'Arquivo de save inválido (tamanho fora do esperado).'};
      }
      return {'name': f.name, 'data': base64Encode(await file.readAsBytes())};
    } catch (e) {
      debugPrint('pickSave: $e');
      return {'error': 'Não consegui ler o arquivo de save.'};
    }
  }

  /// Exporta o save pela folha de compartilhamento do sistema
  /// (Salvar em Arquivos, Drive, WhatsApp, etc.).
  Future<bool> _shareSave(List<dynamic> args) async {
    try {
      final name = args[0] as String;
      final bytes = base64Decode(args[1] as String);
      final dir = await getTemporaryDirectory();
      final file = File('${dir.path}/$name');
      await file.writeAsBytes(bytes, flush: true);
      await Share.shareXFiles(
        [XFile(file.path, mimeType: 'application/octet-stream')],
        subject: name,
      );
      return true;
    } catch (e) {
      debugPrint('shareSave: $e');
      return false;
    }
  }

  /// Login nativo: o Google bloqueia OAuth dentro de WebView (disallowed_useragent),
  /// então o token vem do SDK nativo e o JS só o usa nas chamadas à API do Drive.
  /// Em caso de falha devolve { error: 'native-<código>', detail: <mensagem do SDK> },
  /// para o JS poder mostrar a causa real (SHA-1, conta de teste, rede...).
  Future<Map<String, dynamic>> _googleSignIn() async {
    try {
      var account = _google.currentUser;
      if (account == null) {
        try {
          account = await _google.signInSilently();
        } catch (_) {
          account = null; // sem sessão anterior: segue para o login normal
        }
      }
      account ??= await _google.signIn();
      if (account == null) return {'error': 'popup_closed'};

      // Uma conta recuperada em silêncio pode não ter concedido o escopo do Drive.
      // No Android, requestScopes devolve true na hora se já estiver concedido.
      final granted = await _google.requestScopes(const [_driveScope]);
      if (!granted) return {'error': 'access_denied'};

      // Descarta o token em cache do Play Services para não receber um quase vencido.
      // Falhar aqui não impede o login.
      try {
        await account.clearAuthCache();
      } catch (e) {
        debugPrint('googleSignIn clearAuthCache: $e');
      }
      final auth = await account.authentication;
      final token = auth.accessToken;
      if (token == null) return {'error': 'access_denied'};
      // expiresIn = 0: o JS consulta o tokeninfo para saber a validade real.
      return {'token': token, 'email': account.email, 'expiresIn': 0};
    } on PlatformException catch (e) {
      debugPrint('googleSignIn: ${e.code} ${e.message}');
      if (e.code == GoogleSignIn.kSignInCanceledError) {
        return {'error': 'popup_closed'};
      }
      return {'error': 'native-${e.code}', 'detail': e.message ?? ''};
    } catch (e) {
      debugPrint('googleSignIn: $e');
      return {'error': 'native-unknown', 'detail': '$e'};
    }
  }

  Future<void> _googleSignOut() async {
    try {
      await _google.signOut();
    } catch (_) {}
  }
}
