import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';
import '../domain/assembly_models.dart';

/// Geometri wadah dipakai bersama oleh vessel, cairan, dan kemasan.
class VesselGeometry {
  const VesselGeometry._();

  static Rect cupRect(Size size) {
    final left = size.width * 0.34;
    final right = size.width * 0.66;
    final top = size.height * 0.22;
    final bottom = size.height * 0.82;
    return Rect.fromLTRB(left, top, right, bottom);
  }

  static Path cupPath(Size size) {
    final rect = cupRect(size);
    final inset = rect.width * 0.075;
    return Path()
      ..moveTo(rect.left, rect.top)
      ..lineTo(rect.right, rect.top)
      ..lineTo(rect.right - inset, rect.bottom - rect.height * 0.03)
      ..quadraticBezierTo(
        rect.center.dx,
        rect.bottom,
        rect.left + inset,
        rect.bottom - rect.height * 0.03,
      )
      ..close();
  }

  static Rect plateRect(Size size) => Rect.fromCenter(
    center: Offset(size.width * 0.5, size.height * 0.7),
    width: size.width * 0.82,
    height: size.height * 0.31,
  );

  static Rect bowlRect(Size size) => Rect.fromCenter(
    center: Offset(size.width * 0.5, size.height * 0.66),
    width: size.width * 0.58,
    height: size.height * 0.33,
  );

  static Rect boxOpening(Size size) => Rect.fromCenter(
    center: Offset(size.width * 0.5, size.height * 0.55),
    width: size.width * 0.54,
    height: size.height * 0.22,
  );
}

void paintSoftShadow(
  Canvas canvas,
  Offset center,
  double width,
  double height, {
  double opacity = 0.18,
  double blur = 14,
}) {
  canvas.drawOval(
    Rect.fromCenter(center: center, width: width, height: height),
    Paint()
      ..color = const Color(0xFF2A1B13).withValues(alpha: opacity)
      ..maskFilter = MaskFilter.blur(BlurStyle.normal, blur),
  );
}

class VesselPainter extends CustomPainter {
  const VesselPainter({required this.vessel, required this.kind});

  final VesselSpec vessel;
  final AssemblyKind kind;

  @override
  void paint(Canvas canvas, Size size) {
    switch (vessel.kind) {
      case VesselKind.plate:
        _paintPlate(canvas, size);
      case VesselKind.ricePaper:
        _paintSheet(
          canvas,
          size,
          base: const Color(0xFFF6EBD8),
          edge: const Color(0xFFDCC7A9),
          crease: const Color(0x33A88B69),
        );
      case VesselKind.bananaLeaf:
        _paintLeaf(canvas, size);
      case VesselKind.burgerWrapper:
        _paintSheet(
          canvas,
          size,
          base: const Color(0xFFFBF3E7),
          edge: const Color(0xFFE3D0B7),
          crease: const Color(0x2E9F7A53),
          stripe: AppColors.terracotta,
        );
      case VesselKind.kebabPaper:
        _paintKebabPaper(canvas, size);
      case VesselKind.sandwichPaper:
        _paintSheet(
          canvas,
          size,
          base: const Color(0xFFFAF4E9),
          edge: const Color(0xFFD8C2A6),
          crease: const Color(0x289A7954),
          stripe: AppColors.gold,
        );
      case VesselKind.snackSleeve:
        _paintSleeve(canvas, size);
      case VesselKind.bowl:
        _paintBowl(canvas, size, takeaway: false);
      case VesselKind.takeawayBowl:
        _paintBowl(canvas, size, takeaway: true);
      case VesselKind.sealedBowl:
        _paintBowl(canvas, size, takeaway: true, sealed: true);
      case VesselKind.foodBox:
        _paintBox(canvas, size, warm: true);
      case VesselKind.burgerBox:
        _paintBox(canvas, size, warm: false);
      case VesselKind.cup:
      case VesselKind.liddedCup:
      case VesselKind.sealedCup:
        _paintCup(canvas, size);
    }
  }

