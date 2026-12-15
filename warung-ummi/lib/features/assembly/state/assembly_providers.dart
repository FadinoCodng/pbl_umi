import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../data/models.dart';
import '../domain/assembly_models.dart';

class AssemblySession {
  const AssemblySession({
    this.productId = '',
    this.serviceType = ServiceType.takeaway,
    this.variantId,
    this.selectedIds = const <String>{},
    this.folded = false,
    this.replayToken = 0,
  });

  final String productId;
  final ServiceType serviceType;
  final String? variantId;
  final Set<String> selectedIds;
  final bool folded;
  final int replayToken;

  bool get isReady => productId.isNotEmpty;

  bool isSelected(String id) => selectedIds.contains(id);

  AssemblySession copyWith({
    String? productId,
    ServiceType? serviceType,
    String? variantId,
    Set<String>? selectedIds,
    bool? folded,
    int? replayToken,
    bool clearVariant = false,
  }) {
    return AssemblySession(
      productId: productId ?? this.productId,
      serviceType: serviceType ?? this.serviceType,
      variantId: clearVariant ? null : (variantId ?? this.variantId),
      selectedIds: selectedIds ?? this.selectedIds,
      folded: folded ?? this.folded,
      replayToken: replayToken ?? this.replayToken,
    );
  }
}

final assemblyProvider =
    NotifierProvider<IngredientSelectionController, AssemblySession>(
      IngredientSelectionController.new,
    );

/// Nama kontrak kustomisasi produk yang dipakai halaman perakitan.
final productCustomizationProvider = assemblyProvider;

/// Mengatur pilihan bahan, varian, layanan, dan status kemasan untuk sesi
/// perakitan yang sedang aktif.
class IngredientSelectionController extends Notifier<AssemblySession> {
  AssemblyConfig? _config;

  AssemblyConfig? get config => _config;

  @override
  AssemblySession build() => const AssemblySession();

  void start({
    required AssemblyConfig config,
    required ServiceType serviceType,
    String? variantId,
  }) {
    _config = config;
    state = AssemblySession(
      productId: config.productId,
      serviceType: serviceType,
      variantId: variantId,
      selectedIds: config.defaultSelection(variantId: variantId),
    );
  }

  void toggle(String ingredientId) {
    final config = _config;
    if (config == null) return;
    final ingredient = config.ingredientById(ingredientId);
    if (ingredient == null || ingredient.required) return;
    // Bahan yang sudah termasuk dalam harga varian tidak dapat dilepas tanpa
    // mengganti varian, agar nominal yang dibayar tetap sesuai racikan.
    if (ingredientId == config.variantIngredient(state.variantId)) return;
    final next = {...state.selectedIds};
    if (!next.remove(ingredientId)) next.add(ingredientId);
    state = state.copyWith(selectedIds: next, folded: false);
  }

  void setServiceType(ServiceType serviceType) {
    if (state.serviceType == serviceType) return;
    state = state.copyWith(serviceType: serviceType, folded: false);
  }

  void setVariant(String? variantId) {
    final config = _config;
    if (config == null) return;
    if (state.variantId == variantId) return;
    final next = {...state.selectedIds};
    final previous = config.variantIngredient(state.variantId);
    final replacement = config.variantIngredient(variantId);
    if (previous != null) next.remove(previous);
    if (replacement != null) next.add(replacement);
    state = state.copyWith(
      variantId: variantId,
      clearVariant: variantId == null,
      selectedIds: next,
      folded: false,
    );
  }

  void setFolded(bool folded) {
    state = state.copyWith(folded: folded);
  }

  void replay() {
    state = state.copyWith(replayToken: state.replayToken + 1);
  }

  void reset() {
    final config = _config;
    if (config == null) return;
    state = state.copyWith(
      selectedIds: config.defaultSelection(variantId: state.variantId),
      folded: false,
      replayToken: state.replayToken + 1,
    );
  }
}
