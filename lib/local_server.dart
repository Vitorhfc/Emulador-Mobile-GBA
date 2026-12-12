import 'dart:io';
import 'dart:math';
import 'dart:typed_data';

import 'package:flutter/services.dart' show rootBundle;

/// Servidor HTTP só de loopback que serve a interface web (assets/web) e,
/// sob demanda, a ROM escolhida pelo usuário.
///
/// Por que existe: o EmulatorJS precisa de HTTP (fetch, workers, IndexedDB) e
/// não funciona em file://. A porta é fixa de propósito: o localStorage e o
/// IndexedDB da WebView são por origem, então mudar a porta apagaria as
/// configurações (teclas, velocidade, link do Drive) e os estados salvos.
class LocalServer {
  static const int preferredPort = 8723;
  static const String _assetRoot = 'assets/web';

  HttpServer? _server;
  final Map<String, File> _shared = {};
  final Random _rng = Random.secure();

  String get origin => 'http://127.0.0.1:${_server!.port}';

  Future<void> start() async {
    try {
      _server =
          await HttpServer.bind(InternetAddress.loopbackIPv4, preferredPort);
    } on SocketException {
      // Porta ocupada: usa outra (as configurações da WebView não serão reaproveitadas).
      _server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    }
    _server!.listen(_handle, onError: (_) {});
  }

  Future<void> stop() async => _server?.close(force: true);

  /// Publica um arquivo local e devolve o caminho (relativo à origem) para
  /// o JavaScript buscar. O token aleatório impede que outro app do aparelho
  /// adivinhe a URL. Só um arquivo fica publicado por vez.
  String shareFile(File file) {
    _shared.clear();
    final token = List.generate(16, (_) => _rng.nextInt(256))
        .map((b) => b.toRadixString(16).padLeft(2, '0'))
        .join();
    _shared[token] = file;
    return '/__file/$token';
  }

  Future<void> _handle(HttpRequest req) async {
    final res = req.response;
    try {
      if (req.method != 'GET' && req.method != 'HEAD') {
        res.statusCode = HttpStatus.methodNotAllowed;
        await res.close();
        return;
      }
      final path = Uri.decodeComponent(req.uri.path);
      if (path.startsWith('/__file/')) {
        await _serveShared(req, path.substring('/__file/'.length));
      } else {
        await _serveAsset(req, path);
      }
    } catch (_) {
      try {
        res.statusCode = HttpStatus.internalServerError;
        await res.close();
      } catch (_) {}
    }
  }

  Future<void> _serveShared(HttpRequest req, String token) async {
    final res = req.response;
    final file = _shared[token];
    if (file == null || !await file.exists()) {
      res.statusCode = HttpStatus.notFound;
      await res.close();
      return;
    }
    res.headers.contentType = ContentType.binary;
    res.headers.set('Cache-Control', 'no-store');
    res.contentLength = await file.length();
    if (req.method == 'HEAD') {
      await res.close();
      return;
    }
    await res.addStream(file.openRead());
    await res.close();
  }

  Future<void> _serveAsset(HttpRequest req, String path) async {
    final res = req.response;
    final rel = path == '/' ? '/index.html' : path;
    if (rel.contains('..')) {
      res.statusCode = HttpStatus.forbidden;
      await res.close();
      return;
    }
    final ByteData data;
    try {
      data = await rootBundle.load('$_assetRoot$rel');
    } catch (_) {
      res.statusCode = HttpStatus.notFound;
      await res.close();
      return;
    }
    res.headers.contentType = _contentType(rel);
    res.headers.set('Cache-Control', 'no-cache');
    res.contentLength = data.lengthInBytes;
    if (req.method != 'HEAD') {
      res.add(data.buffer.asUint8List(data.offsetInBytes, data.lengthInBytes));
    }
    await res.close();
  }

  ContentType _contentType(String path) {
    final ext = path.contains('.') ? path.split('.').last.toLowerCase() : '';
    switch (ext) {
      case 'html':
        return ContentType('text', 'html', charset: 'utf-8');
      case 'css':
        return ContentType('text', 'css', charset: 'utf-8');
      case 'js':
        return ContentType('application', 'javascript', charset: 'utf-8');
      case 'json':
        return ContentType('application', 'json', charset: 'utf-8');
      case 'svg':
        return ContentType('image', 'svg+xml');
      case 'png':
        return ContentType('image', 'png');
      case 'woff2':
        return ContentType('font', 'woff2');
      default:
        return ContentType.binary;
    }
  }
}
