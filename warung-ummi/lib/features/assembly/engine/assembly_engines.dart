import '../domain/assembly_models.dart';

/// Menentukan urutan animasi bahan makanan berdasarkan layer dan status pilih.
class FoodAssemblyEngine {
  const FoodAssemblyEngine(this.config);

  final AssemblyConfig config;

  List<IngredientSpec> sequence(Set<String> selectedIds) {
    return config.sorted
        .where(
          (ingredient) =>
              selectedIds.contains(ingredient.id) &&
              ingredient.group != IngredientGroup.drink,
        )
        .toList();
  }

  String describe(Set<String> selectedIds) {
    final count = sequence(selectedIds).length;
    if (count == 0) return 'Wadah masih kosong';
    if (count == 1) return 'Bahan pertama sedang ditata';
    return '$count bahan tersusun di wadah';
  }
}

/// Menentukan urutan lapisan minuman: es, cairan, topping, lalu krim.
class BeverageAssemblyEngine {
  const BeverageAssemblyEngine(this.config);

  final AssemblyConfig config;

  List<IngredientSpec> sequence(Set<String> selectedIds) {
    final items = config.ingredients
        .where((ingredient) => selectedIds.contains(ingredient.id))
        .toList();
    int rank(IngredientSpec item) => switch (item.motion) {
      IngredientMotion.fall => 0,
      IngredientMotion.pour || IngredientMotion.liquid => 1,
      IngredientMotion.layer => 2,
      IngredientMotion.sprinkle => 3,
      IngredientMotion.place || IngredientMotion.assembly => 4,
    };
    items.sort((a, b) {
      final byRank = rank(a).compareTo(rank(b));
      if (byRank != 0) return byRank;
      return a.layer.compareTo(b.layer);
    });
    return items;
  }

  String describe(Set<String> selectedIds) {
    final count = sequence(selectedIds).length;
    if (count == 0) return 'Gelas masih kosong';
    return '$count lapisan sudah dituang';
  }
}

/// Mengatur transisi wadah dan status pelipatan/penutupan kemasan.
class PackagingEngine {
  const PackagingEngine(this.config);

  final AssemblyConfig config;

  bool canFinish(Set<String> selectedIds) {
    return config.ingredients.any(
      (ingredient) =>
          selectedIds.contains(ingredient.id) &&
          ingredient.group != IngredientGroup.cream &&
          ingredient.group != IngredientGroup.ice,
    );
  }

  String statusFor(
    VesselSpec vessel, {
    required bool folded,
    required Set<String> selectedIds,
  }) {
    if (folded) {
      return vessel.kind.isDrink
          ? 'Tutup dan segel terpasang • siap diantar'
          : 'Kemasan tertutup • siap dibawa';
    }
    if (selectedIds.isEmpty) {
      return '${vessel.label} kosong • pilih bahan untuk mulai meracik';
    }
    if (vessel.kind.isDrink) {
      return '${vessel.label} • ${selectedIds.length} lapisan tersusun';
    }
    return '${vessel.label} • ${selectedIds.length} bahan tersusun';
  }
}
