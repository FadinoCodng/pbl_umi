import 'package:flutter_test/flutter_test.dart';
import 'package:ummie/data/models.dart';
import 'package:ummie/features/assembly/domain/assembly_catalog.dart';
import 'package:ummie/features/assembly/engine/price_calculation_service.dart';

void main() {
  const kebab = Product(
    id: 'prod-kebab',
    categoryId: 'cat-kebab',
    name: 'Kebab',
    description: '',
    price: 7000,
    variants: [
      ProductVariant(id: 'kebab-daging', name: 'Daging'),
      ProductVariant(
        id: 'kebab-daging-keju',
        name: 'Daging Keju',
        priceDelta: 2000,
      ),
    ],
  );

  const esCokelat = Product(
    id: 'prod-es-cokelat',
    categoryId: 'cat-es-cokelat',
    name: 'Es Cokelat',
    description: '',
    price: 8000,
    variants: [
      ProductVariant(id: 'escokelat-original', name: 'Original'),
      ProductVariant(id: 'escokelat-susu', name: 'Susu', priceDelta: 2000),
    ],
  );

  group('Harga perakitan', () {
    test('varian dasar memakai harga menu tanpa tagihan ganda', () {
      final config = AssemblyCatalog.forProduct(kebab);
      final variant = kebab.variants.first;
      final price = PriceCalculationService.unitPrice(
        product: kebab,
        variant: variant,
        config: config,
        selectedIds: config.defaultSelection(variantId: variant.id),
      );
      expect(price, 7000);
    });

    test('bahan yang tercakup varian tidak ditagih dua kali', () {
      final config = AssemblyCatalog.forProduct(kebab);
      final variant = kebab.variants.last;
      final selected = config.defaultSelection(variantId: variant.id);

      // Harga menu = 7000 + delta varian 2000, bukan ditambah harga keju lagi.
      final price = PriceCalculationService.unitPrice(
        product: kebab,
        variant: variant,
        config: config,
        selectedIds: selected,
      );
      expect(selected, contains('keju'));
      expect(price, 9000);
    });

    test('bahan tambahan manual tetap dihitung', () {
      final config = AssemblyCatalog.forProduct(kebab);
      final variant = kebab.variants.first;
      final selected = {
        ...config.defaultSelection(variantId: variant.id),
        'keju',
      };
      final price = PriceCalculationService.unitPrice(
        product: kebab,
        variant: variant,
        config: config,
        selectedIds: selected,
      );
      expect(price, 9000);
    });

    test('minuman berlapis menghitung varian dan bahan tambahan', () {
      final config = AssemblyCatalog.forProduct(esCokelat);
      final susu = esCokelat.variants.last;
      final selected = {...config.defaultSelection(variantId: susu.id), 'boba'};
      final price = PriceCalculationService.unitPrice(
        product: esCokelat,
        variant: susu,
        config: config,
        selectedIds: selected,
      );
      // 8000 dasar + 2000 varian susu + 3000 boba.
      expect(price, 13000);
      expect(
        PriceCalculationService.lineTotal(unitPrice: price, qty: 2),
        26000,
      );
    });
  });
}