  void _paintPlate(Canvas canvas, Size size) {
    final rect = VesselGeometry.plateRect(size);
    paintSoftShadow(
      canvas,
      Offset(rect.center.dx, rect.bottom + size.height * 0.015),
      rect.width * 0.9,
      size.height * 0.055,
      opacity: 0.24,
      blur: 18,
    );

    // Bayangan kontak kedua membuat piring terasa duduk di meja.
    canvas.drawOval(
      rect.translate(0, size.height * 0.012),
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFFFFFFFF), Color(0xFFF0E1CF)],
        ).createShader(rect),
    );
    canvas.drawOval(
      rect,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: const [
            Color(0xFFFFFFFF),
            Color(0xFFFBF3E8),
            Color(0xFFE9D8C2),
          ],
          stops: const [0, 0.58, 1],
        ).createShader(rect),
    );
    final rim = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.2
      ..shader = const LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [Color(0xCCFFFFFF), Color(0x33C9AE8C)],
      ).createShader(rect);
    canvas.drawOval(rect, rim);

    final well = Rect.fromCenter(
      center: Offset(rect.center.dx, rect.center.dy),
      width: rect.width * 0.74,
      height: rect.height * 0.66,
    );
    canvas.drawOval(
      well,
      Paint()
        ..shader = const RadialGradient(
          colors: [Color(0xFFFDF8F0), Color(0xFFF4E8D8)],
        ).createShader(well),
    );
    canvas.drawOval(
      well,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 0.8
        ..color = const Color(0x44B99B78),
    );
    canvas.drawArc(
      well.deflate(rect.width * 0.02),
      math.pi * 1.05,
      math.pi * 0.55,
      false,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.4
        ..color = Colors.white.withValues(alpha: 0.8),
    );
  }

  void _paintSheet(
    Canvas canvas,
    Size size, {
    required Color base,
    required Color edge,
    required Color crease,
    Color? stripe,
  }) {
    final center = Offset(size.width * 0.5, size.height * 0.62);
    final rect = Rect.fromCenter(
      center: center,
      width: size.width * 0.7,
      height: size.height * 0.48,
    );
    canvas.save();
    canvas.translate(center.dx, center.dy);
    canvas.rotate(-0.035);
    canvas.translate(-center.dx, -center.dy);
    paintSoftShadow(
      canvas,
      Offset(center.dx, rect.bottom + 4),
      rect.width * 0.8,
      size.height * 0.045,
      opacity: 0.14,
      blur: 16,
    );
    final path = Path()
      ..moveTo(rect.left + 14, rect.top)
      ..quadraticBezierTo(
        rect.center.dx,
        rect.top - 6,
        rect.right - 10,
        rect.top + 3,
      )
      ..lineTo(rect.right, rect.bottom - 18)
      ..quadraticBezierTo(
        rect.center.dx,
        rect.bottom + 8,
        rect.left + 6,
        rect.bottom - 4,
      )
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [base, Color.lerp(base, edge, 0.45)!, base],
        ).createShader(rect),
    );
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1
        ..color = edge.withValues(alpha: 0.7),
    );

    final creasePaint = Paint()
      ..color = crease
      ..strokeWidth = 0.8;
    for (var i = 1; i < 4; i++) {
      final y = rect.top + rect.height * i / 4;
      canvas.drawLine(
        Offset(rect.left + 16, y),
        Offset(rect.right - 16, y + 3),
        creasePaint,
      );
    }
    canvas.drawLine(
      Offset(rect.center.dx, rect.top + 4),
      Offset(rect.center.dx - 8, rect.bottom - 6),
      creasePaint,
    );

    if (stripe != null) {
      final band = Rect.fromLTRB(
        rect.left + 22,
        rect.top + rect.height * 0.16,
        rect.right - 22,
        rect.top + rect.height * 0.24,
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(band, const Radius.circular(4)),
        Paint()..color = stripe.withValues(alpha: 0.55),
      );
    }
    canvas.restore();
  }

  void _paintLeaf(Canvas canvas, Size size) {
    final rect = Rect.fromCenter(
      center: Offset(size.width * 0.5, size.height * 0.62),
      width: size.width * 0.72,
      height: size.height * 0.48,
    );
    paintSoftShadow(
      canvas,
      Offset(rect.center.dx, rect.bottom),
      rect.width * 0.78,
      size.height * 0.05,
      opacity: 0.2,
      blur: 16,
    );
    final path = Path()
      ..moveTo(rect.left, rect.center.dy)
      ..quadraticBezierTo(
        rect.left + rect.width * 0.16,
        rect.top,
        rect.center.dx,
        rect.top + 8,
      )
      ..quadraticBezierTo(
        rect.right - rect.width * 0.12,
        rect.top,
        rect.right,
        rect.center.dy,
      )
      ..quadraticBezierTo(
        rect.right - rect.width * 0.14,
        rect.bottom,
        rect.center.dx,
        rect.bottom - 7,
      )
      ..quadraticBezierTo(
        rect.left + rect.width * 0.1,
        rect.bottom,
        rect.left,
        rect.center.dy,
      )
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF5D7F4B), Color(0xFF7FA05A), Color(0xFF466B3A)],
        ).createShader(rect),
    );
    final vein = Paint()
      ..color = const Color(0xFF3A5A30).withValues(alpha: 0.5)
      ..strokeWidth = 1;
    canvas.drawLine(
      Offset(rect.left + 8, rect.center.dy),
      Offset(rect.right - 8, rect.center.dy),
      vein,
    );
    for (var i = 1; i < 5; i++) {
      final t = i / 5;
      final x = rect.left + rect.width * t;
      canvas.drawLine(
        Offset(x, rect.center.dy),
        Offset(x + 20, rect.center.dy - 30),
        vein,
      );
      canvas.drawLine(
        Offset(x, rect.center.dy),
        Offset(x + 20, rect.center.dy + 30),
        vein,
      );
    }
  }

  void _paintKebabPaper(Canvas canvas, Size size) {
    final rect = Rect.fromCenter(
      center: Offset(size.width * 0.5, size.height * 0.62),
      width: size.width * 0.42,
      height: size.height * 0.5,
    );
    paintSoftShadow(
      canvas,
      Offset(rect.center.dx, rect.bottom + 2),
      rect.width * 0.9,
      size.height * 0.05,
      opacity: 0.18,
      blur: 14,
    );
    final path = Path()
      ..moveTo(rect.left - 8, rect.top + 6)
      ..quadraticBezierTo(rect.left, rect.top - 6, rect.left + 16, rect.top)
      ..lineTo(rect.right - 10, rect.top + 4)
      ..quadraticBezierTo(
        rect.right + 8,
        rect.top + 8,
        rect.right,
        rect.top + 24,
      )
      ..lineTo(rect.right - rect.width * 0.14, rect.bottom)
      ..lineTo(rect.left + rect.width * 0.16, rect.bottom)
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFFFBF4E8), Color(0xFFF0E1CB)],
        ).createShader(rect),
    );
    final line = Paint()
      ..color = const Color(0x2E9F7A53)
      ..strokeWidth = 1;
    canvas.drawLine(
      Offset(rect.left + 16, rect.top + 26),
      Offset(rect.right - 16, rect.top + 32),
      line,
    );
    canvas.drawLine(
      Offset(rect.left + 10, rect.top + 54),
      Offset(rect.right - 20, rect.top + 58),
      line,
    );
  }

  void _paintSleeve(Canvas canvas, Size size) {
    final rect = Rect.fromCenter(
      center: Offset(size.width * 0.5, size.height * 0.62),
      width: size.width * 0.4,
      height: size.height * 0.42,
    );
    paintSoftShadow(
      canvas,
      Offset(rect.center.dx, rect.bottom + 2),
      rect.width,
      size.height * 0.04,
      opacity: 0.16,
      blur: 13,
    );
    final path = Path()
      ..moveTo(rect.left, rect.top + 18)
      ..lineTo(rect.right, rect.top + 10)
      ..lineTo(rect.right - 8, rect.bottom)
      ..lineTo(rect.left + 8, rect.bottom)
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFFCF5EA), Color(0xFFEAD8BC)],
        ).createShader(rect),
    );
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(rect.center.dx, rect.top + 14),
        width: rect.width,
        height: 18,
      ),
      Paint()..color = const Color(0xFF8F5B3C).withValues(alpha: 0.16),
    );
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(rect.center.dx, rect.top + 14),
        width: rect.width,
        height: 18,
      ),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1
        ..color = const Color(0xFFD9C3A3),
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(
          rect.left + 12,
          rect.top + rect.height * 0.44,
          rect.width - 24,
          8,
        ),
        const Radius.circular(4),
      ),
      Paint()..color = AppColors.terracotta.withValues(alpha: 0.45),
    );
  }

  void _paintBowl(
    Canvas canvas,
    Size size, {
    required bool takeaway,
    bool sealed = false,
  }) {
    final rect = VesselGeometry.bowlRect(size);
    paintSoftShadow(
      canvas,
      Offset(rect.center.dx, rect.bottom + size.height * 0.012),
      rect.width * 0.92,
      size.height * 0.06,
      opacity: 0.22,
      blur: 18,
    );
    final body = Path()
      ..moveTo(rect.left, rect.top + rect.height * 0.08)
      ..quadraticBezierTo(
        rect.left - 2,
        rect.bottom - rect.height * 0.16,
        rect.left + rect.width * 0.18,
        rect.bottom,
      )
      ..quadraticBezierTo(
        rect.center.dx,
        rect.bottom + rect.height * 0.06,
        rect.right - rect.width * 0.18,
        rect.bottom,
      )
      ..quadraticBezierTo(
        rect.right + 2,
        rect.bottom - rect.height * 0.16,
        rect.right,
        rect.top + rect.height * 0.08,
      )
      ..close();
    canvas.drawPath(
      body,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: takeaway
              ? const [Color(0xFFFDF8EF), Color(0xFFE8DDCD), Color(0xFFD4C4B0)]
              : const [Color(0xFFFFFFFF), Color(0xFFF7EEE2), Color(0xFFE2D0BA)],
        ).createShader(rect),
    );
    final opening = Rect.fromCenter(
      center: Offset(rect.center.dx, rect.top + rect.height * 0.1),
      width: rect.width * 0.96,
      height: rect.height * 0.2,
    );
    canvas.drawOval(
      opening,
      Paint()
        ..shader = const RadialGradient(
          colors: [Color(0xFF5A3A27), Color(0xFF2C1A10)],
        ).createShader(opening),
    );
    canvas.drawOval(
      opening,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2
        ..color = const Color(0xFFFDF8F0),
    );
    if (takeaway) {
      canvas.drawOval(
        opening.inflate(1.5),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1
          ..color = const Color(0xFFD8C3A7),
      );
    }
    if (sealed) {
      canvas.drawOval(
        opening.inflate(6),
        Paint()
          ..color = const Color(0x33FFFFFF)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 3,
      );
    }
    final highlight = Rect.fromLTWH(
      rect.left + rect.width * 0.16,
      rect.top + rect.height * 0.24,
      rect.width * 0.12,
      rect.height * 0.4,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(highlight, const Radius.circular(20)),
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            Colors.white.withValues(alpha: 0.44),
            Colors.white.withValues(alpha: 0),
          ],
        ).createShader(highlight),
    );
  }

  void _paintBox(Canvas canvas, Size size, {required bool warm}) {
    final opening = VesselGeometry.boxOpening(size);
    paintSoftShadow(
      canvas,
      Offset(opening.center.dx, opening.bottom + size.height * 0.16),
      opening.width * 0.96,
      size.height * 0.06,
      opacity: 0.2,
      blur: 17,
    );
    final top = opening.top;
    final bottom = opening.bottom + size.height * 0.20;
    final left = opening.left;
    final right = opening.right;
    final depth = size.height * 0.07;
    final body = Path()
      ..moveTo(left, top + opening.height * 0.3)
      ..lineTo(left, bottom - depth)
      ..quadraticBezierTo(left, bottom, left + 8, bottom)
      ..lineTo(right - 8, bottom)
      ..quadraticBezierTo(right, bottom, right, bottom - depth)
      ..lineTo(right, top + opening.height * 0.3)
      ..close();
    canvas.drawPath(
      body,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: warm
              ? const [Color(0xFFE9D6BB), Color(0xFFD9C2A2), Color(0xFFC7AD8A)]
              : const [Color(0xFFF9F0E3), Color(0xFFEBD9C2), Color(0xFFD9C0A2)],
        ).createShader(Rect.fromLTRB(left, top, right, bottom)),
    );
    // Bukaan kotak (isometrik sederhana).
    final mouth = Path()
      ..moveTo(left, top + opening.height * 0.3)
      ..lineTo(left + opening.width * 0.14, top)
      ..lineTo(right - opening.width * 0.08, top + opening.height * 0.18)
      ..lineTo(right, top + opening.height * 0.44)
      ..lineTo(left + opening.width * 0.8, top + opening.height * 0.58)
      ..lineTo(left, top + opening.height * 0.3)
      ..close();
    canvas.drawPath(
      mouth,
      Paint()..color = const Color(0xFF5C3A26).withValues(alpha: 0.78),
    );
    canvas.drawPath(
      mouth,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2
        ..color = const Color(0xFFB89A73),
    );
    // Lipatan sisi kiri/kanan.
    final crease = Paint()
      ..color = const Color(0x22855F3D)
      ..strokeWidth = 1;
    canvas.drawLine(
      Offset(left + 18, top + opening.height * 0.5),
      Offset(left + 18, bottom - 18),
      crease,
    );
    canvas.drawLine(
      Offset(right - 18, top + opening.height * 0.55),
      Offset(right - 18, bottom - 18),
      crease,
    );
    final label = Rect.fromLTWH(
      right - opening.width * 0.26,
      bottom - size.height * 0.13,
      opening.width * 0.2,
      size.height * 0.055,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(label, const Radius.circular(4)),
      Paint()..color = AppColors.terracotta.withValues(alpha: 0.45),
    );
  }

  void _paintCup(Canvas canvas, Size size) {
    final rect = VesselGeometry.cupRect(size);
    final path = VesselGeometry.cupPath(size);
    paintSoftShadow(
      canvas,
      Offset(rect.center.dx, rect.bottom + size.height * 0.018),
      rect.width * 0.9,
      size.height * 0.035,
      opacity: 0.2,
      blur: 13,
    );
    // Dinding gelas transparan.
    canvas.drawPath(
      path,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Colors.white.withValues(alpha: 0.52),
            Colors.white.withValues(alpha: 0.16),
            Colors.white.withValues(alpha: 0.38),
          ],
        ).createShader(rect),
    );
    // Refraksi dasar gelas.
    canvas.drawPath(
      path,
      Paint()..color = const Color(0xFFF7F1E6).withValues(alpha: 0.24),
    );
    // Rim atas.
    final rim = Rect.fromCenter(
      center: Offset(rect.center.dx, rect.top),
      width: rect.width,
      height: rect.height * 0.075,
    );
    canvas.drawOval(rim, Paint()..color = Colors.white.withValues(alpha: 0.42));
    canvas.drawOval(
      rim,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.6
        ..color = Colors.white.withValues(alpha: 0.85),
    );
    // Kilau kiri.
    final highlight = Rect.fromLTWH(
      rect.left + rect.width * 0.12,
      rect.top + rect.height * 0.16,
      rect.width * 0.07,
      rect.height * 0.52,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(highlight, const Radius.circular(20)),
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            Colors.white.withValues(alpha: 0.72),
            Colors.white.withValues(alpha: 0),
          ],
        ).createShader(highlight),
    );
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2
        ..color = Colors.white.withValues(alpha: 0.7),
    );
    // Tanda ukur halus.
    final tick = Paint()..color = const Color(0x33FFFFFF);
    for (var i = 1; i <= 3; i++) {
      final y = rect.top + rect.height * (0.22 + i * 0.13);
      canvas.drawLine(
        Offset(rect.right - rect.width * 0.17, y),
        Offset(rect.right - rect.width * 0.08, y),
        tick,
      );
    }
  }

  @override
  bool shouldRepaint(covariant VesselPainter oldDelegate) =>
      oldDelegate.vessel.kind != vessel.kind || oldDelegate.kind != kind;
}

