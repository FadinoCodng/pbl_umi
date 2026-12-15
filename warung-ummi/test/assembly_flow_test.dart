import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:ummie/data/local_store.dart';
import 'package:ummie/data/models.dart';
import 'package:ummie/main.dart';
import 'package:ummie/state/providers.dart';

Future<LocalStore> pumpApp(
  WidgetTester tester, {
  Size size = const Size(400, 820),
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);

  SharedPreferences.setMockInitialValues({'onboarding_seen': true});
  final store = await LocalStore.create();
  await tester.pumpWidget(
    ProviderScope(
      overrides: [localStoreProvider.overrideWithValue(store)],
      child: Builder(
        builder: (context) => MediaQuery(
          data: MediaQuery.of(context).copyWith(disableAnimations: true),
          child: const KedaiUmmiApp(),
        ),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return store;
}

Future<void> loginCustomer(WidgetTester tester) async {
  await tester.enterText(find.byType(TextFormField).at(0), 'budi@mail.com');
  await tester.enterText(find.byType(TextFormField).at(1), '123456');
  final submit = find.text('Masuk');
  await tester.ensureVisible(submit);
  await tester.pumpAndSettle();
  await tester.tap(submit);
  await tester.pumpAndSettle();
}

Future<void> openAssembly(WidgetTester tester, String product) async {
  await tester.tap(find.text('Menu').last);
  await tester.pumpAndSettle();
  await tester.tap(find.text(product).last);
  await tester.pumpAndSettle();
  await tester.tap(find.text('Racik & Pesan'));
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets(
    'wadah mengikuti layanan, kemasan dilipat, lalu masuk keranjang',
    (tester) async {
      final store = await pumpApp(tester);
      await loginCustomer(tester);
      await openAssembly(tester, 'Kebab');

      // Takeaway default memakai kertas kebab, bukan piring.
      expect(find.text('KERTAS KEBAB'), findsOneWidget);
      expect(find.text('PIRING SAJI'), findsNothing);

      await tester.tap(find.text('Dine-In'));
      await tester.pumpAndSettle();
      expect(find.text('PIRING SAJI'), findsOneWidget);
      expect(find.text('KERTAS KEBAB'), findsNothing);

      await tester.tap(find.text('Delivery'));
      await tester.pumpAndSettle();
      expect(find.text('KOTAK MAKANAN'), findsOneWidget);
      expect(find.text('PIRING SAJI'), findsNothing);

      await tester.tap(find.text('Takeaway'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Lipat Kemasan'));
      await tester.pumpAndSettle();
      expect(find.text('PACKED'), findsOneWidget);

      await tester.tap(find.text('Tambahkan ke Keranjang'));
      await tester.pumpAndSettle();

      final cart = store.cartFor('user-budi');
      expect(cart, hasLength(1));
      expect(cart.single.name, 'Kebab');
      expect(cart.single.serviceType, ServiceType.takeaway);
      expect(cart.single.customization, contains('Kertas Kebab'));
    },
  );

  testWidgets('jenis layanan racikan terbawa sampai checkout', (tester) async {
    final store = await pumpApp(tester);
    await loginCustomer(tester);
    await openAssembly(tester, 'Kebab');

    await tester.tap(find.text('Dine-In'));
    await tester.pumpAndSettle();
    expect(find.text('PIRING SAJI'), findsOneWidget);

    await tester.tap(find.text('Tambahkan ke Keranjang'));
    await tester.pumpAndSettle();

    final messenger = tester.state<ScaffoldMessengerState>(
      find.byType(ScaffoldMessenger).first,
    );
    messenger.clearSnackBars();
    await tester.pumpAndSettle();

    await tester.tap(find.byIcon(Icons.arrow_back_rounded).first);
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.arrow_back_rounded).first);
    await tester.pumpAndSettle();

    await tester.tap(find.text('Keranjang').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Lanjut ke Checkout'));
    await tester.pumpAndSettle();

    // Checkout otomatis mengikuti Dine-In tanpa memilih ulang.
    expect(find.text('Checkout'), findsOneWidget);
    await tester.enterText(find.byType(TextField).first, 'A1');
    await tester.tap(find.text('Buat Pesanan'));
    await tester.pumpAndSettle();

    expect(store.orders.first.serviceType, ServiceType.dineIn);
    expect(store.orders.first.tableCode, 'A1');
    expect(
      store.orders.first.items.single.customization,
      contains('Piring Saji'),
    );
  });

  testWidgets('panggung racik muat di layar kecil', (tester) async {
    await pumpApp(tester, size: const Size(360, 640));
    await loginCustomer(tester);
    await openAssembly(tester, 'Kebab');

    expect(tester.takeException(), isNull);
    expect(find.text('RACIK INTERAKTIF'), findsOneWidget);
    expect(find.text('Tambahkan ke Keranjang'), findsOneWidget);
  });
}
