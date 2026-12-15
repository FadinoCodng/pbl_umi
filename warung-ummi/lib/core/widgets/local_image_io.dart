import 'dart:io';

import 'package:flutter/widgets.dart';

import '../config/api_config.dart';

Widget localImage(
  String path, {
  BoxFit fit = BoxFit.cover,
  double? width,
  double? height,
  AlignmentGeometry alignment = Alignment.center,
  ImageErrorWidgetBuilder? errorBuilder,
}) {
  if (ApiConfig.isNetworkPath(path)) {
    return Image.network(
      ApiConfig.resolveUrl(path),
      fit: fit,
      width: width,
      height: height,
      alignment: alignment,
      errorBuilder: errorBuilder,
    );
  }
  return Image.file(
    File(path),
    fit: fit,
    width: width,
    height: height,
    alignment: alignment,
    errorBuilder: errorBuilder,
  );
}
