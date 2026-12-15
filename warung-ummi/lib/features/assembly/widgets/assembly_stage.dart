import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';
import '../../../data/models.dart';
import '../domain/assembly_models.dart';
import 'ingredient_painter.dart';
import 'packaging_painter.dart';
import 'vessel_painter.dart';

/// Panggung utama yang menyusun wadah, bahan, dan animasi menjadi satu scene.
class AssemblyStage extends StatefulWidget {
  const AssemblyStage({
    super.key,
    required this.config,
    required this.serviceType,
    required this.selectedIds,
    required this.folded,
    this.replayToken = 0,
  });

  final AssemblyConfig config;
  final ServiceType serviceType;
  final Set<String> selectedIds;
  final bool folded;
  final int replayToken;

  @override
  State<AssemblyStage> createState() => _AssemblyStageState();
}

class _AssemblyStageState extends State<AssemblyStage>
    with TickerProviderStateMixin {
  late final AnimationController _idle;
  late final AnimationController _fold;
  final Map<String, AnimationController> _controllers = {};
  bool _reduceMotion = false;
  bool _started = false;

  @override
  void initState() {
    super.initState();
    _idle = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 9),
    );
    _fold = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 760),
      value: widget.folded ? 1 : 0,
    );
    for (final ingredient in widget.config.ingredients) {
      _controllers[ingredient.id] = AnimationController(
        vsync: this,
        duration: _durationFor(ingredient.motion),
      );
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _started = true;
      _syncSelection(initial: true);
    });
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    if (reduce != _reduceMotion) {
      _reduceMotion = reduce;
      if (reduce) {
        _idle.stop();
      } else if (!_idle.isAnimating) {
        _idle.repeat();
      }
    }
  }

  @override
  void didUpdateWidget(covariant AssemblyStage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.folded != widget.folded) {
      if (widget.folded) {
        _fold.forward();
      } else {
        _fold.reverse();
      }
    }
    if (oldWidget.replayToken != widget.replayToken && _started) {
      _replay();
    } else if (!_setsEqual(oldWidget.selectedIds, widget.selectedIds)) {
      _syncSelection();
    }
  }

  bool _setsEqual(Set<String> a, Set<String> b) =>
      a.length == b.length && a.containsAll(b);

  Duration _durationFor(IngredientMotion motion) {
    return switch (motion) {
      IngredientMotion.fall => const Duration(milliseconds: 760),
      IngredientMotion.pour => const Duration(milliseconds: 1150),
      IngredientMotion.place => const Duration(milliseconds: 640),
      IngredientMotion.layer => const Duration(milliseconds: 900),
      IngredientMotion.sprinkle => const Duration(milliseconds: 980),
      IngredientMotion.assembly => const Duration(milliseconds: 820),
      IngredientMotion.liquid => const Duration(milliseconds: 1450),
    };
  }

  void _syncSelection({bool initial = false}) {
    var index = 0;
    for (final ingredient in widget.config.sorted) {
      final controller = _controllers[ingredient.id];
      if (controller == null) continue;
      final selected = widget.selectedIds.contains(ingredient.id);
      if (selected) {
        if (controller.value >= 0.999) continue;
        if (_reduceMotion) {
          controller.value = 1;
        } else if (initial) {
          final delay = Duration(milliseconds: 120 + index * 90);
          index++;
          Future<void>.delayed(delay, () {
            if (mounted && widget.selectedIds.contains(ingredient.id)) {
              controller.forward(from: 0);
            }
          });
        } else {
          controller.forward(from: 0);
        }
      } else if (!_reduceMotion && controller.value > 0) {
        controller.reverse();
      } else {
        controller.value = 0;
      }
    }
  }

  void _replay() {
    for (final ingredient in widget.config.ingredients) {
      _controllers[ingredient.id]?.value = 0;
    }
    _syncSelection(initial: true);
  }

  @override
  void dispose() {
    _idle.dispose();
    _fold.dispose();
    for (final controller in _controllers.values) {
      controller.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final vessel = widget.config.vesselFor(widget.serviceType);
    final isDrink = widget.config.kind == AssemblyKind.beverage;
    final hasFood = widget.selectedIds.any((id) {
      final ingredient = widget.config.ingredientById(id);
      return ingredient != null && ingredient.group != IngredientGroup.drink;
    });

    return ClipRRect(
      borderRadius: BorderRadius.circular(28),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final size = Size(constraints.maxWidth, constraints.maxHeight);
          return Stack(
            fit: StackFit.expand,
            children: [
              // 1. Backdrop
              RepaintBoundary(
                child: CustomPaint(
                  painter: StageBackdropPainter(isDrink: isDrink),
                ),
              ),

              // 2. Ambient floating dust (depth cue, very subtle)
              if (!_reduceMotion)
                RepaintBoundary(
                  child: AnimatedBuilder(
                    animation: _idle,
                    builder: (context, _) => CustomPaint(
                      painter: _AmbientParticlesPainter(
                        progress: _idle.value,
                        isDrink: isDrink,
                      ),
                    ),
                  ),
                ),

              // 3. Vessel (with animated transition between vessel kinds)
              AnimatedSwitcher(
                duration: _reduceMotion
                    ? Duration.zero
                    : const Duration(milliseconds: 460),
                switchInCurve: Curves.easeOutCubic,
                switchOutCurve: Curves.easeInCubic,
                transitionBuilder: (child, animation) {
                  return FadeTransition(
                    opacity: animation,
                    child: ScaleTransition(
                      scale: Tween<double>(
                        begin: 0.94,
                        end: 1,
                      ).animate(animation),
                      child: child,
                    ),
                  );
                },
                child: RepaintBoundary(
                  key: ValueKey(vessel.kind),
                  child: CustomPaint(
                    painter: VesselPainter(
                      vessel: vessel,
                      kind: widget.config.kind,
                    ),
                  ),
                ),
              ),

              // 4. Success glow (all selected landed)
              RepaintBoundary(
                child: AnimatedBuilder(
                  animation: Listenable.merge(_controllers.values),
                  builder: (context, _) {
                    final complete = widget.selectedIds.isNotEmpty &&
                        widget.selectedIds.every((id) {
                          final c = _controllers[id];
                          return c != null && c.value >= 0.98;
                        });
                    return AnimatedOpacity(
                      opacity: complete && !_reduceMotion ? 1 : 0,
                      duration: const Duration(milliseconds: 700),
                      curve: Curves.easeOut,
                      child: IgnorePointer(
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            gradient: RadialGradient(
                              radius: 0.75,
                              colors: [
                                AppColors.gold.withValues(alpha: 0.10),
                                AppColors.gold.withValues(alpha: 0.00),
                              ],
                              stops: const [0.0, 1.0],
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),

              // 5. Ingredients (with landing sparkles)
              for (final ingredient in widget.config.sorted)
                _IngredientLayer(
                  key: ValueKey(ingredient.id),
                  spec: ingredient,
                  controller: _controllers[ingredient.id]!,
                  idle: _idle,
                  size: size,
                  vesselKind: vessel.kind,
                  kind: widget.config.kind,
                  reduceMotion: _reduceMotion,
                ),

              // 6. Steam (two layers, offset phases)
              if (hasFood && !widget.folded)
                IgnorePointer(
                  child: RepaintBoundary(
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        AnimatedBuilder(
                          animation: _idle,
                          builder: (context, _) => CustomPaint(
                            painter: SteamPainter(
                              progress: _idle.value,
                              intensity: _reduceMotion ? 0 : 1,
                            ),
                          ),
                        ),
                        if (!_reduceMotion)
                          Opacity(
                            opacity: 0.55,
                            child: AnimatedBuilder(
                              animation: _idle,
                              builder: (context, _) => CustomPaint(
                                painter: SteamPainter(
                                  progress: (_idle.value + 0.5) % 1.0,
                                  intensity: 0.7,
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                ),

              // 7. Packaging overlay
              IgnorePointer(
                child: AnimatedBuilder(
                  animation: _fold,
                  builder: (context, _) => CustomPaint(
                    painter: PackagingOverlayPainter(
                      vessel: vessel,
                      progress: _fold.value,
                      kind: widget.config.kind,
                    ),
                  ),
                ),
              ),

              // 8. Vignette
              IgnorePointer(
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: RadialGradient(
                      radius: 0.92,
                      colors: [
                        Colors.transparent,
                        AppColors.espresso.withValues(alpha: 0.06),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Per-ingredient layer (stateful so it can fire a landing sparkle)
// ---------------------------------------------------------------------------
class _IngredientLayer extends StatefulWidget {
  const _IngredientLayer({
    super.key,
    required this.spec,
    required this.controller,
    required this.idle,
    required this.size,
    required this.vesselKind,
    required this.kind,
    required this.reduceMotion,
  });

  final IngredientSpec spec;
  final AnimationController controller;
  final AnimationController idle;
  final Size size;
  final VesselKind vesselKind;
  final AssemblyKind kind;
  final bool reduceMotion;

  @override
  State<_IngredientLayer> createState() => _IngredientLayerState();
}

class _IngredientLayerState extends State<_IngredientLayer>
    with SingleTickerProviderStateMixin {
  late final AnimationController _sparkle;
  bool _landed = false;

  @override
  void initState() {
    super.initState();
    _sparkle = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    );
    _landed = widget.controller.value >= 0.98;
    widget.controller.addListener(_onControllerTick);
  }

  @override
  void dispose() {
    widget.controller.removeListener(_onControllerTick);
    _sparkle.dispose();
    super.dispose();
  }

  void _onControllerTick() {
    final v = widget.controller.value;
    if (!_landed && v >= 0.98) {
      _landed = true;
      if (!widget.reduceMotion) {
        _sparkle.forward(from: 0);
      }
    } else if (_landed && v < 0.4) {
      _landed = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final spec = widget.spec;
    final size = widget.size;

    return Stack(
      fit: StackFit.expand,
      children: [
        // Main ingredient animation
        IgnorePointer(
          child: AnimatedBuilder(
            animation: Listenable.merge([widget.controller, widget.idle]),
            builder: (context, _) {
              final raw = widget.controller.value;
              if (raw <= 0.0005) return const SizedBox.shrink();
              final t = Curves.easeOutCubic.transform(raw.clamp(0.0, 1.0));
              final idlePhase =
                  widget.idle.value * math.pi * 2 + spec.layer * 0.47;
              final idleAmount =
                  widget.reduceMotion || raw < 0.98 ? 0.0 : 1.0;

              var dx = 0.0;
              var dy = 0.0;
              var rotation = 0.0;
              var scaleX = 1.0;
              var scaleY = 1.0;

              switch (spec.motion) {
                case IngredientMotion.fall:
                  dy = -(1 - t) * size.height * 0.46;
                  rotation = (1 - t) * 0.28;
                  scaleX = 0.94 + 0.06 * t;
                  scaleY = 0.94 + 0.06 * t;
                case IngredientMotion.pour:
                  dx = -(1 - t) * size.width * 0.03;
                  dy = -(1 - t) * size.height * 0.09;
                  rotation = -(1 - t) * 0.18;
                case IngredientMotion.place:
                  final fromLeft = spec.anchor.dx < 0.5;
                  dx = (fromLeft ? -1 : 1) * (1 - t) * size.width * 0.16;
                  dy = -(1 - t) * size.height * 0.06;
                  rotation = (fromLeft ? -1 : 1) * (1 - t) * 0.24;
                  scaleX = 0.82 + 0.18 * t;
                  scaleY = 0.82 + 0.18 * t;
                case IngredientMotion.layer:
                  scaleY = 0.48 + 0.52 * t;
                  scaleX = 0.9 + 0.1 * t;
                  dy = (1 - t) * size.height * 0.02;
                case IngredientMotion.sprinkle:
                  dy = -(1 - t) * size.height * 0.13;
                  rotation = (1 - t) * 0.14;
                case IngredientMotion.assembly:
                  dy = -(1 - t) * size.height * 0.32;
                  rotation = (1 - t) * 0.2;
                  scaleX = 0.72 + 0.28 * t;
                  scaleY = 0.72 + 0.28 * t;
                case IngredientMotion.liquid:
                  scaleX = 1;
                  scaleY = 1;
              }

              if (idleAmount > 0) {
                dy += math.sin(idlePhase) * 1.2 * idleAmount;
                rotation +=
                    math.sin(idlePhase * 0.8) * 0.007 * idleAmount;
              }

              final alignment = Alignment(
                spec.anchor.dx * 2 - 1,
                spec.anchor.dy * 2 - 1,
              );
              final opacity = spec.motion == IngredientMotion.liquid
                  ? (raw * 2).clamp(0.0, 1.0)
                  : (raw * 2.4).clamp(0.0, 1.0);

              return Opacity(
                opacity: opacity,
                child: Transform.translate(
                  offset: Offset(dx, dy),
                  child: Transform.rotate(
                    angle: rotation,
                    alignment: alignment,
                    child: Transform.scale(
                      scaleX: scaleX,
                      scaleY: scaleY,
                      alignment: alignment,
                      child: CustomPaint(
                        painter: IngredientPainter(
                          spec: spec,
                          progress: raw,
                          vesselKind: widget.vesselKind,
                          kind: widget.kind,
                        ),
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
        ),

        // Landing sparkle burst (anchored at spec.anchor)
        if (!widget.reduceMotion)
          Positioned(
            left: spec.anchor.dx * size.width - _sparkleExtent,
            top: spec.anchor.dy * size.height - _sparkleExtent,
            width: _sparkleExtent * 2,
            height: _sparkleExtent * 2,
            child: IgnorePointer(
              child: AnimatedBuilder(
                animation: _sparkle,
                builder: (context, _) {
                  if (_sparkle.value <= 0 || _sparkle.value >= 1) {
                    return const SizedBox.shrink();
                  }
                  return CustomPaint(
                    painter: _SparklePainter(
                      progress: _sparkle.value,
                      seed: spec.id.hashCode,
                    ),
                  );
                },
              ),
            ),
          ),
      ],
    );
  }

  static const double _sparkleExtent = 44;
}

// ---------------------------------------------------------------------------
// Sparkle burst painter — ring + radiating dots + central flash
// ---------------------------------------------------------------------------
class _SparklePainter extends CustomPainter {
  _SparklePainter({required this.progress, required this.seed});

  final double progress;
  final int seed;

  @override
  void paint(Canvas canvas, Size size) {
    if (progress <= 0 || progress >= 1) return;

    final center = size.center(Offset.zero);
    final t = Curves.easeOutCubic.transform(progress);
    final fade = (1 - progress).clamp(0.0, 1.0);
    final rand = math.Random(seed);
    final maxDist = size.width * 0.42;

    // Expanding impact ring
    final ringRadius = size.width * 0.10 + t * maxDist * 0.75;
    canvas.drawCircle(
      center,
      ringRadius,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.4 * (1 - t)
        ..color = AppColors.gold.withValues(alpha: fade * 0.65),
    );

    // Radiating sparks
    const count = 9;
    for (int i = 0; i < count; i++) {
      final angle = (i / count) * math.pi * 2 + rand.nextDouble() * 0.5;
      final dist = maxDist * t * (0.65 + rand.nextDouble() * 0.35);
      final pos = center + Offset(math.cos(angle), math.sin(angle)) * dist;
      final r = (2.0 + rand.nextDouble() * 1.8) * (1 - t * 0.75);
      if (r <= 0) continue;
      canvas.drawCircle(
        pos,
        r,
        Paint()..color = AppColors.gold.withValues(alpha: fade * 0.9),
      );
    }

    // Central flash
    canvas.drawCircle(
      center,
      3.5 * (1 - t) + 1,
      Paint()
        ..color = Colors.white.withValues(alpha: fade * 0.85)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 2),
    );
  }

  @override
  bool shouldRepaint(covariant _SparklePainter old) =>
      old.progress != progress || old.seed != seed;
}

// ---------------------------------------------------------------------------
// Ambient floating dust — adds depth to the scene
// ---------------------------------------------------------------------------
class _AmbientParticlesPainter extends CustomPainter {
  _AmbientParticlesPainter({required this.progress, required this.isDrink});

  final double progress;
  final bool isDrink;

  static final List<_DustParticle> _particles = _buildParticles();

  static List<_DustParticle> _buildParticles() {
    final rand = math.Random(9113);
    return List.generate(16, (i) {
      return _DustParticle(
        baseX: rand.nextDouble(),
        baseY: rand.nextDouble(),
        speed: 0.20 + rand.nextDouble() * 0.55,
        phase: rand.nextDouble() * math.pi * 2,
        drift: 0.010 + rand.nextDouble() * 0.020,
        radius: 0.9 + rand.nextDouble() * 1.6,
        opacity: 0.15 + rand.nextDouble() * 0.30,
      );
    });
  }

  @override
  void paint(Canvas canvas, Size size) {
    final tint = isDrink
        ? Colors.white.withValues(alpha: 0.5)
        : AppColors.gold;

    for (final p in _particles) {
      final y = (p.baseY + progress * p.speed) % 1.0;
      final driftX = math.sin(p.phase + progress * math.pi * 2) * p.drift;
      final x = (p.baseX + driftX).clamp(0.0, 1.0);
      // Fade near top/bottom for soft entrance/exit
      final edgeFade = (y < 0.15)
          ? y / 0.15
          : (y > 0.85 ? (1 - y) / 0.15 : 1.0);
      final alpha = p.opacity * edgeFade;
      if (alpha <= 0.005) continue;

      canvas.drawCircle(
        Offset(x * size.width, y * size.height),
        p.radius,
        Paint()..color = tint.withValues(alpha: alpha),
      );
    }
  }

  @override
  bool shouldRepaint(covariant _AmbientParticlesPainter old) =>
      old.progress != progress || old.isDrink != isDrink;
}

class _DustParticle {
  const _DustParticle({
    required this.baseX,
    required this.baseY,
    required this.speed,
    required this.phase,
    required this.drift,
    required this.radius,
    required this.opacity,
  });

  final double baseX;
  final double baseY;
  final double speed;
  final double phase;
  final double drift;
  final double radius;
  final double opacity;
}