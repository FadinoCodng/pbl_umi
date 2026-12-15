import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';
import '../domain/assembly_models.dart';
import 'vessel_painter.dart';

/// Melukis satu bahan. Setiap bahan memiliki bentuk akhir, posisi, dan reveal
/// yang berbeda sehingga tidak ada animasi "fade only".
class IngredientPainter extends CustomPainter {
  const IngredientPainter({
    required this.spec,
    required this.progress,
    required this.vesselKind,
    required this.kind,
  });

  final IngredientSpec spec;
  final double progress;
  final VesselKind vesselKind;
  final AssemblyKind kind;

  double get _t => Curves.easeOutCubic.transform(progress.clamp(0.0, 1.0));

  @override
  void paint(Canvas canvas, Size size) {
    if (progress <= 0.001) return;
    final u = size.shortestSide;
    if (u <= 0) return;
    final center = Offset(
      size.width * spec.anchor.dx,
      size.height * spec.anchor.dy,
    );
    final scale = spec.scale * u * 0.01;

    canvas.save();
    canvas.translate(center.dx, center.dy);

    switch (spec.visual) {
      case 'friedRice':
        _paintFriedRice(canvas, size, scale);
      case 'chicken':
        _paintChicken(canvas, scale);
      case 'friedEgg':
        _paintFriedEgg(canvas, size, scale);
      case 'meatball':
        _paintMeatball(canvas, scale);
      case 'sambal':
        _paintSambal(canvas, scale);
      case 'cucumber':
        _paintCucumber(canvas, scale);
      case 'tomato':
        _paintTomato(canvas, scale);
      case 'cracker':
        _paintCracker(canvas, scale);
      case 'scallion':
        _paintScallion(canvas, scale);
      case 'petai':
        _paintPetai(canvas, scale);
      case 'onion':
        _paintOnion(canvas, scale);
      case 'lettuce':
      case 'vegetableMix':
      case 'mustardGreen':
        _paintGreens(canvas, scale);
      case 'cheese':
        _paintCheese(canvas, scale);
      case 'patty':
        _paintPatty(canvas, scale);
      case 'bunBottom':
        _paintBun(canvas, scale, top: false);
      case 'bunTop':
        _paintBun(canvas, scale, top: true);
      case 'breadSlice':
        _paintBread(canvas, scale);
      case 'broth':
      case 'misoBroth':
        _paintBowlLiquid(canvas, size, spec.visual == 'misoBroth');
      case 'noodles':
        _paintNoodles(canvas, size, scale);
      case 'boiledEgg':
        _paintBoiledEgg(canvas, scale);
      case 'tofu':
        _paintTofu(canvas, scale);
      case 'kebabMeat':
        _paintKebabMeat(canvas, scale);
      case 'lontong':
        _paintLontong(canvas, scale);
      case 'peanutSauce':
      case 'chocolateSauce':
        _paintDrizzle(canvas, scale, spec.visual);
      case 'tiramisuDust':
      case 'matchaDust':
      case 'cheeseShred':
      case 'chocolateShaving':
        _paintDust(canvas, scale);
      case 'sausage':
        _paintSausage(canvas, scale);
      case 'mozzarella':
        _paintMozzarella(canvas, scale);
      case 'sauce':
        _paintSauce(canvas, scale);
      case 'ice':
        _paintIce(canvas, scale);
      case 'boba':
        _paintBoba(canvas, size, scale);
      case 'whippedCream':
        _paintWhippedCream(canvas, size, scale);
      case 'chocolateLiquid':
      case 'milkLiquid':
      case 'orangeLiquid':
      case 'honeyLiquid':
      case 'yakultLiquid':
      case 'dateLiquid':
      case 'syrup':
        _paintCupLiquid(canvas, size, spec.visual);
      case 'avocadoLayer':
      case 'bananaLayer':
        _paintCupLayer(canvas, size, spec.visual);
      default:
        _paintFallback(canvas, size);
    }
    canvas.restore();
  }

  // ------------------------------------------------------------ FOOD

