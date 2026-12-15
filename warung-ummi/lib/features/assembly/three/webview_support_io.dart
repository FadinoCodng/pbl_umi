import 'dart:io';

/// True hanya pada perangkat Android/iOS sungguhan. Pada unit/widget test
/// (FLUTTER_TEST) dan desktop kita memakai panggung CustomPainter sebagai
/// fallback sehingga test tetap deterministik.
bool get threeJsWebViewSupported {
  if (Platform.environment.containsKey('FLUTTER_TEST')) return false;
  return Platform.isAndroid || Platform.isIOS;
}
