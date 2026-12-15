import 'package:flutter/widgets.dart';

import '../config/api_config.dart';

/// Pada web, gambar pilihan galeri tersedia sebagai blob/data URL dan bukti
/// bayar dari backend tersedia sebagai `/uploads/...`, sehingga keduanya
/// dimuat lewat `Image.network`.
Widget localImage(
  String path, {
  BoxFit fit = BoxFit.cover,
  double? width,
  double? height,
  AlignmentGeometry alignment = Alignment.center,
  ImageErrorWidgetBuilder? errorBuilder,
}) {
  return Image.network(
    ApiConfig.resolveUrl(path),
    fit: fit,
    width: width,
    height: height,
    alignment: alignment,
    errorBuilder: errorBuilder,
  );
}
