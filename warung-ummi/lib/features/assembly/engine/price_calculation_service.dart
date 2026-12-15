import '../../../data/models.dart';
import '../domain/assembly_models.dart';

/// Satu sumber kebenaran untuk harga dasar, varian, dan bahan tambahan.
class PriceCalculationService {
  const PriceCalculationService._();

  /// [includedId] adalah bahan yang sudah tercakup dalam harga varian, sehingga
  /// tidak boleh ditagih dua kali saat varian dipilih.
  static int ingredientsTotal(
    AssemblyConfig config,
    Set<String> selectedIds, {
    String? includedId,
  }) {
    var total = 0;
    for (final ingredient in config.ingredients) {
      if (ingredient.id == includedId) continue;
      if (selectedIds.contains(ingredient.id)) total += ingredient.price;
    }
    return total;
  }

  static int unitPrice({
    required Product product,
    ProductVariant? variant,
    required AssemblyConfig config,
    required Set<String> selectedIds,
  }) {
    final includedId = config.variantIngredient(variant?.id);
    return product.price +
        (variant?.priceDelta ?? 0) +
        ingredientsTotal(config, selectedIds, includedId: includedId);
  }

  static int lineTotal({required int unitPrice, required int qty}) =>
      unitPrice * qty;
}
