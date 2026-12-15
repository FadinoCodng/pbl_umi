import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';
import '../domain/assembly_models.dart';
import 'vessel_painter.dart';

/// Animasi lipatan kertas, tutup kotak, dan segel gelas.
class PackagingOverlayPainter extends CustomPainter {
  const PackagingOverlayPainter({
    required this.vessel,
    required this.progress,
    required this.kind,
  });

  final VesselSpec vessel;
  final double progress;
  final AssemblyKind kind;

  double get _p => Curves.easeOutCubic.transform(progress.clamp(0.0, 1.0));

  @override
  void paint(Canvas canvas, Size size) {
    if (progress <= 0.001) return;
    switch (vessel.kind) {
      case VesselKind.ricePaper:
      case VesselKind.bananaLeaf:
      case VesselKind.burgerWrapper:
      case VesselKind.kebabPaper:
      case VesselKind.sandwichPaper:
      case VesselKind.snackSleeve:
        _paintFold(canvas, size);
      case VesselKind.burgerBox:
      case VesselKind.foodBox:
        _paintBoxLid(canvas, size);
      case VesselKind.takeawayBowl:
      case VesselKind.sealedBowl:
        _paintBowlLid(canvas, size);
      case VesselKind.liddedCup:
      case VesselKind.sealedCup:
        _paintCupLid(canvas, size);
      case VesselKind.plate:
      case VesselKind.bowl:
      case VesselKind.cup:
        break;
    }
  }

