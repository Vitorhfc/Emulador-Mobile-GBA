import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'local_server.dart';
import 'player_page.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.dark,
    systemNavigationBarColor: Colors.transparent,
    systemNavigationBarIconBrightness: Brightness.dark,
  ));

  final server = LocalServer();
  await server.start();
  runApp(GbaApp(server: server));
}

class GbaApp extends StatelessWidget {
  const GbaApp({super.key, required this.server});

  final LocalServer server;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'GBA Player',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorSchemeSeed: const Color(0xFFC2371F),
      ),
      home: PlayerPage(server: server),
    );
  }
}
