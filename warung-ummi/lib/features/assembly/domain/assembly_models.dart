import 'dart:ui';

import '../../../data/models.dart';

/// Jenis pengalaman perakitan yang dipakai oleh [FoodAssemblyEngine] dan
/// [BeverageAssemblyEngine].
enum AssemblyKind { food, beverage }

/// Wadah awal yang berbeda untuk setiap metode pesanan.
///
/// Dine-in memakai piring/mangkuk, takeaway memakai kemasan lipat, dan
/// delivery memakai kemasan tertutup yang aman untuk pengantaran.
enum VesselKind {
  plate,
  ricePaper,
  bananaLeaf,
  burgerWrapper,
  kebabPaper,
  sandwichPaper,
  snackSleeve,
  bowl,
  takeawayBowl,
  sealedBowl,
  burgerBox,
  foodBox,
  cup,
  liddedCup,
  sealedCup,
}

extension VesselKindX on VesselKind {
  bool get isDrink => switch (this) {
    VesselKind.cup || VesselKind.liddedCup || VesselKind.sealedCup => true,
    _ => false,
  };

  bool get canFold => switch (this) {
    VesselKind.ricePaper ||
    VesselKind.bananaLeaf ||
    VesselKind.burgerWrapper ||
    VesselKind.kebabPaper ||
    VesselKind.sandwichPaper ||
    VesselKind.snackSleeve => true,
    _ => false,
  };

  bool get canClose => switch (this) {
    VesselKind.takeawayBowl ||
    VesselKind.sealedBowl ||
    VesselKind.burgerBox ||
    VesselKind.foodBox ||
    VesselKind.liddedCup ||
    VesselKind.sealedCup => true,
    _ => false,
  };

  String get foldLabel => switch (this) {
    VesselKind.ricePaper || VesselKind.bananaLeaf => 'Lipat Bungkus',
    VesselKind.burgerWrapper ||
    VesselKind.kebabPaper ||
    VesselKind.sandwichPaper ||
    VesselKind.snackSleeve => 'Lipat Kemasan',
    VesselKind.liddedCup || VesselKind.sealedCup => 'Tutup Gelas',
    _ => 'Tutup Kemasan',
  };
}

/// Karakter gerak setiap bahan. Tidak ada bahan yang hanya memudar.
enum IngredientMotion { fall, pour, place, layer, sprinkle, assembly, liquid }

enum IngredientGroup {
  base,
  protein,
  topping,
  vegetable,
  sauce,
  drink,
  ice,
  cream,
}

extension IngredientGroupX on IngredientGroup {
  String get label => switch (this) {
    IngredientGroup.base => 'Dasar',
    IngredientGroup.protein => 'Protein',
    IngredientGroup.topping => 'Topping',
    IngredientGroup.vegetable => 'Sayuran',
    IngredientGroup.sauce => 'Saus',
    IngredientGroup.drink => 'Minuman',
    IngredientGroup.ice => 'Es',
    IngredientGroup.cream => 'Krim',
  };
}

class VesselSpec {
  const VesselSpec({
    required this.kind,
    required this.label,
    required this.subtitle,
  });

  final VesselKind kind;
  final String label;
  final String subtitle;
}

class IngredientSpec {
  const IngredientSpec({
    required this.id,
    required this.name,
    required this.emoji,
    required this.price,
    required this.group,
    required this.motion,
    required this.visual,
    required this.layer,
    required this.anchor,
    this.scale = 1,
    this.selectedByDefault = false,
    this.required = false,
    this.description = '',
  });

  final String id;
  final String name;

  /// Fallback visual yang selalu tersedia. Visual utama digambar oleh
  /// CustomPainter berdasarkan [visual].
  final String emoji;
  final int price;
  final IngredientGroup group;
  final IngredientMotion motion;
  final String visual;

  /// Urutan tumpukan. Nilai lebih besar digambar lebih atas.
  final int layer;

  /// Posisi akhir pada panggung (0..1, 0..1).
  final Offset anchor;
  final double scale;
  final bool selectedByDefault;

  /// Bahan struktural (mis. nasi atau roti) tidak dapat dihapus agar pesanan
  /// tetap valid. Bahan tambahan selalu dapat dihapus.
  final bool required;
  final String description;

  bool get isAddOn => price > 0;

  IngredientSpec copyWith({Offset? anchor, double? scale}) => IngredientSpec(
    id: id,
    name: name,
    emoji: emoji,
    price: price,
    group: group,
    motion: motion,
    visual: visual,
    layer: layer,
    anchor: anchor ?? this.anchor,
    scale: scale ?? this.scale,
    selectedByDefault: selectedByDefault,
    required: required,
    description: description,
  );
}

class AssemblyConfig {
  const AssemblyConfig({
    required this.productId,
    required this.kind,
    required this.vessels,
    required this.ingredients,
    this.variantIngredients = const {},
    this.heroHint = '',
  });

  final String productId;
  final AssemblyKind kind;
  final Map<ServiceType, VesselSpec> vessels;
  final List<IngredientSpec> ingredients;

  /// Menghubungkan id varian produk ke bahan yang otomatis terlihat.
  final Map<String, String> variantIngredients;
  final String heroHint;

  VesselSpec vesselFor(ServiceType service) =>
      vessels[service] ?? vessels[ServiceType.takeaway]!;

  IngredientSpec? ingredientById(String id) {
    for (final ingredient in ingredients) {
      if (ingredient.id == id) return ingredient;
    }
    return null;
  }

  List<IngredientSpec> get sorted =>
      [...ingredients]..sort((a, b) => a.layer.compareTo(b.layer));

  Set<String> defaultSelection({String? variantId}) {
    final selected = <String>{
      for (final ingredient in ingredients)
        if (ingredient.selectedByDefault) ingredient.id,
    };
    final variantIngredient = variantId == null
        ? null
        : variantIngredients[variantId];
    if (variantIngredient != null) selected.add(variantIngredient);
    return selected;
  }

  String? variantIngredient(String? variantId) =>
      variantId == null ? null : variantIngredients[variantId];
}
