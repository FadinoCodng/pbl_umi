import 'package:flutter_test/flutter_test.dart';
import 'package:ummie/data/models.dart';
import 'package:ummie/data/seed_data.dart';
import 'package:ummie/features/assembly/domain/assembly_catalog.dart';
import 'package:ummie/features/assembly/domain/assembly_models.dart';

void main() {
  final data = SeedData.build();
  final products = (data['products'] as List).cast<Product>();
  final categories = (data['categories'] as List).cast<Category>();

  Category categoryOf(Product product) =>
      categories.firstWhere((category) => category.id == product.categoryId);

  Product productOf(String id) =>
      products.firstWhere((product) => product.id == id);

  group('Katalog perakitan', () {
    test('setiap produk seed punya konfigurasi dan wadah lengkap', () {
      for (final product in products) {
        final config = AssemblyCatalog.forProduct(
          product,
          category: categoryOf(product),
        );
        expect(config.productId, product.id);
        expect(config.ingredients, isNotEmpty, reason: product.id);
        expect(
          config.vessels.keys,
          containsAll(ServiceType.values),
          reason: product.id,
        );
        expect(
          config.defaultSelection(
            variantId: product.variants.isEmpty
                ? null
                : product.variants.first.id,
          ),
          isNotEmpty,
          reason: product.id,
        );
      }
    });

    test('wadah mengikuti layanan, bukan sekadar hiasan', () {
      final nasiGoreng = AssemblyCatalog.forProduct(
        productOf('prod-nasi-goreng'),
      );
      expect(nasiGoreng.vesselFor(ServiceType.dineIn).kind, VesselKind.plate);
      expect(
        nasiGoreng.vesselFor(ServiceType.takeaway).kind,
        VesselKind.ricePaper,
      );
      expect(
        nasiGoreng.vesselFor(ServiceType.delivery).kind,
        VesselKind.foodBox,
      );

      final kebab = AssemblyCatalog.forProduct(productOf('prod-kebab'));
      expect(kebab.vesselFor(ServiceType.dineIn).kind, VesselKind.plate);
      expect(kebab.vesselFor(ServiceType.takeaway).kind, VesselKind.kebabPaper);
      expect(kebab.vesselFor(ServiceType.delivery).kind, VesselKind.foodBox);

      final bakso = AssemblyCatalog.forProduct(productOf('prod-bakso'));
      expect(bakso.vesselFor(ServiceType.dineIn).kind, VesselKind.bowl);
      expect(
        bakso.vesselFor(ServiceType.takeaway).kind,
        VesselKind.takeawayBowl,
      );
      expect(bakso.vesselFor(ServiceType.delivery).kind, VesselKind.sealedBowl);

      final esCokelat = AssemblyCatalog.forProduct(
        productOf('prod-es-cokelat'),
      );
      expect(esCokelat.kind, AssemblyKind.beverage);
      expect(esCokelat.vesselFor(ServiceType.dineIn).kind, VesselKind.cup);
      expect(
        esCokelat.vesselFor(ServiceType.takeaway).kind,
        VesselKind.liddedCup,
      );
      expect(
        esCokelat.vesselFor(ServiceType.delivery).kind,
        VesselKind.sealedCup,
      );
    });

    test('kemasan lipat dan tutup sesuai jenis wadah', () {
      expect(VesselKind.ricePaper.canFold, isTrue);
      expect(VesselKind.kebabPaper.canFold, isTrue);
      expect(VesselKind.foodBox.canClose, isTrue);
      expect(VesselKind.sealedCup.canClose, isTrue);
      expect(VesselKind.plate.canFold, isFalse);
      expect(VesselKind.plate.canClose, isFalse);
      expect(VesselKind.cup.canFold, isFalse);
      expect(VesselKind.cup.canClose, isFalse);
    });
  });
}
