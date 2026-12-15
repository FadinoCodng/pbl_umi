import '../../../data/models.dart';
import '../domain/assembly_models.dart';

/// Data yang dikirim ke scene Three.js. Semua angka & keputusan bisnis tetap
/// berasal dari Flutter; scene hanya menerima representasi visual.
class ThreeIngredient {
  const ThreeIngredient({
    required this.id,
    required this.name,
    required this.visual,
    required this.group,
    required this.motion,
    required this.layer,
    required this.anchorX,
    required this.anchorY,
    required this.scale,
    required this.price,
    required this.required,
  });

  factory ThreeIngredient.fromSpec(IngredientSpec spec) {
    return ThreeIngredient(
      id: spec.id,
      name: spec.name,
      visual: spec.visual,
      group: spec.group.name,
      motion: spec.motion.name,
      layer: spec.layer,
      anchorX: spec.anchor.dx,
      anchorY: spec.anchor.dy,
      scale: spec.scale,
      price: spec.price,
      required: spec.required,
    );
  }

  final String id;
  final String name;
  final String visual;
  final String group;
  final String motion;
  final int layer;
  final double anchorX;
  final double anchorY;
  final double scale;
  final int price;
  final bool required;

  Map<String, dynamic> toJson() => <String, dynamic>{
    'id': id,
    'name': name,
    'visual': visual,
    'group': group,
    'motion': motion,
    'layer': layer,
    'anchorX': anchorX,
    'anchorY': anchorY,
    'scale': scale,
    'price': price,
    'required': required,
  };
}

class ThreeSceneConfig {
  const ThreeSceneConfig({
    required this.productId,
    required this.kind,
    required this.serviceType,
    required this.vesselKind,
    required this.vesselLabel,
    required this.ingredients,
    required this.selected,
    required this.folded,
  });

  factory ThreeSceneConfig.fromAssembly({
    required AssemblyConfig config,
    required ServiceType serviceType,
    required Set<String> selectedIds,
    required bool folded,
  }) {
    final vessel = config.vesselFor(serviceType);
    return ThreeSceneConfig(
      productId: config.productId,
      kind: config.kind.name,
      serviceType: serviceType.name,
      vesselKind: vessel.kind.name,
      vesselLabel: vessel.label,
      ingredients: config.ingredients
          .map(ThreeIngredient.fromSpec)
          .toList(growable: false),
      selected: Set<String>.of(selectedIds),
      folded: folded,
    );
  }

  final String productId;
  final String kind;
  final String serviceType;
  final String vesselKind;
  final String vesselLabel;
  final List<ThreeIngredient> ingredients;
  final Set<String> selected;
  final bool folded;

  Map<String, dynamic> toJson() => <String, dynamic>{
    'productId': productId,
    'kind': kind,
    'serviceType': serviceType,
    'vessel': <String, dynamic>{'kind': vesselKind, 'label': vesselLabel},
    'ingredients': ingredients
        .map((ingredient) => ingredient.toJson())
        .toList(growable: false),
    'selected': selected.toList(growable: false),
    'folded': folded,
  };
}