  void _paintFriedRice(Canvas canvas, Size size, double s) {
    final w = 34 * s;
    final h = 17 * s;
    paintSoftShadow(
      canvas,
      Offset(0, h * 0.58),
      w * 0.92,
      h * 0.28,
      opacity: 0.22,
      blur: 10,
    );
    final path = Path()
      ..moveTo(-w * 0.5, h * 0.2)
      ..cubicTo(-w * 0.47, -h * 0.18, -w * 0.2, -h * 0.48, 0, -h * 0.5)
      ..cubicTo(w * 0.26, -h * 0.55, w * 0.5, -h * 0.24, w * 0.52, h * 0.05)
      ..cubicTo(w * 0.54, h * 0.36, w * 0.2, h * 0.5, 0, h * 0.48)
      ..cubicTo(-w * 0.26, h * 0.47, -w * 0.54, h * 0.44, -w * 0.5, h * 0.2)
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFE8C37A), Color(0xFFC98D45), Color(0xFF9E6630)],
        ).createShader(Rect.fromLTWH(-w, -h, w * 2, h * 2)),
    );
    final random = math.Random(17);
    for (var i = 0; i < 44; i++) {
      final x = (random.nextDouble() - 0.5) * w * 0.92;
      final y = (random.nextDouble() - 0.5) * h * 0.72 - h * 0.05;
      if (y < -h * 0.38) continue;
      final grain = 0.7 + random.nextDouble() * 1.2;
      canvas.save();
      canvas.translate(x, y);
      canvas.rotate(random.nextDouble() * math.pi);
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromCenter(
            center: Offset.zero,
            width: grain * 1.7,
            height: grain * 0.65,
          ),
          const Radius.circular(2),
        ),
        Paint()
          ..color = [
            const Color(0xFFF7E4B5),
            const Color(0xFFB77B38),
            const Color(0xFFE9B965),
          ][random.nextInt(3)].withValues(alpha: 0.8),
      );
      canvas.restore();
    }
    // Telur oranye dan irisan cabai yang menyatu dengan nasi.
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(-w * 0.1, -h * 0.12),
        width: w * 0.2,
        height: h * 0.2,
      ),
      Paint()..color = const Color(0xFFE9A73B).withValues(alpha: 0.9),
    );
    for (var i = 0; i < 5; i++) {
      canvas.drawOval(
        Rect.fromCenter(
          center: Offset(
            (random.nextDouble() - 0.5) * w * 0.7,
            (random.nextDouble() - 0.4) * h * 0.4,
          ),
          width: s * 1.4,
          height: s * 0.7,
        ),
        Paint()..color = const Color(0xFFB33A25),
      );
    }
    canvas.drawPath(
      Path()
        ..moveTo(-w * 0.3, -h * 0.18)
        ..quadraticBezierTo(0, -h * 0.52, w * 0.28, -h * 0.2),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = s * 0.6
        ..strokeCap = StrokeCap.round
        ..color = const Color(0xFFFFEDC8).withValues(alpha: 0.55),
    );
  }

  void _paintChicken(Canvas canvas, double s) {
    final random = math.Random(41);
    for (var i = 0; i < 4; i++) {
      final dx = (i - 1.5) * 7.5 * s + (random.nextDouble() - 0.5) * 2 * s;
      final dy = (random.nextDouble() - 0.5) * 5 * s;
      canvas.save();
      canvas.translate(dx, dy);
      canvas.rotate((random.nextDouble() - 0.5) * 0.5);
      final rect = Rect.fromCenter(
        center: Offset.zero,
        width: 13 * s,
        height: 8 * s,
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(rect, Radius.circular(3.5 * s)),
        Paint()
          ..shader = const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFFC2853F), Color(0xFF8F4E20), Color(0xFF683111)],
          ).createShader(rect),
      );
      for (var line = -1; line <= 1; line++) {
        canvas.drawLine(
          Offset(-4 * s, line * 2.1 * s),
          Offset(4 * s, line * 2.1 * s - 1),
          Paint()
            ..color = const Color(0xFF4A220D).withValues(alpha: 0.6)
            ..strokeWidth = s * 0.55
            ..strokeCap = StrokeCap.round,
        );
      }
      canvas.drawOval(
        Rect.fromCenter(
          center: Offset(-3 * s, -2 * s),
          width: 4 * s,
          height: 2 * s,
        ),
        Paint()..color = const Color(0xFFFFD79B).withValues(alpha: 0.28),
      );
      canvas.restore();
    }
  }

  void _paintFriedEgg(Canvas canvas, Size size, double s) {
    final w = 21 * s;
    final h = 10.5 * s;
    paintSoftShadow(
      canvas,
      Offset(0, h * 0.46),
      w * 0.86,
      h * 0.3,
      opacity: 0.18,
      blur: 8,
    );
    final path = Path();
    const points = 13;
    for (var i = 0; i <= points; i++) {
      final angle = math.pi * 2 * i / points;
      final wobble =
          1 + 0.13 * math.sin(angle * 3 + 1.2) + 0.06 * math.cos(angle * 5);
      final x = math.cos(angle) * w * 0.5 * wobble;
      final y = math.sin(angle) * h * 0.5 * wobble;
      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }
    path.close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = const RadialGradient(
          colors: [Color(0xFFFFFFFF), Color(0xFFF9EEDC), Color(0xFFEBD7BC)],
        ).createShader(Rect.fromLTWH(-w, -h, w * 2, h * 2)),
    );
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = s * 0.45
        ..color = const Color(0xFFC59E6E).withValues(alpha: 0.35),
    );
    final yolk = Rect.fromCenter(
      center: Offset(w * 0.06, -h * 0.03),
      width: w * 0.39,
      height: h * 0.54,
    );
    canvas.drawOval(
      yolk,
      Paint()
        ..shader = const RadialGradient(
          center: Alignment(-0.25, -0.35),
          colors: [Color(0xFFFFD45E), Color(0xFFF2A51F), Color(0xFFD47B0D)],
        ).createShader(yolk),
    );
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(w * 0.02, -h * 0.13),
        width: w * 0.12,
        height: h * 0.13,
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.42),
    );
    final pepper = Paint()
      ..color = const Color(0xFF6E4A2F).withValues(alpha: 0.6);
    for (var i = 0; i < 5; i++) {
      canvas.drawCircle(
        Offset((i - 2) * 2.3 * s + 1.2 * s, 2.1 * s + math.sin(i) * 1.2 * s),
        s * 0.28,
        pepper,
      );
    }
  }

  void _paintMeatball(Canvas canvas, double s) {
    final random = math.Random(92);
    for (var i = 0; i < 4; i++) {
      final center = Offset((i - 1.5) * 4.4 * s, math.sin(i * 1.3) * 2.4 * s);
      final radius = (3 + random.nextDouble() * 0.7) * s;
      paintSoftShadow(
        canvas,
        center + Offset(0, radius * 0.75),
        radius * 2,
        radius * 0.6,
        opacity: 0.16,
        blur: 5,
      );
      canvas.drawCircle(
        center,
        radius,
        Paint()
          ..shader = RadialGradient(
            center: const Alignment(-0.4, -0.5),
            colors: const [
              Color(0xFFB27B52),
              Color(0xFF7A482B),
              Color(0xFF4F2A17),
            ],
          ).createShader(Rect.fromCircle(center: center, radius: radius)),
      );
      canvas.drawCircle(
        center + Offset(-radius * 0.22, -radius * 0.25),
        radius * 0.29,
        Paint()..color = const Color(0xFFFFD9AF).withValues(alpha: 0.34),
      );
      canvas.drawCircle(
        center + Offset(radius * 0.3, radius * 0.12),
        radius * 0.13,
        Paint()..color = const Color(0xFF3B1D0D).withValues(alpha: 0.5),
      );
    }
  }

  void _paintSambal(Canvas canvas, double s) {
    final reveal = _t;
    final path = Path()
      ..moveTo(-8 * s, 0)
      ..cubicTo(
        -7 * s,
        -4 * s * reveal,
        -2 * s,
        -4.6 * s * reveal,
        0,
        -4 * s * reveal,
      )
      ..cubicTo(3 * s, -4.7 * s * reveal, 8 * s, -3 * s * reveal, 8 * s, 0)
      ..cubicTo(7 * s, 2.4 * s, 3 * s, 2.8 * s, 0, 2.4 * s)
      ..cubicTo(-4 * s, 2.8 * s, -7 * s, 2.2 * s, -8 * s, 0)
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFD65332), Color(0xFFA62C1D), Color(0xFF7A1B12)],
        ).createShader(Rect.fromLTWH(-8 * s, -5 * s, 16 * s, 8 * s)),
    );
    final random = math.Random(8);
    for (var i = 0; i < 8; i++) {
      canvas.drawCircle(
        Offset(
          (random.nextDouble() - 0.5) * 12 * s,
          (random.nextDouble() - 0.3) * 3 * s,
        ),
        s * (0.35 + random.nextDouble() * 0.4),
        Paint()..color = const Color(0xFFF3B24C).withValues(alpha: 0.8),
      );
    }
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(-2 * s, -2 * s),
        width: 4 * s,
        height: 1.5 * s,
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.18),
    );
  }

  void _paintCucumber(Canvas canvas, double s) {
    for (var i = 0; i < 3; i++) {
      final center = Offset((i - 1) * 5.2 * s, (i.isEven ? -1.5 : 1.7) * s);
      final r = 3.4 * s;
      canvas.drawCircle(
        center,
        r,
        Paint()
          ..shader = const RadialGradient(
            colors: [Color(0xFF9DBA5B), Color(0xFF5E7C37), Color(0xFF3C5622)],
          ).createShader(Rect.fromCircle(center: center, radius: r)),
      );
      canvas.drawCircle(
        center,
        r * 0.64,
        Paint()..color = const Color(0xFFDCE8B4),
      );
      canvas.drawCircle(
        center,
        r * 0.45,
        Paint()..color = const Color(0xFFF4F8DF).withValues(alpha: 0.75),
      );
      for (var seed = 0; seed < 5; seed++) {
        final angle = seed * math.pi * 2 / 5;
        canvas.drawOval(
          Rect.fromCenter(
            center: center + Offset(math.cos(angle), math.sin(angle)) * r * 0.3,
            width: s * 0.5,
            height: s * 0.26,
          ),
          Paint()..color = const Color(0xFF8DAF57),
        );
      }
    }
  }

  void _paintTomato(Canvas canvas, double s) {
    for (var i = 0; i < 3; i++) {
      final center = Offset((i - 1) * 5.4 * s, (i == 1 ? 1.8 : 0) * s);
      final r = 3.3 * s;
      canvas.drawCircle(
        center,
        r,
        Paint()
          ..shader = const RadialGradient(
            colors: [Color(0xFFE45B45), Color(0xFFB62A22), Color(0xFF7C1512)],
          ).createShader(Rect.fromCircle(center: center, radius: r)),
      );
      canvas.drawCircle(
        center,
        r * 0.75,
        Paint()..color = const Color(0xFFF07E5E),
      );
      for (var seed = 0; seed < 6; seed++) {
        final angle = seed * math.pi * 2 / 6 + 0.3;
        canvas.drawOval(
          Rect.fromCenter(
            center: center + Offset(math.cos(angle), math.sin(angle)) * r * 0.4,
            width: s * 0.5,
            height: s * 0.28,
          ),
          Paint()..color = const Color(0xFFFFD58C),
        );
      }
    }
  }

  void _paintCracker(Canvas canvas, double s) {
    final random = math.Random(31);
    for (var i = 0; i < 2; i++) {
      canvas.save();
      canvas.translate((i - 0.5) * 6.5 * s, (i == 0 ? -1 : 1.3) * s);
      canvas.rotate((i == 0 ? -0.2 : 0.16));
      final rect = Rect.fromCenter(
        center: Offset.zero,
        width: 9.5 * s,
        height: 8 * s,
      );
      final rrect = RRect.fromRectAndRadius(rect, Radius.circular(1.6 * s));
      canvas.drawRRect(
        rrect,
        Paint()
          ..shader = const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFFF3D495), Color(0xFFD8A851), Color(0xFFB77A2E)],
          ).createShader(rect),
      );
      for (var dot = 0; dot < 15; dot++) {
        canvas.drawCircle(
          Offset(
            (random.nextDouble() - 0.5) * rect.width * 0.78,
            (random.nextDouble() - 0.5) * rect.height * 0.7,
          ),
          s * 0.22,
          Paint()..color = const Color(0xFF8D5A21).withValues(alpha: 0.55),
        );
      }
      canvas.restore();
    }
  }

  void _paintScallion(Canvas canvas, double s) {
    final random = math.Random(spec.id.hashCode);
    for (var i = 0; i < 24; i++) {
      final color = i.isEven
          ? const Color(0xFF8CAE5A)
          : const Color(0xFFB8CF86);
      canvas.drawOval(
        Rect.fromCenter(
          center: Offset(
            (random.nextDouble() - 0.5) * 14 * s,
            (random.nextDouble() - 0.5) * 7 * s,
          ),
          width: s * (0.5 + random.nextDouble() * 0.8),
          height: s * 0.32,
        ),
        Paint()..color = color,
      );
    }
  }

  void _paintPetai(Canvas canvas, double s) {
    for (var i = 0; i < 7; i++) {
      final center = Offset((i - 3) * 2.1 * s, math.sin(i * 1.7) * 1.5 * s);
      canvas.save();
      canvas.translate(center.dx, center.dy);
      canvas.rotate(i * 0.5);
      canvas.drawOval(
        Rect.fromCenter(center: Offset.zero, width: s * 2.4, height: s * 1.15),
        Paint()
          ..shader =
              const LinearGradient(
                colors: [Color(0xFF9CBF66), Color(0xFF5C8436)],
              ).createShader(
                Rect.fromCenter(
                  center: Offset.zero,
                  width: s * 2.4,
                  height: s * 1.2,
                ),
              ),
      );
      canvas.drawOval(
        Rect.fromCenter(
          center: Offset(-s * 0.2, -s * 0.2),
          width: s * 0.8,
          height: s * 0.35,
        ),
        Paint()..color = Colors.white.withValues(alpha: 0.28),
      );
      canvas.restore();
    }
  }

  void _paintOnion(Canvas canvas, double s) {
    for (var i = 0; i < 4; i++) {
      final center = Offset((i - 1.5) * 3 * s, math.sin(i) * 2 * s);
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: 2.2 * s),
        0.3,
        math.pi * 1.5,
        false,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = s * 0.55
          ..color = i.isEven
              ? const Color(0xFFD7B8C8)
              : const Color(0xFFA98097),
      );
    }
  }

  void _paintGreens(Canvas canvas, double s) {
    final random = math.Random(55);
    for (var i = 0; i < 6; i++) {
      canvas.save();
      canvas.translate(
        (random.nextDouble() - 0.5) * 16 * s,
        (random.nextDouble() - 0.5) * 8 * s,
      );
      canvas.rotate((random.nextDouble() - 0.5) * 1.6);
      final w = (8 + random.nextDouble() * 5) * s;
      final path = Path()
        ..moveTo(-w * 0.5, 2 * s)
        ..quadraticBezierTo(-w * 0.2, -4.5 * s, w * 0.45, -1.3 * s)
        ..quadraticBezierTo(w * 0.28, 2.6 * s, -w * 0.5, 2 * s)
        ..close();
      canvas.drawPath(
        path,
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: const [
              Color(0xFF8FB45E),
              Color(0xFF557B35),
              Color(0xFF365724),
            ],
          ).createShader(Rect.fromLTWH(-w, -5 * s, w * 2, 9 * s)),
      );
      canvas.drawPath(
        path,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = s * 0.28
          ..color = const Color(0xFFD3E7A4).withValues(alpha: 0.5),
      );
      canvas.restore();
    }
  }

  void _paintCheese(Canvas canvas, double s) {
    final rect = Rect.fromCenter(
      center: Offset.zero,
      width: 19 * s,
      height: 10 * s,
    );
    final path = Path()
      ..moveTo(-rect.width * 0.5, -rect.height * 0.2)
      ..lineTo(-rect.width * 0.24, -rect.height * 0.48)
      ..lineTo(rect.width * 0.38, -rect.height * 0.42)
      ..lineTo(rect.width * 0.5, rect.height * 0.12)
      ..quadraticBezierTo(
        rect.width * 0.42,
        rect.height * 0.55,
        rect.width * 0.25,
        rect.height * 0.35,
      )
      ..quadraticBezierTo(
        rect.width * 0.05,
        rect.height * 0.62,
        -rect.width * 0.09,
        rect.height * 0.35,
      )
      ..quadraticBezierTo(
        -rect.width * 0.34,
        rect.height * 0.52,
        -rect.width * 0.5,
        -rect.height * 0.2,
      )
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFFFE58A), Color(0xFFF4C743), Color(0xFFD99C1C)],
        ).createShader(rect),
    );
    final random = math.Random(5);
    for (var i = 0; i < 5; i++) {
      canvas.drawCircle(
        Offset(
          (random.nextDouble() - 0.5) * rect.width * 0.7,
          (random.nextDouble() - 0.5) * rect.height * 0.5,
        ),
        s * (0.35 + random.nextDouble() * 0.5),
        Paint()..color = const Color(0xFFCF8F17).withValues(alpha: 0.45),
      );
    }
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(-4 * s, -2.5 * s),
        width: 6 * s,
        height: 2 * s,
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.35),
    );
  }

  void _paintPatty(Canvas canvas, double s) {
    final rect = Rect.fromCenter(
      center: Offset.zero,
      width: 21 * s,
      height: 8.5 * s,
    );
    paintSoftShadow(
      canvas,
      Offset(0, 4.4 * s),
      18 * s,
      2.8 * s,
      opacity: 0.2,
      blur: 5,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(rect, Radius.circular(4.2 * s)),
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF9A6338), Color(0xFF6C3B1C), Color(0xFF43200D)],
        ).createShader(rect),
    );
    for (var i = 0; i < 3; i++) {
      final y = -2.2 * s + i * 2.4 * s;
      canvas.drawLine(
        Offset(-8 * s, y),
        Offset(8 * s, y - 0.5 * s),
        Paint()
          ..color = const Color(0xFF3A1708).withValues(alpha: 0.55)
          ..strokeWidth = s * 0.55
          ..strokeCap = StrokeCap.round,
      );
    }
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(-5.5 * s, -2.4 * s),
        width: 7 * s,
        height: 1.5 * s,
      ),
      Paint()..color = const Color(0xFFFFD2A0).withValues(alpha: 0.26),
    );
  }

  void _paintBun(Canvas canvas, double s, {required bool top}) {
    final rect = Rect.fromCenter(
      center: Offset.zero,
      width: 22 * s,
      height: top ? 10 * s : 6.5 * s,
    );
    paintSoftShadow(
      canvas,
      Offset(0, rect.height * 0.62),
      rect.width * 0.9,
      rect.height * 0.4,
      opacity: 0.16,
      blur: 6,
    );
    final path = top
        ? (Path()
            ..moveTo(-rect.width * 0.5, rect.height * 0.34)
            ..cubicTo(
              -rect.width * 0.46,
              -rect.height * 0.65,
              rect.width * 0.46,
              -rect.height * 0.65,
              rect.width * 0.5,
              rect.height * 0.34,
            )
            ..quadraticBezierTo(
              0,
              rect.height * 0.62,
              -rect.width * 0.5,
              rect.height * 0.34,
            )
            ..close())
        : (Path()
            ..moveTo(-rect.width * 0.5, -rect.height * 0.1)
            ..lineTo(rect.width * 0.5, -rect.height * 0.1)
            ..quadraticBezierTo(
              rect.width * 0.48,
              rect.height * 0.5,
              0,
              rect.height * 0.55,
            )
            ..quadraticBezierTo(
              -rect.width * 0.48,
              rect.height * 0.5,
              -rect.width * 0.5,
              -rect.height * 0.1,
            )
            ..close());
    canvas.drawPath(
      path,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFF2C773), Color(0xFFDD9C42), Color(0xFFB97228)],
        ).createShader(rect),
    );
    if (top) {
      final random = math.Random(12);
      for (var i = 0; i < 8; i++) {
        final dx = (random.nextDouble() - 0.5) * rect.width * 0.66;
        final dy = (random.nextDouble() - 0.55) * rect.height * 0.3;
        if (dy > rect.height * 0.06) continue;
        canvas.drawOval(
          Rect.fromCenter(
            center: Offset(dx, dy),
            width: s * 0.5,
            height: s * 0.28,
          ),
          Paint()..color = const Color(0xFFFFF1C4),
        );
      }
      canvas.drawOval(
        Rect.fromCenter(
          center: Offset(-5 * s, -3.4 * s),
          width: 8 * s,
          height: 2.2 * s,
        ),
        Paint()..color = Colors.white.withValues(alpha: 0.28),
      );
    }
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = s * 0.4
        ..color = const Color(0xFF9D5C1E).withValues(alpha: 0.35),
    );
  }

  void _paintBread(Canvas canvas, double s) {
    final rect = Rect.fromCenter(
      center: Offset.zero,
      width: 22 * s,
      height: 13 * s,
    );
    final path = Path()
      ..moveTo(-rect.width * 0.5 + 2 * s, -rect.height * 0.3)
      ..quadraticBezierTo(
        -rect.width * 0.44,
        -rect.height * 0.62,
        -rect.width * 0.22,
        -rect.height * 0.6,
      )
      ..lineTo(rect.width * 0.22, -rect.height * 0.6)
      ..quadraticBezierTo(
        rect.width * 0.46,
        -rect.height * 0.58,
        rect.width * 0.5 - 2 * s,
        -rect.height * 0.26,
      )
      ..lineTo(rect.width * 0.48, rect.height * 0.4)
      ..quadraticBezierTo(
        0,
        rect.height * 0.64,
        -rect.width * 0.48,
        rect.height * 0.4,
      )
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFFF8E7C0), Color(0xFFEACB92), Color(0xFFCDA269)],
        ).createShader(rect),
    );
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = s * 1.2
        ..color = const Color(0xFFB77A38),
    );
    canvas.save();
    canvas.clipPath(path);
    final dots = Paint()
      ..color = const Color(0xFFB98A50).withValues(alpha: 0.35);
    for (var i = 0; i < 12; i++) {
      canvas.drawCircle(
        Offset(((i * 37) % 17 - 8) * s, ((i * 53) % 9 - 3) * s),
        s * 0.35,
        dots,
      );
    }
    canvas.restore();
  }

  void _paintBowlLiquid(Canvas canvas, Size size, bool miso) {
    final wax = size.width * 0.27;
    final rect = Rect.fromCenter(
      center: Offset(size.width * 0.5 - size.width * 0.5, 0),
      width: wax * 2,
      height: wax * 0.6,
    );
    final reveal = _t;
    final scaleY = 0.45 + 0.55 * reveal;
    canvas.save();
    canvas.scale(1, scaleY);
    canvas.drawOval(
      rect,
      Paint()
        ..shader = RadialGradient(
          colors: miso
              ? const [Color(0xFFD9B070), Color(0xFFB77C36), Color(0xFF8A521D)]
              : const [Color(0xFFD9B77D), Color(0xFFAD773A), Color(0xFF7C4A1D)],
        ).createShader(rect),
    );
    final random = math.Random(miso ? 9 : 3);
    for (var i = 0; i < 10; i++) {
      canvas.drawCircle(
        Offset(
          (random.nextDouble() - 0.5) * rect.width * 0.72,
          (random.nextDouble() - 0.5) * rect.height * 0.48,
        ),
        size.width * 0.004 * (0.5 + random.nextDouble()),
        Paint()..color = const Color(0xFFFFF3CD).withValues(alpha: 0.4),
      );
    }
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(-rect.width * 0.2, -rect.height * 0.17),
        width: rect.width * 0.35,
        height: rect.height * 0.12,
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.16),
    );
    canvas.restore();
  }

  void _paintNoodles(Canvas canvas, Size size, double s) {
    final w = size.width * 0.25;
    final reveal = _t;
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..color = const Color(0xFFEBD08C);
    for (var i = 0; i < 11; i++) {
      paint.strokeWidth = (1.1 + (i % 3) * 0.3) * s * 0.45;
      final y = size.height * (0.02 + i * 0.012);
      final path = Path()..moveTo(-w * 0.5, y);
      for (var step = 1; step <= 5; step++) {
        path.relativeQuadraticBezierTo(
          w * 0.12,
          (step.isEven ? -1 : 1) * 5 * s * 0.6,
          w * 0.22,
          0,
        );
      }
      canvas.save();
      canvas.translate(0, y);
      canvas.translate(-w * 0.5, 0);
      final metric = path.computeMetrics().first;
      final extract = metric.extractPath(0, metric.length * reveal);
      canvas.drawPath(extract, paint);
      canvas.restore();
    }
  }

  void _paintBoiledEgg(Canvas canvas, double s) {
    final rect = Rect.fromCenter(
      center: Offset.zero,
      width: 9 * s,
      height: 11 * s,
    );
    canvas.drawOval(
      rect,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFFFFFFF), Color(0xFFF4EBDD), Color(0xFFDFCEB7)],
        ).createShader(rect),
    );
    final yolk = Rect.fromCenter(
      center: Offset(0.5 * s, -0.5 * s),
      width: 5.4 * s,
      height: 5.2 * s,
    );
    canvas.drawOval(
      yolk,
      Paint()
        ..shader = const RadialGradient(
          colors: [Color(0xFFFFD963), Color(0xFFF0AB23), Color(0xFFD2830F)],
        ).createShader(yolk),
    );
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(-0.5 * s, -1.6 * s),
        width: 2 * s,
        height: 1 * s,
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.4),
    );
  }

  void _paintTofu(Canvas canvas, double s) {
    for (var i = 0; i < 2; i++) {
      final rect = Rect.fromCenter(
        center: Offset((i - 0.5) * 5 * s, (i == 0 ? -1 : 1) * s),
        width: 7 * s,
        height: 6 * s,
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(rect, Radius.circular(1 * s)),
        Paint()
          ..shader = const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xFFF3E3B5), Color(0xFFD8B86F), Color(0xFFB98F45)],
          ).createShader(rect),
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          rect.deflate(0.7 * s),
          Radius.circular(0.7 * s),
        ),
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = s * 0.25
          ..color = const Color(0xFF9B6E2F).withValues(alpha: 0.5),
      );
    }
  }

  void _paintKebabMeat(Canvas canvas, double s) {
    final random = math.Random(72);
    for (var i = 0; i < 7; i++) {
      canvas.save();
      canvas.translate(
        (random.nextDouble() - 0.5) * 16 * s,
        (random.nextDouble() - 0.5) * 8 * s,
      );
      canvas.rotate((random.nextDouble() - 0.5) * 1.2);
      final rect = Rect.fromCenter(
        center: Offset.zero,
        width: (7 + random.nextDouble() * 5) * s,
        height: s * 2.2,
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(rect, Radius.circular(1.2 * s)),
        Paint()
          ..shader = const LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFFB46A39), Color(0xFF7E3D1C), Color(0xFF55230E)],
          ).createShader(rect),
      );
      canvas.restore();
    }
  }

  void _paintLontong(Canvas canvas, double s) {
    final rect = Rect.fromCenter(
      center: Offset.zero,
      width: 7 * s,
      height: 12 * s,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(rect, Radius.circular(2 * s)),
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFF3E5BF), Color(0xFFE1C88F), Color(0xFFC4A366)],
        ).createShader(rect),
    );
    for (var i = 0; i < 5; i++) {
      canvas.drawLine(
        Offset(-3 * s, -4 * s + i * 2 * s),
        Offset(3 * s, -4.2 * s + i * 2 * s),
        Paint()
          ..color = const Color(0xFFB08D52).withValues(alpha: 0.5)
          ..strokeWidth = s * 0.3,
      );
    }
  }

  void _paintDrizzle(Canvas canvas, double s, String visual) {
    final isPeanut = visual == 'peanutSauce';
    final color = isPeanut ? const Color(0xFFB77A3C) : const Color(0xFF5A3320);
    final reveal = _t;
    final path = Path()
      ..moveTo(-13 * s, -1 * s)
      ..cubicTo(-6 * s, 3.5 * s, -2 * s, -3 * s, 3 * s, 0.5 * s)
      ..cubicTo(8 * s, 3.2 * s, 10 * s, -2.5 * s, 14 * s, 0)
      ..cubicTo(16 * s, 1.2 * s, 15 * s, 4 * s, 12 * s, 4 * s)
      ..cubicTo(3 * s, 6 * s, -6 * s, 6 * s, -13 * s, 3.4 * s)
      ..close();
    final metric = path.computeMetrics().first;
    final visible = metric.extractPath(0, metric.length * reveal);
    canvas.drawPath(
      visible,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 4.6 * s
        ..strokeCap = StrokeCap.round
        ..color = color,
    );
    canvas.drawPath(
      visible,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.2 * s
        ..strokeCap = StrokeCap.round
        ..color = isPeanut
            ? const Color(0xFFD8A05D)
            : const Color(0xFF8B5A3A).withValues(alpha: 0.6),
    );
    if (reveal > 0.9) {
      for (var i = 0; i < 4; i++) {
        canvas.drawCircle(
          Offset((i - 1.5) * 6 * s, 3.5 * s),
          s * 0.55,
          Paint()..color = color.withValues(alpha: 0.85),
        );
      }
    }
  }

  void _paintDust(Canvas canvas, double s) {
    final random = math.Random(spec.id.hashCode);
    final reveal = _t;
    final color = switch (spec.visual) {
      'matchaDust' => const Color(0xFF7FAE55),
      'cheeseShred' => const Color(0xFFF0D47A),
      'chocolateShaving' => const Color(0xFF5A3420),
      _ => const Color(0xFF8A5E42),
    };
    final count = (18 * reveal).round();
    for (var i = 0; i < count; i++) {
      canvas.drawCircle(
        Offset(
          (random.nextDouble() - 0.5) * 16 * s,
          (random.nextDouble() - 0.5) * 8 * s,
        ),
        s * (0.18 + random.nextDouble() * 0.35),
        Paint()..color = color.withValues(alpha: 0.82),
      );
    }
  }

  void _paintSausage(Canvas canvas, double s) {
    canvas.save();
    canvas.rotate(-0.14);
    final rect = Rect.fromCenter(
      center: Offset.zero,
      width: 25 * s,
      height: 6.4 * s,
    );
    canvas.drawRRect(
      RRect.fromRectAndRadius(rect, Radius.circular(3.2 * s)),
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFFD87745), Color(0xFF9E3D1D), Color(0xFF66200D)],
        ).createShader(rect),
    );
    for (var i = 0; i < 4; i++) {
      canvas.drawLine(
        Offset(-8 * s + i * 5 * s, -2.5 * s),
        Offset(-6 * s + i * 5 * s, 2.5 * s),
        Paint()
          ..color = const Color(0xFF491509).withValues(alpha: 0.55)
          ..strokeWidth = s * 0.45,
      );
    }
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(-7 * s, -1.8 * s),
        width: 8 * s,
        height: 1.3 * s,
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.24),
    );
    canvas.restore();
  }

  void _paintMozzarella(Canvas canvas, double s) {
    final path = Path()
      ..moveTo(-10 * s, 1 * s)
      ..cubicTo(-9 * s, -4 * s, -4 * s, -4.8 * s, 0, -4.5 * s)
      ..cubicTo(4 * s, -5 * s, 9 * s, -3 * s, 10 * s, 1 * s)
      ..cubicTo(11 * s, 3.2 * s, 8 * s, 4.6 * s, 6 * s, 3.4 * s)
      ..cubicTo(4 * s, 5.6 * s, 2 * s, 5.6 * s, 0.8 * s, 3.2 * s)
      ..cubicTo(-1.4 * s, 5.8 * s, -3.2 * s, 5.5 * s, -4 * s, 3 * s)
      ..cubicTo(-7 * s, 5 * s, -10.5 * s, 3.2 * s, -10 * s, 1 * s)
      ..close();
    canvas.drawPath(
      path,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFFFF4C6), Color(0xFFF8DB8B), Color(0xFFE0B04B)],
        ).createShader(Rect.fromLTWH(-11 * s, -6 * s, 22 * s, 12 * s)),
    );
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = s * 0.32
        ..color = const Color(0xFFC8942E).withValues(alpha: 0.5),
    );
  }

  void _paintSauce(Canvas canvas, double s) {
    final reveal = _t;
    final color = spec.id.contains('sambal')
        ? const Color(0xFFB52F1E)
        : const Color(0xFFF0D7A4);
    final path = Path()..moveTo(-12 * s, -2 * s);
    for (var i = 0; i < 6; i++) {
      path.relativeQuadraticBezierTo(
        2.2 * s,
        (i.isEven ? 4.6 : -4.2) * s,
        4.2 * s,
        0.2 * s,
      );
    }
    final metric = path.computeMetrics().first;
    final visible = metric.extractPath(0, metric.length * reveal);
    canvas.drawPath(
      visible,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = s * 0.85
        ..strokeCap = StrokeCap.round
        ..color = color,
    );
    if (reveal > 0.85) {
      for (var i = 0; i < 3; i++) {
        canvas.drawCircle(
          Offset((i - 1) * 5 * s, 1.8 * s),
          s * 0.38,
          Paint()..color = color.withValues(alpha: 0.8),
        );
      }
    }
  }

  // -------------------------------------------------------- BEVERAGE

  void _paintCupLiquid(Canvas canvas, Size size, String visual) {
    final cup = VesselGeometry.cupRect(size);
    final clip = VesselGeometry.cupPath(size);
    final reveal = _t;
    final heightFactor = (spec.anchor.dy - 0.14).clamp(0.18, 0.76);
    final targetTop = cup.top + cup.height * heightFactor;
    final fillTop = cup.bottom + (targetTop - cup.bottom) * reveal;
    final colors = switch (visual) {
      'chocolateLiquid' => const [
        Color(0xFF8A4C2B),
        Color(0xFF5C2D16),
        Color(0xFF3D1B0C),
      ],
      'milkLiquid' => const [
        Color(0xFFFFF8EC),
        Color(0xFFF2E2C8),
        Color(0xFFE0C7A3),
      ],
      'orangeLiquid' => const [
        Color(0xFFFFC35C),
        Color(0xFFF39A24),
        Color(0xFFE07C12),
      ],
      'honeyLiquid' => const [
        Color(0xFFFFD982),
        Color(0xFFE7A72F),
        Color(0xFFC28115),
      ],
      'yakultLiquid' => const [
        Color(0xFFFFF3EA),
        Color(0xFFF5DCCB),
        Color(0xFFE8C1A8),
      ],
      'dateLiquid' => const [
        Color(0xFFB8783E),
        Color(0xFF8A4E24),
        Color(0xFF603112),
      ],
      'syrup' => const [
        Color(0xFFE1B06D),
        Color(0xFFBE8341),
        Color(0xFF975E29),
      ],
      _ => const [Color(0xFFE8B56A), Color(0xFFC88B41), Color(0xFFA36528)],
    };
    canvas.save();
    canvas.clipPath(clip);
    final rect = Rect.fromLTRB(cup.left, fillTop, cup.right, cup.bottom);
    canvas.drawRect(
      rect,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: colors,
        ).createShader(rect),
    );
    final surface = Rect.fromCenter(
      center: Offset(cup.center.dx, fillTop),
      width: cup.width,
      height: cup.height * 0.075,
    );
    canvas.drawOval(
      surface,
      Paint()..color = colors.first.withValues(alpha: 0.95),
    );
    canvas.drawOval(
      surface,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1
        ..color = Colors.white.withValues(alpha: 0.3),
    );
    // Gelembung kecil di dalam cairan.
    final random = math.Random(spec.id.hashCode);
    for (var i = 0; i < 6; i++) {
      final bubble = Offset(
        cup.left + cup.width * (0.2 + random.nextDouble() * 0.6),
        fillTop + cup.height * (0.08 + random.nextDouble() * 0.42),
      );
      if (bubble.dy > cup.bottom) continue;
      canvas.drawCircle(
        bubble,
        size.shortestSide * 0.003,
        Paint()..color = Colors.white.withValues(alpha: 0.18),
      );
    }
    canvas.restore();
    if (!visual.startsWith('milk') && progress < 0.98) {
      final stream = Rect.fromLTRB(
        cup.center.dx - size.width * 0.006,
        cup.top - size.height * 0.12,
        cup.center.dx + size.width * 0.006,
        fillTop + 2,
      );
      canvas.drawRRect(
        RRect.fromRectAndRadius(stream, const Radius.circular(5)),
        Paint()
          ..shader = LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              colors.first.withValues(alpha: 0),
              colors.first.withValues(alpha: 0.9),
            ],
          ).createShader(stream),
      );
    }
  }

  void _paintCupLayer(Canvas canvas, Size size, String visual) {
    final cup = VesselGeometry.cupRect(size);
    final clip = VesselGeometry.cupPath(size);
    final reveal = _t;
    final isAvocado = visual == 'avocadoLayer';
    final top = cup.top + cup.height * (isAvocado ? 0.30 : 0.34);
    final height = cup.height * 0.16 * reveal;
    final rect = Rect.fromLTRB(cup.left, top, cup.right, top + height);
    canvas.save();
    canvas.clipPath(clip);
    canvas.drawRect(
      rect,
      Paint()
        ..shader = LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: isAvocado
              ? const [Color(0xFFB7CB77), Color(0xFF7E9A45), Color(0xFF5F7A2F)]
              : const [Color(0xFFF7E2A2), Color(0xFFE2C16A), Color(0xFFC79B3A)],
        ).createShader(rect),
    );
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(cup.center.dx, top),
        width: cup.width,
        height: cup.height * 0.06,
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.2),
    );
    canvas.restore();
  }

  void _paintIce(Canvas canvas, double s) {
    final random = math.Random(19);
    for (var i = 0; i < 4; i++) {
      canvas.save();
      final dx = (random.nextDouble() - 0.5) * 13 * s;
      final dy = (random.nextDouble() - 0.5) * 8 * s;
      canvas.translate(dx, dy);
      canvas.rotate((random.nextDouble() - 0.5) * 0.8);
      final rect = Rect.fromCenter(
        center: Offset.zero,
        width: (4.5 + random.nextDouble() * 2) * s,
        height: (4.5 + random.nextDouble() * 2) * s,
      );
      final path = Path()
        ..moveTo(rect.left + 1 * s, rect.top)
        ..lineTo(rect.right, rect.top + 0.6 * s)
        ..lineTo(rect.right - 0.6 * s, rect.bottom)
        ..lineTo(rect.left, rect.bottom - 0.8 * s)
        ..close();
      canvas.drawPath(
        path,
        Paint()
          ..shader = const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [Color(0xCCFFFFFF), Color(0x88DDEBF0), Color(0x447FA7B5)],
          ).createShader(rect),
      );
      canvas.drawPath(
        path,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 0.8
          ..color = Colors.white.withValues(alpha: 0.8),
      );
      canvas.drawLine(
        Offset(rect.left + 1.4 * s, rect.top + 1.2 * s),
        Offset(rect.center.dx, rect.center.dy),
        Paint()
          ..strokeWidth = 0.7
          ..color = Colors.white.withValues(alpha: 0.55),
      );
      canvas.restore();
    }
  }

  void _paintBoba(Canvas canvas, Size size, double s) {
    final random = math.Random(77);
    final cup = VesselGeometry.cupRect(size);
    final clip = VesselGeometry.cupPath(size);
    final reveal = _t;
    canvas.save();
    canvas.clipPath(clip);
    final count = (16 * reveal).round();
    for (var i = 0; i < count; i++) {
      final x = cup.center.dx + (random.nextDouble() - 0.5) * cup.width * 0.62;
      final y = cup.bottom - cup.height * (0.03 + random.nextDouble() * 0.14);
      final r = size.shortestSide * (0.008 + random.nextDouble() * 0.006);
      canvas.drawCircle(
        Offset(x, y),
        r,
        Paint()
          ..shader = const RadialGradient(
            center: Alignment(-0.35, -0.4),
            colors: [Color(0xFF6B432B), Color(0xFF3D2315), Color(0xFF25130A)],
          ).createShader(Rect.fromCircle(center: Offset(x, y), radius: r)),
      );
      canvas.drawCircle(
        Offset(x - r * 0.28, y - r * 0.32),
        r * 0.25,
        Paint()..color = Colors.white.withValues(alpha: 0.28),
      );
    }
    canvas.restore();
  }

  void _paintWhippedCream(Canvas canvas, Size size, double s) {
    final cup = VesselGeometry.cupRect(size);
    final reveal = _t;
    final baseY = cup.top + cup.height * 0.06;
    final cream = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: [Color(0xFFFFFFFF), Color(0xFFF9EDDB), Color(0xFFE8D4B8)],
      ).createShader(Rect.fromLTWH(-14 * s, -16 * s, 28 * s, 20 * s));
    final scale = 0.4 + 0.6 * reveal;
    canvas.save();
    canvas.translate(cup.center.dx, baseY);
    canvas.scale(scale);
    for (var i = 0; i < 4; i++) {
      final r = (7.5 - i * 1.1) * s;
      final y = -i * 2.6 * s;
      canvas.drawCircle(Offset(math.sin(i * 1.2) * 0.8 * s, y), r, cream);
    }
    canvas.drawOval(
      Rect.fromCenter(
        center: Offset(-s * 1.4, -7.2 * s),
        width: 4.5 * s,
        height: 1.6 * s,
      ),
      Paint()..color = Colors.white.withValues(alpha: 0.75),
    );
    canvas.restore();
  }

  void _paintFallback(Canvas canvas, Size size) {
    final radius = size.shortestSide * 0.035 * spec.scale;
    canvas.drawCircle(
      Offset.zero,
      radius,
      Paint()..color = AppColors.terracotta.withValues(alpha: 0.18),
    );
    final painter = TextPainter(
      text: TextSpan(
        text: spec.emoji,
        style: TextStyle(fontSize: radius * 1.25),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    painter.paint(canvas, Offset(-painter.width / 2, -painter.height / 2));
  }

  @override
  bool shouldRepaint(covariant IngredientPainter oldDelegate) =>
      oldDelegate.progress != progress ||
      oldDelegate.spec.id != spec.id ||
      oldDelegate.vesselKind != vesselKind;
}
