import 'package:flutter/foundation.dart';

/// Konfigurasi endpoint API Gateway Kedai Ummi.
///
/// Bisa di-override saat build/run:
/// `flutter run --dart-define=API_BASE_URL=http://192.168.1.10:8080`
class ApiConfig {
  static const String _envBaseUrl = String.fromEnvironment('API_BASE_URL');

  static String get baseUrl {
    if (_envBaseUrl.isNotEmpty) {
      return _envBaseUrl.endsWith('/')
          ? _envBaseUrl.substring(0, _envBaseUrl.length - 1)
          : _envBaseUrl;
    }
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      return 'http://10.0.2.2:8080';
    }
    return 'http://localhost:8080';
  }

  /// Mengubah path relatif server (seperti `/uploads/...`) menjadi URL penuh.
  static String resolveUrl(String path) {
    if (path.startsWith('http://') ||
        path.startsWith('https://') ||
        path.startsWith('blob:') ||
        path.startsWith('data:')) {
      return path;
    }
    if (path.startsWith('/')) {
      return '$baseUrl$path';
    }
    return path;
  }

  static bool isNetworkPath(String path) =>
      path.startsWith('http://') ||
      path.startsWith('https://') ||
      path.startsWith('/uploads/');
}
