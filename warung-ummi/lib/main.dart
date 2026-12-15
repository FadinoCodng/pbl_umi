import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app/router.dart';
import 'core/theme/app_theme.dart';
import 'data/api_client.dart';
import 'data/local_store.dart';
import 'state/providers.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final store = await LocalStore.create();
  late final ProviderContainer container;
  final apiClient = ApiClient(
    tokenProvider: () =>
        container.read(authProvider.notifier).currentToken ?? store.authToken,
  );
  container = ProviderContainer(
    overrides: [
      localStoreProvider.overrideWithValue(store),
      apiClientProvider.overrideWithValue(apiClient),
    ],
  );
  runApp(
    UncontrolledProviderScope(
      container: container,
      child: const KedaiUmmiApp(),
    ),
  );
}

class KedaiUmmiApp extends ConsumerWidget {
  const KedaiUmmiApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return MaterialApp.router(
      title: 'Kedai Ummi',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(),
      routerConfig: ref.watch(routerProvider),
    );
  }
}
