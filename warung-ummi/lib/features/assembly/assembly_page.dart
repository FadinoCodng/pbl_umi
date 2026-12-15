import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme/app_theme.dart';
import '../../core/utils/extensions.dart';
import '../../core/utils/formatters.dart';
import '../../core/widgets/app_widgets.dart';
import '../../data/models.dart';
import '../../state/providers.dart';
import 'domain/assembly_catalog.dart';
import 'domain/assembly_models.dart';
import 'engine/assembly_engines.dart';
import 'engine/price_calculation_service.dart';
import 'state/assembly_providers.dart';
import 'three/three_js_stage.dart';
import 'widgets/ingredient_thumb.dart';

class AssemblyPage extends ConsumerStatefulWidget {
  const AssemblyPage({
    super.key,
    required this.productId,
    this.initialServiceType = ServiceType.takeaway,
    this.initialVariantId,
    this.initialQty = 1,
    this.initialNote = '',
  });

  final String productId;
  final ServiceType initialServiceType;
  final String? initialVariantId;
  final int initialQty;
  final String initialNote;

  @override
  ConsumerState<AssemblyPage> createState() => _AssemblyPageState();
}

class _AssemblyPageState extends ConsumerState<AssemblyPage>
    with TickerProviderStateMixin {
  late final TextEditingController _noteController;
  late final AnimationController _entrance;
  late int _qty;
  IngredientGroup? _groupFilter;
  bool _scheduledStart = false;
  bool _entrancePlayed = false;

  @override
  void initState() {
    super.initState();
    _qty = widget.initialQty.clamp(1, 99);
    _noteController = TextEditingController(text: widget.initialNote);
    _entrance = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 750),
    );
    WidgetsBinding.instance.addPostFrameCallback((_) => _start());
  }

  @override
  void didUpdateWidget(covariant AssemblyPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.productId != widget.productId) {
      _entrancePlayed = false;
      _entrance.reset();
      setState(() {
        _groupFilter = null;
        _qty = widget.initialQty.clamp(1, 99);
        if (widget.initialNote.isNotEmpty) {
          _noteController.text = widget.initialNote;
        }
      });
      WidgetsBinding.instance.addPostFrameCallback((_) => _start(force: true));
    }
  }

  void _start({bool force = false}) {
    if (!mounted) return;
    final product = ref
        .read(productsProvider)
        .where((item) => item.id == widget.productId)
        .firstOrNull;
    if (product == null) return;
    final category = ref
        .read(categoriesProvider)
        .where((item) => item.id == product.categoryId)
        .firstOrNull;
    final config = AssemblyCatalog.forProduct(product, category: category);
    final session = ref.read(assemblyProvider);
    if (!force &&
        session.isReady &&
        session.productId == product.id &&
        _scheduledStart) {
      return;
    }
    _scheduledStart = true;
    final requestedVariant = widget.initialVariantId;
    final variantId =
        product.variants.any((variant) => variant.id == requestedVariant)
        ? requestedVariant
        : product.variants.firstOrNull?.id;
    ref
        .read(assemblyProvider.notifier)
        .start(
          config: config,
          serviceType: widget.initialServiceType,
          variantId: variantId,
        );
  }

  @override
  void dispose() {
    _noteController.dispose();
    _entrance.dispose();
    super.dispose();
  }

  void _addToCart(
    Product product,
    AssemblyConfig config,
    AssemblySession session,
    ProductVariant? variant,
    int unitPrice,
    VesselSpec vessel,
  ) {
    final user = ref.read(authProvider);
    if (user == null || user.isGuest) {
      final target = Uri.encodeComponent('/assemble/${product.id}');
      showAppSnack(
        context,
        'Masuk dulu untuk menambahkan ke keranjang.',
        actionLabel: 'Masuk',
        onAction: () => context.push('/login?next=$target'),
      );
      return;
    }
    final names = config.sorted
        .where((ingredient) => session.selectedIds.contains(ingredient.id))
        .map((ingredient) => ingredient.name)
        .join(', ');
    final summary = '${session.serviceType.label} • ${vessel.label} • $names';
    ref
        .read(cartProvider.notifier)
        .addItem(
          product,
          variant: variant,
          qty: _qty,
          note: _noteController.text.trim(),
          unitPrice: unitPrice,
          customization: summary,
          serviceType: session.serviceType,
        );
    HapticFeedback.mediumImpact();
    showAppSnack(
      context,
      '${product.name} ${_qty}x masuk keranjang',
      actionLabel: 'Lihat',
      onAction: () => context.go('/cart'),
    );
  }

  Widget _fadeSlide({
    required Widget child,
    required double start,
    required double end,
    Offset from = const Offset(0, 0.08),
  }) {
    final animation = CurvedAnimation(
      parent: _entrance,
      curve: Interval(start, end, curve: Curves.easeOutCubic),
    );
    return FadeTransition(
      opacity: animation,
      child: SlideTransition(
        position: Tween<Offset>(begin: from, end: Offset.zero).animate(
          animation,
        ),
        child: child,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final product = ref
        .watch(productsProvider)
        .where((item) => item.id == widget.productId)
        .firstOrNull;
    final settings = ref.watch(settingsProvider);

    if (product == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('Racik Pesanan')),
        body: EmptyState(
          icon: Icons.no_food_outlined,
          title: 'Produk tidak ditemukan',
          message: 'Produk mungkin sudah dihapus oleh admin kedai.',
          actionLabel: 'Kembali ke menu',
          onAction: () => context.go('/menu'),
        ),
      );
    }

    final category = ref
        .watch(categoriesProvider)
        .where((item) => item.id == product.categoryId)
        .firstOrNull;
    final config = AssemblyCatalog.forProduct(product, category: category);
    final session = ref.watch(assemblyProvider);
    final ready = session.isReady && session.productId == product.id;

    if (!ready) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _start());
      return Scaffold(
        body: SafeArea(
          child: Column(
            children: [
              _AssemblyHeader(
                productName: product.name,
                price: product.price,
                onBack: () =>
                    context.canPop() ? context.pop() : context.go('/menu'),
              ),
              const Expanded(child: _StageLoader()),
            ],
          ),
        ),
      );
    }

    if (!_entrancePlayed) {
      _entrancePlayed = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _entrance.forward();
      });
    }

    final variant = product.variants
        .where((item) => item.id == session.variantId)
        .firstOrNull;
    final vessel = config.vesselFor(session.serviceType);
    final unitPrice = PriceCalculationService.unitPrice(
      product: product,
      variant: variant,
      config: config,
      selectedIds: session.selectedIds,
    );
    final selectedCount = session.selectedIds.length;
    final canOrder = product.available && settings.isOpen;
    final canFinish = selectedCount > 0;
    final packagingAvailable = vessel.kind.canFold || vessel.kind.canClose;

    return Scaffold(
      body: Stack(
        children: [
          const _AmbientBackdrop(),
          SafeArea(
            bottom: false,
            child: LayoutBuilder(
              builder: (context, constraints) {
                final wide = constraints.maxWidth >= 920;
                final stageHeight = wide
                    ? math.min(520.0, constraints.maxHeight * 0.72)
                    : math
                          .min(
                            constraints.maxHeight * 0.34,
                            constraints.maxWidth * 0.92,
                          )
                          .clamp(210.0, 390.0);

                final stage = RepaintBoundary(
                  child: _StageCard(
                    config: config,
                    session: session,
                    vessel: vessel,
                    selectedCount: selectedCount,
                    height: stageHeight,
                    onReplay: () =>
                        ref.read(assemblyProvider.notifier).replay(),
                    onFold: packagingAvailable && canFinish
                        ? () => ref
                              .read(assemblyProvider.notifier)
                              .setFolded(!session.folded)
                        : null,
                    foldLabel: session.folded
                        ? 'Buka Kemasan'
                        : vessel.kind.foldLabel,
                    packagingAvailable: packagingAvailable,
                  ),
                );

                final panel = _IngredientPanel(
                  product: product,
                  config: config,
                  session: session,
                  vessel: vessel,
                  groupFilter: _groupFilter,
                  noteController: _noteController,
                  qty: _qty,
                  onQtyChanged: (value) => setState(() => _qty = value),
                  onFilterChanged: (group) =>
                      setState(() => _groupFilter = group),
                  onVariantChanged: (id) =>
                      ref.read(assemblyProvider.notifier).setVariant(id),
                  onToggle: (id) =>
                      ref.read(assemblyProvider.notifier).toggle(id),
                  onReset: () {
                    ref.read(assemblyProvider.notifier).reset();
                    _noteController.clear();
                    setState(() => _qty = 1);
                  },
                  onReplay: () =>
                      ref.read(assemblyProvider.notifier).replay(),
                );

                return Column(
                  children: [
                    _AssemblyHeader(
                      productName: product.name,
                      price: unitPrice,
                      onBack: () =>
                          context.canPop() ? context.pop() : context.go('/menu'),
                    ),
                    _ServiceSelector(
                      selected: session.serviceType,
                      onChanged: (type) => ref
                          .read(assemblyProvider.notifier)
                          .setServiceType(type),
                    ),
                    Expanded(
                      child: wide
                          ? Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Expanded(
                                  flex: 6,
                                  child: Padding(
                                    padding: const EdgeInsets.fromLTRB(
                                      20,
                                      12,
                                      10,
                                      12,
                                    ),
                                    child: _fadeSlide(
                                      child: stage,
                                      start: 0.0,
                                      end: 0.6,
                                    ),
                                  ),
                                ),
                                Expanded(
                                  flex: 5,
                                  child: Padding(
                                    padding: const EdgeInsets.fromLTRB(
                                      10,
                                      12,
                                      20,
                                      0,
                                    ),
                                    child: _fadeSlide(
                                      child: panel,
                                      start: 0.15,
                                      end: 0.85,
                                      from: const Offset(0, 0.06),
                                    ),
                                  ),
                                ),
                              ],
                            )
                          : Column(
                              children: [
                                Padding(
                                  padding: const EdgeInsets.fromLTRB(
                                    16,
                                    10,
                                    16,
                                    6,
                                  ),
                                  child: _fadeSlide(
                                    child: stage,
                                    start: 0.0,
                                    end: 0.6,
                                  ),
                                ),
                                Expanded(
                                  child: _fadeSlide(
                                    child: panel,
                                    start: 0.15,
                                    end: 0.85,
                                    from: const Offset(0, 0.06),
                                  ),
                                ),
                              ],
                            ),
                    ),
                    _CartBar(
                      total: PriceCalculationService.lineTotal(
                        unitPrice: unitPrice,
                        qty: _qty,
                      ),
                      qty: _qty,
                      onQtyChanged: (value) => setState(() => _qty = value),
                      enabled: canOrder,
                      label: !product.available
                          ? 'Stok Habis'
                          : !settings.isOpen
                          ? 'Kedai Sedang Tutup'
                          : 'Tambahkan ke Keranjang',
                      onAdd: canOrder
                          ? () => _addToCart(
                              product,
                              config,
                              session,
                              variant,
                              unitPrice,
                              vessel,
                            )
                          : null,
                    ),
                  ],
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Ambient background (subtle gradient drift for "HD" feel)
// ---------------------------------------------------------------------------
class _AmbientBackdrop extends StatefulWidget {
  const _AmbientBackdrop();

  @override
  State<_AmbientBackdrop> createState() => _AmbientBackdropState();
}

class _AmbientBackdropState extends State<_AmbientBackdrop>
    with SingleTickerProviderStateMixin {
  late final AnimationController _drift;

  @override
  void initState() {
    super.initState();
    _drift = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 12),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    if (reduce) {
      _drift.stop();
      _drift.value = 0.5;
    } else if (!_drift.isAnimating) {
      _drift.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _drift.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Positioned.fill(
      child: IgnorePointer(
        child: AnimatedBuilder(
          animation: _drift,
          builder: (context, _) {
            final t = Curves.easeInOut.transform(_drift.value);
            return DecoratedBox(
              decoration: BoxDecoration(
                gradient: RadialGradient(
                  center: Alignment(-0.8 + 1.6 * t, -0.9 + 0.4 * t),
                  radius: 1.4,
                  colors: [
                    AppColors.terracottaSoft.withValues(alpha: 0.55),
                    AppColors.surface.withValues(alpha: 0.0),
                  ],
                  stops: const [0.0, 1.0],
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Reusable tap-scale feedback
// ---------------------------------------------------------------------------
class _TapScale extends StatefulWidget {
  const _TapScale({required this.child, this.scale = 0.95});

  final Widget child;
  final double scale;

  @override
  State<_TapScale> createState() => _TapScaleState();
}

class _TapScaleState extends State<_TapScale> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: (_) => setState(() => _pressed = true),
      onTapUp: (_) => setState(() => _pressed = false),
      onTapCancel: () => setState(() => _pressed = false),
      child: AnimatedScale(
        scale: _pressed ? widget.scale : 1.0,
        duration: const Duration(milliseconds: 110),
        curve: Curves.easeOut,
        child: widget.child,
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Loader
// ---------------------------------------------------------------------------
class _StageLoader extends StatefulWidget {
  const _StageLoader();

  @override
  State<_StageLoader> createState() => _StageLoaderState();
}

class _StageLoaderState extends State<_StageLoader>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    if (reduce) {
      _controller.stop();
    } else if (!_controller.isAnimating) {
      _controller.repeat();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          AnimatedBuilder(
            animation: _controller,
            builder: (context, _) {
              return Transform.rotate(
                angle: _controller.value * math.pi * 2,
                child: Container(
                  width: 56,
                  height: 56,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: SweepGradient(
                      colors: [
                        AppColors.terracotta.withValues(alpha: 0.0),
                        AppColors.terracotta,
                      ],
                    ),
                  ),
                  child: Center(
                    child: Container(
                      width: 40,
                      height: 40,
                      decoration: const BoxDecoration(
                        shape: BoxShape.circle,
                        color: AppColors.surface,
                      ),
                    ),
                  ),
                ),
              );
            },
          ),
          const SizedBox(height: 16),
          Text(
            'Menyiapkan panggung...',
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------
class _AssemblyHeader extends StatelessWidget {
  const _AssemblyHeader({
    required this.productName,
    required this.price,
    required this.onBack,
  });

  final String productName;
  final int price;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
      child: Row(
        children: [
          _TapScale(
            child: IconCircleButton(
              icon: Icons.arrow_back_rounded,
              size: 42,
              onTap: onBack,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'RACIK INTERAKTIF',
                  style: Theme.of(context).textTheme.labelSmall?.copyWith(
                    color: AppColors.terracotta,
                    letterSpacing: 1.4,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  productName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.titleLarge,
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          _PriceBadge(price: price),
        ],
      ),
    );
  }
}

class _PriceBadge extends StatelessWidget {
  const _PriceBadge({required this.price});

  final int price;

  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      key: ValueKey(price),
      tween: Tween(begin: 0.92, end: 1.0),
      duration: const Duration(milliseconds: 380),
      curve: Curves.easeOutBack,
      builder: (context, scale, child) =>
          Transform.scale(scale: scale, child: child),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.border),
          boxShadow: AppShadows.card,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text(
              'HARGA',
              style: Theme.of(context).textTheme.labelSmall?.copyWith(
                fontSize: 8.5,
                letterSpacing: 1.1,
              ),
            ),
            const SizedBox(height: 1),
            AnimatedRupiah(
              value: price,
              style: const TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w800,
                letterSpacing: -0.4,
                color: AppColors.terracottaDark,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Service selector
// ---------------------------------------------------------------------------
class _ServiceSelector extends StatelessWidget {
  const _ServiceSelector({required this.selected, required this.onChanged});

  final ServiceType selected;
  final ValueChanged<ServiceType> onChanged;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 6, 16, 0),
      child: Row(
        children: [
          for (final type in ServiceType.values) ...[
            Expanded(
              child: _ServicePill(
                type: type,
                selected: selected == type,
                onTap: () => onChanged(type),
              ),
            ),
            if (type != ServiceType.values.last) const SizedBox(width: 8),
          ],
        ],
      ),
    );
  }
}

class _ServicePill extends StatelessWidget {
  const _ServicePill({
    required this.type,
    required this.selected,
    required this.onTap,
  });

  final ServiceType type;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final icon = switch (type) {
      ServiceType.dineIn => Icons.restaurant_rounded,
      ServiceType.takeaway => Icons.shopping_bag_outlined,
      ServiceType.delivery => Icons.delivery_dining_outlined,
    };

    return _TapScale(
      scale: 0.94,
      child: TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: selected ? 1 : 0),
        duration: AppMotion.normal,
        curve: AppMotion.standard,
        builder: (context, t, child) {
          return Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              boxShadow: [
                BoxShadow(
                  color: AppColors.espresso.withValues(alpha: 0.30 * t),
                  blurRadius: 16 * t,
                  offset: Offset(0, 6 * t),
                ),
              ],
            ),
            child: child,
          );
        },
        child: Material(
          color: selected ? AppColors.espresso : AppColors.surface,
          borderRadius: BorderRadius.circular(16),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: AnimatedContainer(
              duration: AppMotion.normal,
              curve: AppMotion.standard,
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 10),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: selected ? AppColors.espresso : AppColors.border,
                ),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  AnimatedScale(
                    scale: selected ? 1.15 : 1.0,
                    duration: AppMotion.normal,
                    curve: Curves.easeOutBack,
                    child: Icon(
                      icon,
                      size: 16,
                      color: selected ? AppColors.gold : AppColors.terracotta,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Flexible(
                    child: AnimatedDefaultTextStyle(
                      duration: AppMotion.normal,
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w800,
                        color: selected ? AppColors.white : AppColors.brown,
                      ),
                      child: Text(
                        type.label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Stage card (float + ambient gradient inside)
// ---------------------------------------------------------------------------
class _StageCard extends StatefulWidget {
  const _StageCard({
    required this.config,
    required this.session,
    required this.vessel,
    required this.selectedCount,
    required this.height,
    required this.onReplay,
    required this.onFold,
    required this.foldLabel,
    required this.packagingAvailable,
  });

  final AssemblyConfig config;
  final AssemblySession session;
  final VesselSpec vessel;
  final int selectedCount;
  final double height;
  final VoidCallback onReplay;
  final VoidCallback? onFold;
  final String foldLabel;
  final bool packagingAvailable;

  @override
  State<_StageCard> createState() => _StageCardState();
}

class _StageCardState extends State<_StageCard>
    with SingleTickerProviderStateMixin {
  late final AnimationController _float;

  @override
  void initState() {
    super.initState();
    _float = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 6),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    if (reduce) {
      _float.stop();
      _float.value = 0.5;
    } else if (!_float.isAnimating) {
      _float.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _float.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final config = widget.config;
    final session = widget.session;
    final vessel = widget.vessel;

    final status = PackagingEngine(config).statusFor(
      vessel,
      folded: session.folded,
      selectedIds: session.selectedIds,
    );

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        AnimatedBuilder(
          animation: _float,
          builder: (context, child) {
            final t = Curves.easeInOut.transform(_float.value);
            return Transform.translate(
              offset: Offset(0, (t - 0.5) * 4),
              child: child,
            );
          },
          child: Container(
            height: widget.height,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(28),
              boxShadow: AppShadows.float,
              border: Border.all(
                color: Colors.white.withValues(alpha: 0.7),
              ),
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(28),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  // Ambient gradient inside stage
                  AnimatedBuilder(
                    animation: _float,
                    builder: (context, _) {
                      final t = Curves.easeInOut.transform(_float.value);
                      return DecoratedBox(
                        decoration: BoxDecoration(
                          gradient: RadialGradient(
                            center: Alignment(-0.6 + 1.2 * t, -0.4),
                            radius: 1.1,
                            colors: [
                              AppColors.terracottaSoft.withValues(alpha: 0.55),
                              AppColors.surface,
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                  ThreeJsStage(
                    config: config,
                    serviceType: session.serviceType,
                    selectedIds: session.selectedIds,
                    folded: session.folded,
                    replayToken: session.replayToken,
                  ),
                  Positioned(
                    left: 14,
                    top: 14,
                    child: _StageBadge(
                      icon: switch (vessel.kind) {
                        VesselKind.cup ||
                        VesselKind.liddedCup ||
                        VesselKind.sealedCup => Icons.local_cafe_outlined,
                        VesselKind.plate => Icons.restaurant_outlined,
                        VesselKind.bowl ||
                        VesselKind.takeawayBowl ||
                        VesselKind.sealedBowl => Icons.soup_kitchen_outlined,
                        _ => Icons.inventory_2_outlined,
                      },
                      label: vessel.label.toUpperCase(),
                    ),
                  ),
                  Positioned(
                    right: 14,
                    top: 14,
                    child: _LiveBadge(
                      active: widget.selectedCount > 0,
                      folded: session.folded,
                    ),
                  ),
                  Positioned(
                    left: 14,
                    right: 14,
                    bottom: 14,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 9,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.surface.withValues(alpha: 0.9),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: AppColors.border.withValues(alpha: 0.9),
                        ),
                      ),
                      child: Row(
                        children: [
                          AnimatedContainer(
                            duration: AppMotion.normal,
                            width: 6,
                            height: 6,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: widget.selectedCount == 0
                                  ? AppColors.muted
                                  : AppColors.terracotta,
                              boxShadow: widget.selectedCount == 0
                                  ? null
                                  : [
                                      BoxShadow(
                                        color: AppColors.terracotta.withValues(
                                          alpha: 0.6,
                                        ),
                                        blurRadius: 8,
                                        spreadRadius: 1,
                                      ),
                                    ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: AnimatedSwitcher(
                              duration: AppMotion.normal,
                              child: Text(
                                status,
                                key: ValueKey(status),
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 10.5,
                                  height: 1.35,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.brownSoft,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            _StageAction(
              icon: Icons.replay_rounded,
              label: 'Putar Ulang',
              onTap: widget.onReplay,
            ),
            const SizedBox(width: 8),
            if (widget.packagingAvailable)
              _StageAction(
                icon: session.folded
                    ? Icons.unfold_more_rounded
                    : Icons.unfold_less_rounded,
                label: widget.foldLabel,
                emphasized: true,
                onTap: widget.onFold,
              )
            else
              Expanded(
                child: Container(
                  height: 36,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: AppColors.surface.withValues(alpha: 0.6),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.border),
                  ),
                  child: Text(
                    'Disajikan langsung di ${vessel.label.toLowerCase()}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(
                      context,
                    ).textTheme.bodySmall?.copyWith(fontSize: 10.5),
                  ),
                ),
              ),
          ],
        ),
      ],
    );
  }
}

class _StageBadge extends StatelessWidget {
  const _StageBadge({required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
      decoration: BoxDecoration(
        color: AppColors.surface.withValues(alpha: 0.92),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: AppColors.border),
        boxShadow: [
          BoxShadow(
            color: AppColors.brown.withValues(alpha: 0.08),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: AppColors.terracotta),
          const SizedBox(width: 5),
          Text(
            label,
            style: const TextStyle(
              fontSize: 8.5,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.8,
              color: AppColors.brownSoft,
            ),
          ),
        ],
      ),
    );
  }
}

class _LiveBadge extends StatefulWidget {
  const _LiveBadge({required this.active, required this.folded});

  final bool active;
  final bool folded;

  @override
  State<_LiveBadge> createState() => _LiveBadgeState();
}

class _LiveBadgeState extends State<_LiveBadge>
    with SingleTickerProviderStateMixin {
  late final AnimationController _pulse;

  @override
  void initState() {
    super.initState();
    _pulse = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1200),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    if (reduce) {
      _pulse.stop();
      _pulse.value = 0.5;
    } else if (!_pulse.isAnimating) {
      _pulse.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final color = widget.folded
        ? AppColors.gold
        : widget.active
        ? AppColors.success
        : AppColors.muted;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
      decoration: BoxDecoration(
        color: AppColors.espresso.withValues(alpha: 0.92),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          AnimatedBuilder(
            animation: _pulse,
            builder: (context, _) {
              final t = widget.active && !widget.folded
                  ? Curves.easeInOut.transform(_pulse.value)
                  : 0.0;
              return Container(
                width: 5 + t * 2,
                height: 5 + t * 2,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: color,
                  boxShadow: [
                    if (t > 0)
                      BoxShadow(
                        color: color.withValues(alpha: 0.7 * t),
                        blurRadius: 8 * t,
                        spreadRadius: 2 * t,
                      ),
                  ],
                ),
              );
            },
          ),
          const SizedBox(width: 5),
          AnimatedSwitcher(
            duration: AppMotion.normal,
            child: Text(
              widget.folded ? 'PACKED' : 'LIVE',
              key: ValueKey(widget.folded),
              style: const TextStyle(
                fontSize: 8,
                letterSpacing: 1,
                fontWeight: FontWeight.w800,
                color: AppColors.white,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StageAction extends StatelessWidget {
  const _StageAction({
    required this.icon,
    required this.label,
    required this.onTap,
    this.emphasized = false,
  });

  final IconData icon;
  final String label;
  final VoidCallback? onTap;
  final bool emphasized;

  @override
  Widget build(BuildContext context) {
    final enabled = onTap != null;
    return Expanded(
      child: _TapScale(
        child: Material(
          color: emphasized && enabled
              ? AppColors.terracottaSoft
              : AppColors.surface.withValues(alpha: 0.8),
          borderRadius: BorderRadius.circular(12),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Container(
              height: 36,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: emphasized && enabled
                      ? AppColors.terracotta.withValues(alpha: 0.4)
                      : AppColors.border,
                ),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    icon,
                    size: 14,
                    color: enabled
                        ? (emphasized
                              ? AppColors.terracottaDark
                              : AppColors.brownSoft)
                        : AppColors.muted,
                  ),
                  const SizedBox(width: 5),
                  Flexible(
                    child: Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w800,
                        color: enabled
                            ? (emphasized
                                  ? AppColors.terracottaDark
                                  : AppColors.brownSoft)
                            : AppColors.muted,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Ingredient panel (now stateful with stagger animation)
// ---------------------------------------------------------------------------
class _IngredientPanel extends StatefulWidget {
  const _IngredientPanel({
    required this.product,
    required this.config,
    required this.session,
    required this.vessel,
    required this.groupFilter,
    required this.noteController,
    required this.qty,
    required this.onQtyChanged,
    required this.onFilterChanged,
    required this.onVariantChanged,
    required this.onToggle,
    required this.onReset,
    required this.onReplay,
  });

  final Product product;
  final AssemblyConfig config;
  final AssemblySession session;
  final VesselSpec vessel;
  final IngredientGroup? groupFilter;
  final TextEditingController noteController;
  final int qty;
  final ValueChanged<int> onQtyChanged;
  final ValueChanged<IngredientGroup?> onFilterChanged;
  final ValueChanged<String?> onVariantChanged;
  final ValueChanged<String> onToggle;
  final VoidCallback onReset;
  final VoidCallback onReplay;

  @override
  State<_IngredientPanel> createState() => _IngredientPanelState();
}

class _IngredientPanelState extends State<_IngredientPanel>
    with SingleTickerProviderStateMixin {
  late final AnimationController _stagger;

  @override
  void initState() {
    super.initState();
    _stagger = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    )..forward();
  }

  @override
  void didUpdateWidget(covariant _IngredientPanel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.groupFilter != widget.groupFilter) {
      _stagger.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _stagger.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final product = widget.product;
    final config = widget.config;
    final session = widget.session;
    final vessel = widget.vessel;
    final groupFilter = widget.groupFilter;

    final groups = <IngredientGroup>[];
    for (final ingredient in config.ingredients) {
      if (!groups.contains(ingredient.group)) groups.add(ingredient.group);
    }
    final ingredients = config.sorted
        .where((item) => groupFilter == null || item.group == groupFilter)
        .toList();
    final selectedCount = session.selectedIds.length;
    final includedId = config.variantIngredient(session.variantId);

    return Container(
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
        border: Border.all(color: AppColors.border),
        boxShadow: AppShadows.float,
      ),
      child: ListView(
        padding: EdgeInsets.zero,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 10, 4),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text(
                            'RACIK SENDIRI',
                            style: Theme.of(context).textTheme.labelSmall
                                ?.copyWith(
                                  color: AppColors.terracotta,
                                  letterSpacing: 1.3,
                                ),
                          ),
                          const SizedBox(width: 8),
                          AnimatedSwitcher(
                            duration: AppMotion.normal,
                            transitionBuilder: (child, animation) {
                              return ScaleTransition(
                                scale: CurvedAnimation(
                                  parent: animation,
                                  curve: Curves.easeOutBack,
                                ),
                                child: FadeTransition(
                                  opacity: animation,
                                  child: child,
                                ),
                              );
                            },
                            child: AppBadge(
                              key: ValueKey(selectedCount),
                              label: '$selectedCount bahan',
                              background: AppColors.beigeSoft,
                              foreground: AppColors.brownSoft,
                              compact: true,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 3),
                      Text(
                        config.heroHint,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(
                          context,
                        ).textTheme.bodySmall?.copyWith(fontSize: 10.5),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Reset racikan',
                  onPressed: widget.onReset,
                  icon: const Icon(Icons.restart_alt_rounded, size: 19),
                  color: AppColors.brownSoft,
                ),
              ],
            ),
          ),
          if (product.variants.isNotEmpty) ...[
            const SizedBox(height: 4),
            SizedBox(
              height: 36,
              child: ListView(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                children: [
                  for (final variant in product.variants) ...[
                    _VariantChip(
                      label: variant.priceDelta == 0
                          ? variant.name
                          : '${variant.name} +${rupiah(variant.priceDelta)}',
                      selected: session.variantId == variant.id,
                      onTap: () {
                        HapticFeedback.selectionClick();
                        widget.onVariantChanged(variant.id);
                      },
                    ),
                    const SizedBox(width: 7),
                  ],
                ],
              ),
            ),
          ],
          const SizedBox(height: 8),
          SizedBox(
            height: 34,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                _FilterChip(
                  label: 'Semua',
                  selected: groupFilter == null,
                  onTap: () => widget.onFilterChanged(null),
                ),
                for (final group in groups) ...[
                  const SizedBox(width: 7),
                  _FilterChip(
                    label: group.label,
                    selected: groupFilter == group,
                    onTap: () => widget.onFilterChanged(group),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 8),
          for (var i = 0; i < ingredients.length; i++)
            _StaggeredItem(
              controller: _stagger,
              index: i,
              total: ingredients.length,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 0, 12, 7),
                child: _IngredientTile(
                  spec: ingredients[i],
                  selected: session.selectedIds.contains(ingredients[i].id),
                  included: ingredients[i].id == includedId,
                  kind: config.kind,
                  vesselKind: vessel.kind,
                  onTap: () {
                    HapticFeedback.selectionClick();
                    widget.onToggle(ingredients[i].id);
                  },
                ),
              ),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 4, 12, 16),
            child: _QtyNoteCard(
              qty: widget.qty,
              onQtyChanged: widget.onQtyChanged,
              noteController: widget.noteController,
            ),
          ),
        ],
      ),
    );
  }
}

class _StaggeredItem extends StatelessWidget {
  const _StaggeredItem({
    required this.controller,
    required this.index,
    required this.total,
    required this.child,
  });

  final AnimationController controller;
  final int index;
  final int total;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final start = total <= 1 ? 0.0 : (index / (total + 1)).clamp(0.0, 0.6);
    final end = (start + 0.4).clamp(0.0, 1.0);
    return AnimatedBuilder(
      animation: controller,
      child: child,
      builder: (context, child) {
        final raw = ((controller.value - start) / (end - start)).clamp(0.0, 1.0);
        final t = Curves.easeOutCubic.transform(raw);
        return Opacity(
          opacity: t,
          child: Transform.translate(
            offset: Offset(0, (1 - t) * 14),
            child: child,
          ),
        );
      },
    );
  }
}

class _VariantChip extends StatelessWidget {
  const _VariantChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return _TapScale(
      scale: 0.93,
      child: GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: AppMotion.fast,
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          decoration: BoxDecoration(
            color: selected ? AppColors.espresso : AppColors.surface,
            borderRadius: BorderRadius.circular(999),
            border: Border.all(
              color: selected ? AppColors.espresso : AppColors.border,
            ),
            boxShadow: selected
                ? [
                    BoxShadow(
                      color: AppColors.espresso.withValues(alpha: 0.28),
                      blurRadius: 12,
                      offset: const Offset(0, 4),
                    ),
                  ]
                : null,
          ),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 10.5,
              fontWeight: FontWeight.w700,
              color: selected ? AppColors.white : AppColors.brownSoft,
            ),
          ),
        ),
      ),
    );
  }
}

class _FilterChip extends StatelessWidget {
  const _FilterChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return _TapScale(
      scale: 0.92,
      child: GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: AppMotion.fast,
          padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 7),
          decoration: BoxDecoration(
            color: selected ? AppColors.terracottaSoft : AppColors.surfaceAlt,
            borderRadius: BorderRadius.circular(999),
            border: Border.all(
              color: selected
                  ? AppColors.terracotta.withValues(alpha: 0.5)
                  : AppColors.border,
            ),
            boxShadow: selected
                ? [
                    BoxShadow(
                      color: AppColors.terracotta.withValues(alpha: 0.22),
                      blurRadius: 10,
                      offset: const Offset(0, 3),
                    ),
                  ]
                : null,
          ),
          child: Text(
            label,
            style: TextStyle(
              fontSize: 10,
              fontWeight: FontWeight.w800,
              color: selected ? AppColors.terracottaDark : AppColors.brownSoft,
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Ingredient tile (stateful: press scale + selected glow + spring check)
// ---------------------------------------------------------------------------
class _IngredientTile extends StatefulWidget {
  const _IngredientTile({
    required this.spec,
    required this.selected,
    required this.included,
    required this.kind,
    required this.vesselKind,
    required this.onTap,
  });

  final IngredientSpec spec;
  final bool selected;

  /// Bahan sudah termasuk dalam harga varian yang dipilih.
  final bool included;
  final AssemblyKind kind;
  final VesselKind vesselKind;
  final VoidCallback onTap;

  @override
  State<_IngredientTile> createState() => _IngredientTileState();
}

class _IngredientTileState extends State<_IngredientTile> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final spec = widget.spec;
    final selected = widget.selected;
    final included = widget.included;
    final locked = spec.required || included;

    return AnimatedScale(
      scale: _pressed ? 0.98 : 1.0,
      duration: const Duration(milliseconds: 130),
      curve: Curves.easeOut,
      child: TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: selected ? 1 : 0),
        duration: const Duration(milliseconds: 320),
        curve: Curves.easeOutCubic,
        builder: (context, glow, child) {
          return Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              boxShadow: [
                if (glow > 0)
                  BoxShadow(
                    color: AppColors.terracotta.withValues(alpha: 0.20 * glow),
                    blurRadius: 16 * glow,
                    spreadRadius: 1 * glow,
                    offset: Offset(0, 4 * glow),
                  ),
              ],
            ),
            child: child,
          );
        },
        child: Material(
          color: selected ? AppColors.terracottaSoft : AppColors.surface,
          borderRadius: BorderRadius.circular(18),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: widget.onTap,
            onHighlightChanged: (v) {
              if (_pressed != v) setState(() => _pressed = v);
            },
            child: AnimatedContainer(
              duration: AppMotion.fast,
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(18),
                border: Border.all(
                  color: selected
                      ? AppColors.terracotta.withValues(alpha: 0.5)
                      : AppColors.border,
                ),
              ),
              child: Row(
                children: [
                  IngredientThumb(
                    spec: spec,
                    size: 52,
                    kind: widget.kind,
                    vesselKind: widget.vesselKind,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Flexible(
                              child: Text(
                                spec.name,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w800,
                                  letterSpacing: -0.15,
                                  color: AppColors.brown,
                                ),
                              ),
                            ),
                            if (locked) ...[
                              const SizedBox(width: 5),
                              const Icon(
                                Icons.lock_outline_rounded,
                                size: 11,
                                color: AppColors.muted,
                              ),
                            ],
                          ],
                        ),
                        const SizedBox(height: 2),
                        Text(
                          spec.description.isNotEmpty
                              ? spec.description
                              : spec.group.label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: Theme.of(
                            context,
                          ).textTheme.bodySmall?.copyWith(fontSize: 9.8),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          included
                              ? 'Termasuk varian'
                              : spec.required || spec.price == 0
                              ? 'Termasuk'
                              : '+ ${rupiah(spec.price)}',
                          style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w800,
                            color:
                                included ||
                                    spec.price == 0 ||
                                    spec.required
                                ? AppColors.muted
                                : AppColors.terracottaDark,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 6),
                  AnimatedScale(
                    scale: (locked || selected) ? 1.0 : 0.94,
                    duration: const Duration(milliseconds: 280),
                    curve: Curves.easeOutBack,
                    child: AnimatedContainer(
                      duration: AppMotion.fast,
                      width: 30,
                      height: 30,
                      decoration: BoxDecoration(
                        color: locked
                            ? AppColors.beigeSoft
                            : selected
                            ? AppColors.terracotta
                            : AppColors.surfaceAlt,
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: selected
                              ? AppColors.terracotta
                              : AppColors.borderStrong,
                        ),
                        boxShadow: selected && !locked
                            ? [
                                BoxShadow(
                                  color: AppColors.terracotta.withValues(
                                    alpha: 0.4,
                                  ),
                                  blurRadius: 10,
                                  spreadRadius: 1,
                                ),
                              ]
                            : null,
                      ),
                      child: Icon(
                        locked
                            ? Icons.check_rounded
                            : selected
                            ? Icons.check_rounded
                            : Icons.add_rounded,
                        size: 16,
                        color: locked
                            ? AppColors.muted
                            : selected
                            ? AppColors.white
                            : AppColors.brownSoft,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Qty + note card
// ---------------------------------------------------------------------------
class _QtyNoteCard extends StatelessWidget {
  const _QtyNoteCard({
    required this.qty,
    required this.onQtyChanged,
    required this.noteController,
  });

  final int qty;
  final ValueChanged<int> onQtyChanged;
  final TextEditingController noteController;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.surfaceAlt,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Jumlah porsi',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                    color: AppColors.brown,
                  ),
                ),
              ),
              QuantityStepper(value: qty, onChanged: onQtyChanged),
            ],
          ),
          const SizedBox(height: 10),
          AppTextField(
            controller: noteController,
            hint: 'Catatan untuk kedai (opsional)',
            icon: Icons.edit_note_rounded,
            maxLines: 2,
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Bottom cart bar
// ---------------------------------------------------------------------------
class _CartBar extends StatelessWidget {
  const _CartBar({
    required this.total,
    required this.qty,
    required this.onQtyChanged,
    required this.enabled,
    required this.label,
    required this.onAdd,
  });

  final int total;
  final int qty;
  final ValueChanged<int> onQtyChanged;
  final bool enabled;
  final String label;
  final VoidCallback? onAdd;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.fromLTRB(
        16,
        10,
        16,
        10 + MediaQuery.paddingOf(context).bottom,
      ),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(top: BorderSide(color: AppColors.border)),
        boxShadow: [
          BoxShadow(
            color: Color(0x1424261F),
            blurRadius: 24,
            offset: Offset(0, -8),
          ),
        ],
      ),
      child: Row(
        children: [
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                'TOTAL • $qty PORSI',
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  fontSize: 8.5,
                  letterSpacing: 0.9,
                ),
              ),
              const SizedBox(height: 1),
              AnimatedRupiah(
                value: total,
                style: const TextStyle(
                  fontSize: 19,
                  fontWeight: FontWeight.w800,
                  letterSpacing: -0.5,
                  color: AppColors.brown,
                ),
              ),
            ],
          ),
          const SizedBox(width: 14),
          Expanded(
            child: _TapScale(
              child: AppButton(
                label: label,
                icon: Icons.shopping_bag_outlined,
                onPressed: onAdd,
              ),
            ),
          ),
        ],
      ),
    );
  }
}