/// Latar panggung: cream hangat, halo lembut, dan meja netral.
class StageBackdropPainter extends CustomPainter {
  const StageBackdropPainter({required this.isDrink});

  final bool isDrink;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    canvas.drawRect(
      rect,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFFFFFAF2), Color(0xFFF6EADB), Color(0xFFEFDECB)],
          stops: [0, 0.58, 1],
        ).createShader(rect),
    );
    final glow = Rect.fromCenter(
      center: Offset(size.width * 0.5, size.height * 0.48),
      width: size.width * 0.9,
      height: size.height * 0.72,
    );
    canvas.drawOval(
      glow,
      Paint()
        ..shader = RadialGradient(
          colors: [
            Colors.white.withValues(alpha: 0.85),
            Colors.white.withValues(alpha: 0),
          ],
        ).createShader(glow),
    );
    // Bayangan meja lembut di bawah wadah.
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(size.width * 0.5, size.height * 0.83),
        width: size.width * 0.7,
        height: size.height * 0.06,
      ),
      Paint()
        ..color = const Color(0xFF8B674B).withValues(alpha: 0.08)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 20),
    );
    if (isDrink) {
      // Pantulan cahaya vertikal khas gelas kaca.
      final sheen = Rect.fromLTWH(
        size.width * 0.42,
        size.height * 0.16,
        size.width * 0.16,
        size.height * 0.7,
      );
      canvas.drawRect(
        sheen,
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Colors.white.withValues(alpha: 0),
              Colors.white.withValues(alpha: 0.22),
              Colors.white.withValues(alpha: 0),
            ],
          ).createShader(sheen),
      );
    }
  }

  @override
  bool shouldRepaint(covariant StageBackdropPainter oldDelegate) =>
      oldDelegate.isDrink != isDrink;
}

class SteamPainter extends CustomPainter {
  const SteamPainter({required this.progress, required this.intensity});

  final double progress;
  final double intensity;

  @override
  void paint(Canvas canvas, Size size) {
    if (intensity <= 0) return;
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 2.2;
    for (var i = 0; i < 3; i++) {
      final phase = progress * math.pi * 2 + i * 2.1;
      final x = size.width * (0.42 + i * 0.08) + math.sin(phase) * 5;
      final baseY = size.height * 0.34;
      final path = Path()..moveTo(x, baseY + 18);
      for (var step = 1; step <= 4; step++) {
        path.relativeQuadraticBezierTo(
          math.sin(phase + step) * 7,
          -14,
          math.cos(phase + step * 0.7) * 5,
          -15,
        );
      }
      paint.color = Colors.white.withValues(
        alpha: (0.16 + 0.12 * math.sin(phase)) * intensity,
      );
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(covariant SteamPainter oldDelegate) =>
      oldDelegate.progress != progress || oldDelegate.intensity != intensity;
}
