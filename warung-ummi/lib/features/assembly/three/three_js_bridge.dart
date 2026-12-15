import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

typedef ThreeSceneEventHandler = void Function(Map<String, dynamic> event);

/// Jembatan komunikasi Flutter <-> Three.js.
///
/// Perintah dikirim sebagai JSON ke `window.AssemblyScene.handle(...)` dan event
/// dari scene diterima lewat channel `AssemblyBridge`. Perintah yang dikirim
/// sebelum scene siap akan diantrekan lalu dijalankan saat event `ready`.
class ThreeJsBridge {
  ThreeJsBridge({required this.onEvent});

  final ThreeSceneEventHandler onEvent;

  /// Bernilai true setelah scene mengirim event `ready`.
  final ValueNotifier<bool> ready = ValueNotifier<bool>(false);

  WebViewController? _controller;
  final List<String> _queue = <String>[];
  bool _disposed = false;

  WebViewController createController() {
    final controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFFF2F0E6))
      ..addJavaScriptChannel(
        'AssemblyBridge',
        onMessageReceived: _handleMessage,
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onWebResourceError: (error) {
            if (error.isForMainFrame ?? true) {
              _reportError(error.description);
            }
          },
        ),
      )
      ..loadFlutterAsset('assets/web/assembly/index.html');
    _controller = controller;
    return controller;
  }

  void _handleMessage(JavaScriptMessage message) {
    if (_disposed) return;
    dynamic decoded;
    try {
      decoded = jsonDecode(message.message);
    } catch (_) {
      return;
    }
    if (decoded is! Map) return;

    final event = <String, dynamic>{
      for (final entry in decoded.entries) entry.key.toString(): entry.value,
    };

    if (event['type'] == 'ready') {
      ready.value = true;
      _flush();
    } else if (event['type'] == 'error') {
      _reportError(event['message']?.toString() ?? 'Scene error');
    }

    onEvent(event);
  }

  void send(Map<String, dynamic> command) {
    if (_disposed) return;
    final payload = jsonEncode(command);
    if (!ready.value || _controller == null) {
      _queue.add(payload);
      return;
    }
    _run(payload);
  }

  void _run(String payload) {
    _controller?.runJavaScript(
      'window.AssemblyScene && window.AssemblyScene.handle($payload);',
    );
  }

  void _flush() {
    if (_queue.isEmpty) return;
    final pending = List<String>.of(_queue);
    _queue.clear();
    for (final payload in pending) {
      _run(payload);
    }
  }

  void _reportError(String message) {
    onEvent(<String, dynamic>{'type': 'error', 'message': message});
  }

  void dispose() {
    _disposed = true;
    _queue.clear();
    _controller = null;
    ready.dispose();
  }
}
