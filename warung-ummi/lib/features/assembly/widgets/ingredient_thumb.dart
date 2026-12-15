import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';
import '../domain/assembly_models.dart';
import 'ingredient_painter.dart';

/// Thumbnail bahan memakai painter yang sama dengan panggung utama, sehingga
/// daftar bahan benar-benar menampilkan visual bahan yang akan ditambahkan.
class IngredientThumb extends StatelessWidget {
  const IngredientThumb({
    super.key,
    required this.spec,
    this.size = 50,
    this.kind = AssemblyKind.food,
    this.vesselKind = VesselKind.plate,
  });

  final IngredientSpec spec;
  final double size;
  final AssemblyKind kind;
  final VesselKind vesselKind;

  @override
  Widget build(BuildContext context) {
    final thumbSpec = spec.copyWith(
      anchor: const Offset(0.5, 0.55),
      scale: 1.55,
    );
    final radius = size * 0.3;

    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(radius),
        boxShadow: [
          BoxShadow(
            color: AppColors.brown.withValues(alpha: 0.10),
            blurRadius: size * 0.16,
            offset: Offset(0, size * 0.05),
          ),
          BoxShadow(
            color: Colors.white.withValues(alpha: 0.6),
            blurRadius: 2,
            offset: const Offset(0, -1),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(radius),
        child: Stack(
          fit: StackFit.expand,
          children: [
            // Base gradient (warm, slightly deeper than before)
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                  colors: [Color(0xFFFFFCF6), Color(0xFFE9D6BE)],
                ),
              ),
            ),

            // Soft radial highlight (top-left "light source")
            const DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: Alignment(-0.45, -0.6),
                  radius: 0.95,
                  colors: [Color(0x33FFFFFF), Color(0x00FFFFFF)],
                  stops: [0.0, 1.0],
                ),
              ),
            ),

            // Plinth / cup silhouette behind the ingredient
            if (kind == AssemblyKind.beverage)
              CustomPaint(painter: _ThumbCupPainter())
            else
              Positioned(
                left: size * 0.1,
                right: size * 0.1,
                bottom: size * 0.1,
                child: Container(
                  height: size * 0.14,
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.65),
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: const Color(0x66C9AE8C)),
                    boxShadow: [
                      BoxShadow(
                        color: AppColors.brown.withValues(alpha: 0.08),
                        blurRadius: 4,
                        offset: const Offset(0, 1),
                      ),
                    ],
                  ),
                ),
              ),

            // Ingredient itself
            CustomPaint(
              painter: IngredientPainter(
                spec: thumbSpec,
                progress: 1,
                vesselKind: vesselKind,
                kind: kind,
              ),
            ),

            // Top gloss — subtle specular streak
            const IgnorePointer(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.center,
                    colors: [Color(0x1FFFFFFF), Color(0x00FFFFFF)],
                    stops: [0.0, 0.6],
                  ),
                ),
              ),
            ),

            // Bottom inner shadow for depth
            const IgnorePointer(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.bottomCenter,
                    end: Alignment.center,
                    colors: [Color(0x14000000), Color(0x00000000)],
                    stops: [0.0, 0.5],
                  ),
                ),
              ),
            ),

            // Crisp border on top of everything
            IgnorePointer(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(radius),
                  border: Border.all(
                    color: AppColors.border,
                    width: 0.8,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ThumbCupPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final rect = Rect.fromLTRB(
      size.width * 0.28,
      size.height * 0.12,
      size.width * 0.72,
      size.height * 0.9,
    );
    final path = Path()
      ..moveTo(rect.left, rect.top)
      ..lineTo(rect.right, rect.top)
      ..lineTo(rect.right - rect.width * 0.1, rect.bottom)
      ..lineTo(rect.left + rect.width * 0.1, rect.bottom)
      ..close();

    // Cup body
    canvas.drawPath(
      path,
      Paint()..color = Colors.white.withValues(alpha: 0.4),
    );

    // Inner top gloss (liquid surface)
    final surfaceRect = Rect.fromLTRB(
      rect.left + rect.width * 0.06,
      rect.top + rect.height * 0.02,
      rect.right - rect.width * 0.06,
      rect.top + rect.height * 0.16,
    );
    canvas.drawOval(
      surfaceRect,
      Paint()..color = Colors.white.withValues(alpha: 0.25),
    );

    // Rim
    canvas.drawPath(
      path,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1
        ..color = const Color(0x66A98D6D),
    );

    // Rim highlight
    canvas.drawLine(
      Offset(rect.left + rect.width * 0.12, rect.top + 1.2),
      Offset(rect.right - rect.width * 0.12, rect.top + 1.2),
      Paint()
        ..strokeWidth = 1.2
        ..color = Colors.white.withValues(alpha: 0.7),
    );
  }

  @override
  bool shouldRepaint(covariant _ThumbCupPainter oldDelegate) => false;
}