  void _paintFold(Canvas canvas, Size size) {
    final center = Offset(size.width * 0.5, size.height * 0.61);
    final maxWidth = size.width * 0.5;
    final maxHeight = size.height * 0.38;
    final width = maxWidth * (0.62 + 0.38 * _p);
    final height = maxHeight * (0.35 + 0.65 * _p);
    final rect = Rect.fromCenter(center: center, width: width, height: height);
    paintSoftShadow(
      canvas,
      Offset(center.dx, rect.bottom + 8),
      rect.width * 0.86,
      size.height * 0.05,
      opacity: 0.22 * _p,
      blur: 16,
    );
    final paper = vessel.kind == VesselKind.bananaLeaf
        ? const [Color(0xFF5E8048), Color(0xFF7E9D5C), Color(0xFF466B38)]
        : const [Color(0xFFFCF3E3), Color(0xFFF3E4CD), Color(0xFFE6D0B1)];
    final path = Path()
      ..moveTo(rect.left, rect.top + height * 0.24)
      ..quadraticBezierTo(
        rect.left + width * 0.08,
        rect.top,
        rect.left + width * 0.3,
        rect.top + 2,
      )
      ..lineTo(rect.right - width * 0.22, rect.top + 5)
      ..quadraticBezierTo(
        rect.right - width * 0.04,
        rect.top + 8,
        rect.right,
        rect.top + height * 0.3,
      )
      ..lineTo(rect.right - width * 0.12, rect.bottom - height * 0.08)
      ..quadraticBezierTo(
        rect.center.dx,
        rect.bottom + height * 0.1,
        rect.left + width * 0.12,
        rect.bottom - height * 0.04,
      )
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: paper,
        ).createShader(rect),
    );
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1
        ..color =
            (vessel.kind == VesselKind.bananaLeaf
                    ? const Color(0xFF365425)
                    : const Color(0xFFC7A47B))
                .withValues(alpha: 0.7),
    );
    // Lipatan diagonal kiri dan kanan.
    final crease = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.1
      ..color =
          (vessel.kind == VesselKind.bananaLeaf
                  ? const Color(0xFF2E4A20)
                  : const Color(0xFFB08E66))
              .withValues(alpha: 0.55);
    canvas.drawLine(
      Offset(rect.left + width * 0.06, rect.bottom + 4),
      Offset(rect.center.dx, rect.top + height * 0.36),
      crease,
    );
    canvas.drawLine(
      Offset(rect.right - width * 0.08, rect.bottom + 2),
      Offset(rect.center.dx, rect.top + height * 0.36),
      crease,
    );
    // Segel/logo kecil di tengah.
    final sealCenter = Offset(rect.center.dx, rect.top + height * 0.44);
    final sealR = size.width * 0.034 * _p;
    canvas.drawCircle(
      sealCenter,
      sealR,
      Paint()..color = AppColors.terracotta.withValues(alpha: 0.92),
    );
    canvas.drawCircle(
      sealCenter,
      sealR,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1
        ..color = const Color(0xFFFFE2B4),
    );
    final painter = TextPainter(
      text: TextSpan(
        text: 'U',
        style: TextStyle(
          fontFamily: 'Poppins',
          fontSize: sealR * 1.05,
          fontWeight: FontWeight.w800,
          color: const Color(0xFFFFF6E7),
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    painter.paint(
      canvas,
      Offset(
        sealCenter.dx - painter.width / 2,
        sealCenter.dy - painter.height / 2,
      ),
    );
    if (vessel.kind == VesselKind.kebabPaper ||
        vessel.kind == VesselKind.burgerWrapper) {
      // Ujung kertas yang terpilin di kiri dan kanan.
      for (final side in [-1.0, 1.0]) {
        final cx = center.dx + side * width * 0.58;
        final cy = rect.top + height * 0.42;
        final twist = Path()
          ..moveTo(cx, cy)
          ..lineTo(cx + side * size.width * 0.06, cy - size.height * 0.03)
          ..lineTo(cx + side * size.width * 0.07, cy + size.height * 0.02)
          ..close();
        canvas.drawPath(
          twist,
          Paint()..color = paper.first.withValues(alpha: 0.95),
        );
      }
    }
  }

  void _paintBoxLid(Canvas canvas, Size size) {
    final opening = VesselGeometry.boxOpening(size);
    final fromY = opening.top - size.height * 0.16;
    final toY = opening.top - 2;
    final y = fromY + (toY - fromY) * _p;
    final lidHeight = size.height * 0.09;
    final rect = Rect.fromCenter(
      center: Offset(opening.center.dx, y + lidHeight * 0.5),
      width: opening.width * 1.04,
      height: lidHeight,
    );
    paintSoftShadow(
      canvas,
      Offset(rect.center.dx, rect.bottom + 4),
      rect.width * 0.96,
      size.height * 0.045,
      opacity: 0.22 * _p,
      blur: 14,
    );
    final path = Path()
      ..moveTo(rect.left, rect.top + lidHeight * 0.4)
      ..lineTo(rect.left + rect.width * 0.12, rect.top)
      ..lineTo(rect.right - rect.width * 0.06, rect.top + lidHeight * 0.15)
      ..lineTo(rect.right, rect.top + lidHeight * 0.55)
      ..lineTo(rect.right - rect.width * 0.08, rect.bottom)
      ..lineTo(rect.left + rect.width * 0.06, rect.bottom - lidHeight * 0.1)
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFFF4E5D1), Color(0xFFE4CFB2), Color(0xFFCBB08B)],
        ).createShader(rect),
    );
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.1
        ..color = const Color(0xFFB08F68),
    );
    // Segel melintang.
    final band = Rect.fromCenter(
      center: Offset(rect.center.dx, rect.center.dy),
      width: rect.width * 0.98,
      height: 5,
    );
    canvas.drawRect(
      band,
      Paint()..color = AppColors.terracotta.withValues(alpha: 0.8),
    );
  }

  void _paintBowlLid(Canvas canvas, Size size) {
    final bowl = VesselGeometry.bowlRect(size);
    final opening = Rect.fromCenter(
      center: Offset(bowl.center.dx, bowl.top + bowl.height * 0.1),
      width: bowl.width * 0.96,
      height: bowl.height * 0.2,
    );
    final fromY = opening.top - size.height * 0.12;
    final lift = (fromY + (opening.top - fromY) * _p) - opening.top;
    canvas.save();
    canvas.translate(0, lift);
    final lid = opening.inflate(size.width * 0.01);
    canvas.drawOval(
      lid,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFFFBF5EB), Color(0xFFEEE1D0)],
        ).createShader(lid),
    );
    canvas.drawOval(
      lid.deflate(3),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.4
        ..color = const Color(0xFFCBB49A),
    );
    canvas.drawOval(
      lid.deflate(size.width * 0.045),
      Paint()..color = const Color(0xFFF6EADB),
    );
    // Tutup kecil di tengah.
    canvas.drawCircle(
      lid.center,
      size.width * 0.022,
      Paint()..color = AppColors.terracotta.withValues(alpha: 0.85),
    );
    if (vessel.kind == VesselKind.sealedBowl) {
      final band = Rect.fromCenter(
        center: lid.center,
        width: lid.width,
        height: size.height * 0.012,
      );
      canvas.drawRect(
        band,
        Paint()..color = AppColors.gold.withValues(alpha: 0.35),
      );
    }
    canvas.restore();
  }

  void _paintCupLid(Canvas canvas, Size size) {
    final cup = VesselGeometry.cupRect(size);
    final rim = Rect.fromCenter(
      center: Offset(cup.center.dx, cup.top),
      width: cup.width * 1.06,
      height: cup.height * 0.095,
    );
    final fromY = -size.height * 0.12;
    final lift = ((fromY * (1 - _p)) + 2);
    canvas.save();
    canvas.translate(0, lift);
    // Dome tutup plastik.
    final dome = Path()
      ..moveTo(rim.left, rim.center.dy + 2)
      ..quadraticBezierTo(
        rim.left + rim.width * 0.14,
        rim.top - size.height * 0.02,
        rim.center.dx,
        rim.top - size.height * 0.022,
      )
      ..quadraticBezierTo(
        rim.right - rim.width * 0.14,
        rim.top - size.height * 0.02,
        rim.right,
        rim.center.dy + 2,
      )
      ..quadraticBezierTo(
        rim.center.dx,
        rim.bottom + size.height * 0.016,
        rim.left,
        rim.center.dy + 2,
      )
      ..close();
    canvas.drawPath(
      dome,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xCCFFFFFF), Color(0x775F4A36)],
        ).createShader(rim.inflate(size.height * 0.04)),
    );
    canvas.drawOval(
      rim,
      Paint()..color = const Color(0xFFE8D8C4).withValues(alpha: 0.96),
    );
    canvas.drawOval(
      rim,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5
        ..color = const Color(0xFFFFFFFF),
    );
    canvas.drawCircle(
      rim.center,
      size.width * 0.017,
      Paint()..color = AppColors.terracotta.withValues(alpha: 0.9),
    );
    if (vessel.kind == VesselKind.sealedCup) {
      final seal = Rect.fromCenter(
        center: Offset(cup.center.dx, cup.top + cup.height * 0.03),
        width: cup.width * 1.02,
        height: 6,
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(seal, const Radius.circular(2)),
        Paint()..color = AppColors.gold.withValues(alpha: 0.75),
      );
      // Sedotan kecil.
      final straw = Paint()
        ..strokeWidth = size.width * 0.012
        ..strokeCap = StrokeCap.round
        ..color = AppColors.terracotta.withValues(alpha: 0.9);
      canvas.drawLine(
        Offset(cup.center.dx + 4, cup.top - size.height * 0.04),
        Offset(cup.center.dx + 18, cup.top - size.height * 0.16),
        straw,
      );
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant PackagingOverlayPainter oldDelegate) =>
      oldDelegate.progress != progress ||
      oldDelegate.vessel.kind != vessel.kind ||
      oldDelegate.kind != kind;

  @override
  bool hitTest(Offset position) => false;
}

/// Efek percikan kecil saat bahan mendarat di wadah.
class LandingSparkPainter extends CustomPainter {
  const LandingSparkPainter({
    required this.progress,
    required this.center,
    required this.seed,
  });

  final double progress;
  final Offset center;
  final int seed;

  @override
  void paint(Canvas canvas, Size size) {
    if (progress <= 0 || progress >= 1) return;
    final random = math.Random(seed);
    final alpha = (1 - progress).clamp(0, 1);
    for (var i = 0; i < 7; i++) {
      final angle = random.nextDouble() * math.pi * 2;
      final distance = 4 + random.nextDouble() * 24 * progress;
      final pos =
          center + Offset(math.cos(angle), math.sin(angle) * 0.45) * distance;
      canvas.drawCircle(
        pos,
        (1.5 - progress) * 1.4,
        Paint()..color = AppColors.gold.withValues(alpha: 0.5 * alpha),
      );
    }
  }

  @override
  bool shouldRepaint(covariant LandingSparkPainter oldDelegate) =>
      oldDelegate.progress != progress;
}
