import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../../../core/theme/app_theme.dart';
import '../../../data/models.dart';
import '../domain/assembly_models.dart';
import '../widgets/assembly_stage.dart';
import 'three_js_bridge.dart';
import 'three_scene_config.dart';
import 'webview_support.dart';

/// Panggung 3D interaktif (Three.js) dengan fallback CustomPainter.
///
/// Di Android/iOS scene dirender di WebView. Di desktop, web, dan widget test
/// (atau bila WebGL gagal) otomatis memakai [AssemblyStage] lama sehingga
/// perilaku & test tetap stabil.
class ThreeJsStage extends StatefulWidget {
  const ThreeJsStage({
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
  State<ThreeJsStage> createState() => _ThreeJsStageState();
}

class _ThreeJsStageState extends State<ThreeJsStage>
    with WidgetsBindingObserver {
  ThreeJsBridge? _bridge;
  WebViewController? _controller;
  bool _failed = false;
  bool _ready = false;

  String? _sentProductId;
  String? _sentVesselKind;
  Set<String> _sentSelected = <String>{};
  bool? _sentFolded;
  int _sentReplay = 0;

  bool get _usesWebView => threeJsWebViewSupported && !_failed;

  @override
  void initState() {
    super.initState();
    if (!threeJsWebViewSupported) return;
    WidgetsBinding.instance.addObserver(this);
    _bridge = ThreeJsBridge(onEvent: _onEvent);
    try {
      _controller = _bridge!.createController();
    } catch (_) {
      _failed = true;
    }
  }

  @override
  void dispose() {
    if (threeJsWebViewSupported) {
      WidgetsBinding.instance.removeObserver(this);
    }
    _bridge?.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final bridge = _bridge;
    if (bridge == null) return;
    if (state == AppLifecycleState.resumed) {
      bridge.send(<String, dynamic>{'type': 'resume'});
    } else if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.inactive ||
        state == AppLifecycleState.detached) {
      bridge.send(<String, dynamic>{'type': 'pause'});
    }
  }

  void _onEvent(Map<String, dynamic> event) {
    if (!mounted) return;
    if (event['type'] == 'ready') {
      setState(() => _ready = true);
      _sendConfigure();
    } else if (event['type'] == 'error') {
      setState(() => _failed = true);
    }
  }

  ThreeSceneConfig _buildConfig() {
    return ThreeSceneConfig.fromAssembly(
      config: widget.config,
      serviceType: widget.serviceType,
      selectedIds: widget.selectedIds,
      folded: widget.folded,
    );
  }

  void _sendConfigure() {
    final bridge = _bridge;
    if (bridge == null) return;
    final config = _buildConfig();
    bridge.send(<String, dynamic>{
      'type': 'configure',
      'config': config.toJson(),
    });
    _sentProductId = config.productId;
    _sentVesselKind = config.vesselKind;
    _sentSelected = Set<String>.of(config.selected);
    _sentFolded = config.folded;
    _sentReplay = widget.replayToken;
  }

  @override
  void didUpdateWidget(covariant ThreeJsStage oldWidget) {
    super.didUpdateWidget(oldWidget);
    final bridge = _bridge;
    if (bridge == null || !_ready) return;

    final vessel = widget.config.vesselFor(widget.serviceType);
    final vesselChanged =
        widget.config.productId != _sentProductId ||
        vessel.kind.name != _sentVesselKind;
    if (vesselChanged) {
      _sendConfigure();
      return;
    }

    if (widget.replayToken != _sentReplay) {
      bridge.send(<String, dynamic>{'type': 'replay'});
      _sentReplay = widget.replayToken;
    }

    if (widget.folded != _sentFolded) {
      bridge.send(<String, dynamic>{
        'type': 'setFolded',
        'folded': widget.folded,
      });
      _sentFolded = widget.folded;
    }

    if (!_sameSet(widget.selectedIds, _sentSelected)) {
      final removed = _sentSelected.difference(widget.selectedIds);
      final added = widget.selectedIds.difference(_sentSelected);
      for (final id in removed) {
        bridge.send(<String, dynamic>{'type': 'deselect', 'id': id});
      }
      for (final id in added) {
        bridge.send(<String, dynamic>{'type': 'select', 'id': id});
      }
      _sentSelected = Set<String>.of(widget.selectedIds);
    }
  }

  bool _sameSet(Set<String> a, Set<String> b) =>
      a.length == b.length && a.containsAll(b);

  @override
  Widget build(BuildContext context) {
    final fallback = AssemblyStage(
      config: widget.config,
      serviceType: widget.serviceType,
      selectedIds: widget.selectedIds,
      folded: widget.folded,
      replayToken: widget.replayToken,
    );

    if (!_usesWebView || _controller == null) {
      return fallback;
    }

    return Stack(
      fit: StackFit.expand,
      children: [
        WebViewWidget(controller: _controller!),
        // Selama scene 3D belum siap, tampilkan panggung premium lama agar
        // tidak ada layar kosong/berkedip.
        if (!_ready) Positioned.fill(child: fallback),
        if (!_ready) const _SceneLoadingBadge(),
      ],
    );
  }
}

class _SceneLoadingBadge extends StatelessWidget {
  const _SceneLoadingBadge();

  @override
  Widget build(BuildContext context) {
    return Positioned(
      top: 12,
      left: 0,
      right: 0,
      child: IgnorePointer(
        child: Center(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              color: AppColors.espresso.withValues(alpha: 0.82),
              borderRadius: BorderRadius.circular(999),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                SizedBox(
                  width: 10,
                  height: 10,
                  child: CircularProgressIndicator(
                    strokeWidth: 1.6,
                    valueColor: AlwaysStoppedAnimation<Color>(
                      AppColors.cream,
                    ),
                  ),
                ),
                const SizedBox(width: 7),
                const Text(
                  'MENYIAPKAN 3D',
                  style: TextStyle(
                    fontSize: 8,
                    letterSpacing: 1,
                    fontWeight: FontWeight.w800,
                    color: AppColors.white,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
