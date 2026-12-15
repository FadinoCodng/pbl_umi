import 'dart:async';
import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/utils/extensions.dart';
import '../core/utils/pricing.dart';
import '../data/api_client.dart';
import '../data/local_store.dart';
import '../data/models.dart';

final localStoreProvider = Provider<LocalStore>(
  (ref) => throw UnimplementedError('LocalStore belum diinisialisasi'),
);

/// Opsional: jika null (seperti pada widget test), provider memakai LocalStore.
final apiClientProvider = Provider<ApiClient?>((ref) => null);

void _runSync(
  Future<void> Function() action, {
  Future<void> Function()? onError,
}) {
  unawaited(() async {
    try {
      await action();
    } catch (_) {
      if (onError != null) await onError();
    }
  }());
}

// ---------------------------------------------------------------- AUTH

final authProvider = NotifierProvider<AuthNotifier, AppUser?>(AuthNotifier.new);

class AuthNotifier extends Notifier<AppUser?> {
  LocalStore get _store => ref.read(localStoreProvider);
  ApiClient? get _api => ref.read(apiClientProvider);

  String? _memoryToken;

  String? get currentToken => _memoryToken ?? _store.authToken;

  @override
  AppUser? build() {
    final api = _api;
    if (api != null) {
      final token = _store.authToken;
      if (token == null || token.isEmpty) return null;
      _memoryToken = token;
      Future.microtask(_syncMe);
      return _store.sessionUser;
    }

    final id = _store.sessionUserId;
    if (id == null) return null;
    for (final user in _store.users) {
      if (user.id == id) return user;
    }
    return null;
  }

  Future<void> _syncMe() async {
    final api = _api;
    if (api == null) return;
    try {
      final user = await api.fetchMe();
      _store.setSessionUser(user);
      state = user;
    } on ApiException catch (e) {
      if (e.statusCode == 401) {
        logout();
      }
    } catch (_) {
      // Pertahankan cache sesi jika server sementara tidak terjangkau.
    }
  }

  void _applyApiSession(AuthSession session, {required bool remember}) {
    _memoryToken = session.token;
    _store.setAuthToken(remember ? session.token : null);
    _store.setSessionUser(session.user);
    _store.setSessionUserId(remember ? session.user.id : null);
    state = session.user;
  }

  /// Masuk memakai email ATAU nomor telepon.
  Future<String?> login(
    String identifier,
    String password, {
    bool remember = true,
  }) async {
    final api = _api;
    if (api != null) {
      try {
        final session = await api.login(identifier, password);
        _applyApiSession(session, remember: remember);
        return null;
      } on ApiException catch (e) {
        return e.message;
      } catch (_) {
        return 'Gagal terhubung ke server. Pastikan backend berjalan.';
      }
    }

    final trimmed = identifier.trim();
    final normalized = trimmed.toLowerCase();
    AppUser? found;
    for (final user in _store.users) {
      final sameEmail = user.email.toLowerCase() == normalized;
      final samePhone = user.phone.isNotEmpty && user.phone == trimmed;
      if (sameEmail || samePhone) {
        found = user;
        break;
      }
    }
    if (found == null) return 'Email atau nomor telepon belum terdaftar.';
    if (found.password != password) return 'Kata sandi salah.';
    _store.setSessionUserId(remember ? found.id : null);
    state = found;
    return null;
  }

  /// Masuk sebagai tamu: membuat (sekali) akun tamu agar pengguna bisa
  /// melihat menu. Tamu tidak boleh memesan sampai membuat akun asli.
  Future<String?> loginAsGuest() async {
    final api = _api;
    if (api != null) {
      try {
        final session = await api.loginAsGuest();
        _applyApiSession(session, remember: true);
        return null;
      } on ApiException catch (e) {
        return e.message;
      } catch (_) {
        return 'Gagal terhubung ke server. Pastikan backend berjalan.';
      }
    }

    const guestEmail = AppUser.guestEmail;
    AppUser? guest;
    for (final user in _store.users) {
      if (user.email == guestEmail) {
        guest = user;
        break;
      }
    }
    if (guest == null) {
      guest = AppUser(
        id: newId('user'),
        name: 'Tamu',
        email: guestEmail,
        phone: '',
        password: newId('guest'),
        role: UserRole.customer,
        createdAt: DateTime.now(),
      );
      _store.saveUsers([..._store.users, guest]);
    }
    _store.setSessionUserId(guest.id);
    state = guest;
    return null;
  }

  Future<String?> register({
    required String name,
    required String email,
    required String phone,
    required String password,
  }) async {
    final api = _api;
    if (api != null) {
      try {
        final session = await api.register(
          name: name,
          email: email,
          phone: phone,
          password: password,
        );
        _applyApiSession(session, remember: true);
        return null;
      } on ApiException catch (e) {
        return e.message;
      } catch (_) {
        return 'Gagal terhubung ke server. Pastikan backend berjalan.';
      }
    }

    final normalized = email.trim().toLowerCase();
    final users = _store.users;
    if (users.any((user) => user.email.toLowerCase() == normalized)) {
      return 'Email sudah digunakan.';
    }
    final user = AppUser(
      id: newId('user'),
      name: name.trim(),
      email: normalized,
      phone: phone.trim(),
      password: password,
      role: UserRole.customer,
      createdAt: DateTime.now(),
    );
    _store.saveUsers([...users, user]);
    _store.setSessionUserId(user.id);
    state = user;
    return null;
  }

  void logout() {
    _memoryToken = null;
    _store.setAuthToken(null);
    _store.setSessionUser(null);
    _store.setSessionUserId(null);
    state = null;
  }

  Future<void> updateProfile({
    required String name,
    required String phone,
  }) async {
    final current = state;
    if (current == null) return;
    final api = _api;
    if (api != null) {
      final updated = await api.updateProfile(name: name, phone: phone);
      _store.setSessionUser(updated);
      state = updated;
      return;
    }

    final updated = current.copyWith(name: name.trim(), phone: phone.trim());
    final users = _store.users
        .map((user) => user.id == current.id ? updated : user)
        .toList();
    _store.saveUsers(users);
    state = updated;
  }
}

// ---------------------------------------------------------------- CATALOG

final categoriesProvider = NotifierProvider<CategoriesNotifier, List<Category>>(
  CategoriesNotifier.new,
);

class CategoriesNotifier extends Notifier<List<Category>> {
  LocalStore get _store => ref.read(localStoreProvider);
  ApiClient? get _api => ref.read(apiClientProvider);

  @override
  List<Category> build() {
    if (_api != null) {
      Future.microtask(refresh);
    }
    final list = [..._store.categories];
    list.sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
    return list;
  }

  Future<void> refresh() async {
    final api = _api;
    if (api == null) return;
    try {
      final list = await api.fetchCategories();
      list.sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
      _store.saveCategories(list);
      state = list;
    } catch (_) {}
  }

  void saveCategory(Category category) {
    final isNew = !state.any((item) => item.id == category.id);
    final list = [...state];
    final index = list.indexWhere((item) => item.id == category.id);
    if (index >= 0) {
      list[index] = category;
    } else {
      list.add(category);
    }
    list.sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
    _store.saveCategories(list);
    state = list;

    final api = _api;
    if (api != null) {
      _runSync(() async {
        final saved = isNew
            ? await api.createCategory(category)
            : await api.updateCategory(category);
        final next = state
            .map((item) => item.id == category.id ? saved : item)
            .toList()
          ..sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
        _store.saveCategories(next);
        state = next;
      }, onError: refresh);
    }
  }

  void deleteCategory(String id) {
    final list = state.where((item) => item.id != id).toList();
    _store.saveCategories(list);
    state = list;

    final api = _api;
    if (api != null) {
      _runSync(() => api.deleteCategory(id), onError: refresh);
    }
  }

  Category? byId(String id) {
    for (final category in state) {
      if (category.id == id) return category;
    }
    return null;
  }
}

final productsProvider = NotifierProvider<ProductsNotifier, List<Product>>(
  ProductsNotifier.new,
);

class ProductsNotifier extends Notifier<List<Product>> {
  LocalStore get _store => ref.read(localStoreProvider);
  ApiClient? get _api => ref.read(apiClientProvider);

  @override
  List<Product> build() {
    if (_api != null) {
      Future.microtask(refresh);
    }
    final list = [..._store.products];
    list.sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
    return list;
  }

  Future<void> refresh() async {
    final api = _api;
    if (api == null) return;
    try {
      final list = await api.fetchProducts();
      list.sort((a, b) => a.sortOrder.compareTo(b.sortOrder));
      _store.saveProducts(list);
      state = list;
    } catch (_) {}
  }

  void saveProduct(Product product) {
    final isNew = !state.any((item) => item.id == product.id);
    final list = [...state];
    final index = list.indexWhere((item) => item.id == product.id);
    if (index >= 0) {
      list[index] = product;
    } else {
      list.add(product);
    }
    _store.saveProducts(list);
    state = list;

    final api = _api;
    if (api != null) {
      _runSync(() async {
        final saved = isNew
            ? await api.createProduct(product)
            : await api.updateProduct(product);
        final next = state
            .map((item) => item.id == product.id ? saved : item)
            .toList();
        _store.saveProducts(next);
        state = next;
      }, onError: refresh);
    }
  }

  void deleteProduct(String id) {
    final list = state.where((item) => item.id != id).toList();
    _store.saveProducts(list);
    state = list;

    final api = _api;
    if (api != null) {
      _runSync(() => api.deleteProduct(id), onError: refresh);
    }
  }

  void toggleAvailability(String id) {
    Product? updated;
    final list = state.map((item) {
      if (item.id == id) {
        updated = item.copyWith(available: !item.available);
        return updated!;
      }
      return item;
    }).toList();
    _store.saveProducts(list);
    state = list;

    final api = _api;
    if (api != null && updated != null) {
      _runSync(() => api.updateProduct(updated!), onError: refresh);
    }
  }

  Product? byId(String id) {
    for (final product in state) {
      if (product.id == id) return product;
    }
    return null;
  }
}

final settingsProvider = NotifierProvider<SettingsNotifier, StoreSettings>(
  SettingsNotifier.new,
);

class SettingsNotifier extends Notifier<StoreSettings> {
  ApiClient? get _api => ref.read(apiClientProvider);

  @override
  StoreSettings build() {
    if (_api != null) {
      Future.microtask(refresh);
    }
    return ref.read(localStoreProvider).settings;
  }

  Future<void> refresh() async {
    final api = _api;
    if (api == null) return;
    try {
      final settings = await api.fetchSettings();
      ref.read(localStoreProvider).saveSettings(settings);
      state = settings;
    } catch (_) {}
  }

  void save(StoreSettings settings) {
    ref.read(localStoreProvider).saveSettings(settings);
    state = settings;

    final api = _api;
    if (api != null) {
      _runSync(() async {
        final saved = await api.updateSettings(settings);
        ref.read(localStoreProvider).saveSettings(saved);
        state = saved;
      }, onError: refresh);
    }
  }

  void toggleOpen(bool isOpen) {
    save(state.copyWith(isOpen: isOpen));
  }
}

// ---------------------------------------------------------------- DELIVERY

final zonesProvider = NotifierProvider<ZonesNotifier, List<DeliveryZone>>(
  ZonesNotifier.new,
);

class ZonesNotifier extends Notifier<List<DeliveryZone>> {
  LocalStore get _store => ref.read(localStoreProvider);
  ApiClient? get _api => ref.read(apiClientProvider);

  @override
  List<DeliveryZone> build() {
    if (_api != null) {
      Future.microtask(refresh);
    }
    return [..._store.zones];
  }

  Future<void> refresh() async {
    final api = _api;
    if (api == null) return;
    try {
      final list = await api.fetchZones();
      _store.saveZones(list);
      state = list;
    } catch (_) {}
  }

  void saveZone(DeliveryZone zone) {
    final isNew = !state.any((item) => item.id == zone.id);
    final list = [...state];
    final index = list.indexWhere((item) => item.id == zone.id);
    if (index >= 0) {
      list[index] = zone;
    } else {
      list.add(zone);
    }
    _store.saveZones(list);
    state = list;

    final api = _api;
    if (api != null) {
      _runSync(() async {
        final saved = isNew
            ? await api.createZone(zone)
            : await api.updateZone(zone);
        final next = state
            .map((item) => item.id == zone.id ? saved : item)
            .toList();
        _store.saveZones(next);
        state = next;
      }, onError: refresh);
    }
  }

  void deleteZone(String id) {
    final list = state.where((item) => item.id != id).toList();
    _store.saveZones(list);
    state = list;

    final api = _api;
    if (api != null) {
      _runSync(() => api.deleteZone(id), onError: refresh);
    }
  }
}

final couriersProvider = NotifierProvider<CouriersNotifier, List<Courier>>(
  CouriersNotifier.new,
);

class CouriersNotifier extends Notifier<List<Courier>> {
  LocalStore get _store => ref.read(localStoreProvider);
  ApiClient? get _api => ref.read(apiClientProvider);

  @override
  List<Courier> build() {
    if (_api != null) {
      Future.microtask(refresh);
    }
    return [..._store.couriers];
  }

  Future<void> refresh() async {
    final api = _api;
    if (api == null) return;
    try {
      final list = await api.fetchCouriers();
      _store.saveCouriers(list);
      state = list;
    } catch (_) {}
  }

  void saveCourier(Courier courier) {
    final isNew = !state.any((item) => item.id == courier.id);
    final list = [...state];
    final index = list.indexWhere((item) => item.id == courier.id);
    if (index >= 0) {
      list[index] = courier;
    } else {
      list.add(courier);
    }
    _store.saveCouriers(list);
    state = list;

    final api = _api;
    if (api != null) {
      _runSync(() async {
        final saved = isNew
            ? await api.createCourier(courier)
            : await api.updateCourier(courier);
        final next = state
            .map((item) => item.id == courier.id ? saved : item)
            .toList();
        _store.saveCouriers(next);
        state = next;
      }, onError: refresh);
    }
  }

  void deleteCourier(String id) {
    final list = state.where((item) => item.id != id).toList();
    _store.saveCouriers(list);
    state = list;

    final api = _api;
    if (api != null) {
      _runSync(() => api.deleteCourier(id), onError: refresh);
    }
  }
}

final tablesProvider = NotifierProvider<TablesNotifier, List<TableSpot>>(
  TablesNotifier.new,
);

class TablesNotifier extends Notifier<List<TableSpot>> {
  LocalStore get _store => ref.read(localStoreProvider);
  ApiClient? get _api => ref.read(apiClientProvider);

  @override
  List<TableSpot> build() {
    if (_api != null) {
      Future.microtask(refresh);
    }
    return [..._store.tables];
  }

  Future<void> refresh() async {
    final api = _api;
    if (api == null) return;
    try {
      final list = await api.fetchTables();
      _store.saveTables(list);
      state = list;
    } catch (_) {}
  }

  void saveTable(TableSpot table) {
    final isNew = !state.any((item) => item.id == table.id);
    final list = [...state];
    final index = list.indexWhere((item) => item.id == table.id);
    if (index >= 0) {
      list[index] = table;
    } else {
      list.add(table);
    }
    _store.saveTables(list);
    state = list;

    final api = _api;
    if (api != null) {
      _runSync(() async {
        final saved = isNew
            ? await api.createTable(table)
            : await api.updateTable(table);
        final next = state
            .map((item) => item.id == table.id ? saved : item)
            .toList();
        _store.saveTables(next);
        state = next;
      }, onError: refresh);
    }
  }

  void deleteTable(String id) {
    final list = state.where((item) => item.id != id).toList();
    _store.saveTables(list);
    state = list;

    final api = _api;
    if (api != null) {
      _runSync(() => api.deleteTable(id), onError: refresh);
    }
  }

  TableSpot? byCode(String code) {
    final normalized = code.trim().toUpperCase();
    for (final table in state) {
      if (table.active && table.code.toUpperCase() == normalized) return table;
    }
    return null;
  }
}

// ---------------------------------------------------------------- ADDRESSES

final addressesProvider = NotifierProvider<AddressesNotifier, List<Address>>(
  AddressesNotifier.new,
);

class AddressesNotifier extends Notifier<List<Address>> {
  LocalStore get _store => ref.read(localStoreProvider);
  ApiClient? get _api => ref.read(apiClientProvider);

  @override
  List<Address> build() {
    final user = ref.watch(authProvider);
    if (user == null) return [];
    if (_api != null) {
      Future.microtask(refresh);
      return [];
    }
    return _forUser(user.id);
  }

  Future<void> refresh() async {
    final api = _api;
    final user = ref.read(authProvider);
    if (api == null || user == null) return;
    try {
      final list = await api.fetchAddresses();
      state = list;
    } catch (_) {}
  }

  List<Address> _forUser(String userId) {
    final list = _store.addresses.where((a) => a.userId == userId).toList();
    list.sort((a, b) {
      if (a.isPrimary == b.isPrimary) return 0;
      return a.isPrimary ? -1 : 1;
    });
    return list;
  }

  void _reload() {
    final user = ref.read(authProvider);
    state = user == null ? [] : _forUser(user.id);
  }

  void saveAddress(Address address) {
    final api = _api;
    if (api != null) {
      final isNew = !state.any((item) => item.id == address.id);
      var next = [...state];
      final index = next.indexWhere((item) => item.id == address.id);
      if (index >= 0) {
        next[index] = address;
      } else {
        next.add(address);
      }
      if (address.isPrimary) {
        next = next
            .map(
              (item) => item.id != address.id
                  ? item.copyWith(isPrimary: false)
                  : item,
            )
            .toList();
      }
      state = next;
      _runSync(() async {
        if (isNew) {
          await api.createAddress(address);
        } else {
          await api.updateAddress(address);
        }
        await refresh();
      }, onError: refresh);
      return;
    }

    var all = [..._store.addresses];
    final index = all.indexWhere((item) => item.id == address.id);
    if (index >= 0) {
      all[index] = address;
    } else {
      all.add(address);
    }
    if (address.isPrimary) {
      all = all
          .map(
            (item) => item.userId == address.userId && item.id != address.id
                ? item.copyWith(isPrimary: false)
                : item,
          )
          .toList();
    }
    _store.saveAddresses(all);
    _reload();
  }

  void deleteAddress(String id) {
    final api = _api;
    if (api != null) {
      state = state.where((item) => item.id != id).toList();
      _runSync(() => api.deleteAddress(id), onError: refresh);
      return;
    }

    final all = _store.addresses.where((item) => item.id != id).toList();
    _store.saveAddresses(all);
    _reload();
  }
}

// ---------------------------------------------------------------- CART

final cartProvider = NotifierProvider<CartService, List<CartItem>>(
  CartService.new,
);

/// Layanan keranjang: menyimpan item, kustomisasi racikan, dan jenis layanan.
class CartService extends Notifier<List<CartItem>> {
  LocalStore get _store => ref.read(localStoreProvider);

  @override
  List<CartItem> build() {
    final user = ref.watch(authProvider);
    if (user == null) return [];
    return _store.cartFor(user.id);
  }

  void addItem(
    Product product, {
    ProductVariant? variant,
    int qty = 1,
    String note = '',
    int? unitPrice,
    String customization = '',
    ServiceType? serviceType,
  }) {
    final user = ref.read(authProvider);
    if (user == null) return;
    final variantKey = variant?.id ?? '';
    final items = [...state];
    final index = items.indexWhere(
      (item) =>
          item.productId == product.id &&
          (item.variantId ?? '') == variantKey &&
          item.note == note &&
          item.customization == customization,
    );
    if (index >= 0) {
      final current = items[index];
      items[index] = current.copyWith(qty: current.qty + qty);
    } else {
      items.add(
        CartItem(
          id: newId('cart'),
          productId: product.id,
          name: product.name,
          image: product.image,
          emoji: product.emoji,
          variantId: variant?.id,
          variantName: variant?.name,
          unitPrice: unitPrice ?? product.price + (variant?.priceDelta ?? 0),
          qty: qty,
          note: note,
          customization: customization,
          serviceType: serviceType,
        ),
      );
    }
    _store.saveCart(user.id, items);
    state = items;
  }

  void changeQty(String itemId, int qty) {
    final user = ref.read(authProvider);
    if (user == null) return;
    final items = state
        .map((item) => item.id == itemId ? item.copyWith(qty: qty) : item)
        .where((item) => item.qty > 0)
        .toList();
    _store.saveCart(user.id, items);
    state = items;
  }

  void removeItem(String itemId) {
    final user = ref.read(authProvider);
    if (user == null) return;
    final items = state.where((item) => item.id != itemId).toList();
    _store.saveCart(user.id, items);
    state = items;
  }

  void clear() {
    final user = ref.read(authProvider);
    if (user == null) return;
    _store.clearCart(user.id);
    state = [];
  }
}

final cartCountProvider = Provider<int>(
  (ref) => ref.watch(cartProvider).fold(0, (sum, item) => sum + item.qty),
);

final cartSubtotalProvider = Provider<int>(
  (ref) => ref.watch(cartProvider).fold(0, (sum, item) => sum + item.lineTotal),
);

// ---------------------------------------------------------------- ORDERS

final ordersProvider = NotifierProvider<OrdersNotifier, List<Order>>(
  OrdersNotifier.new,
);

class OrdersNotifier extends Notifier<List<Order>> {
  LocalStore get _store => ref.read(localStoreProvider);
  ApiClient? get _api => ref.read(apiClientProvider);

  @override
  List<Order> build() {
    final api = _api;
    if (api != null) {
      final user = ref.watch(authProvider);
      if (user == null) return [];
      Future.microtask(refresh);
      return [];
    }
    final list = [..._store.orders];
    list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return list;
  }

  Future<void> refresh() async {
    final api = _api;
    final user = ref.read(authProvider);
    if (api == null || user == null) return;
    try {
      final list = await api.fetchOrders();
      list.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      state = list;
    } catch (_) {}
  }

  void _persist(List<Order> orders) {
    orders.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    if (_api == null) {
      _store.saveOrders(orders);
    }
    state = orders;
  }

  void _replace(Order updated) {
    _persist(
      state.map((order) => order.id == updated.id ? updated : order).toList(),
    );
  }

  Future<Order> createOrder({
    required AppUser user,
    required List<CartItem> items,
    required ServiceType serviceType,
    required PaymentMethod paymentMethod,
    String note = '',
    String? tableCode,
    String? addressText,
    DeliveryZone? zone,
  }) async {
    final api = _api;
    if (api != null) {
      final created = await api.createOrder(
        user: user,
        items: items,
        serviceType: serviceType,
        paymentMethod: paymentMethod,
        note: note,
        tableCode: tableCode,
        addressText: addressText,
        zone: zone,
      );
      _persist([created, ...state]);
      return created;
    }

    final now = DateTime.now();
    final subtotal = cartSubtotal(items);
    final deliveryFee = deliveryFeeFor(serviceType, zone);
    final counter = _store.nextOrderCounter();
    final order = Order(
      id: newId('order'),
      orderNumber: buildOrderNumber(now, counter),
      userId: user.id,
      customerName: user.name,
      customerPhone: user.phone,
      serviceType: serviceType,
      tableCode: tableCode,
      addressText: addressText,
      zoneName: zone?.name,
      items: items
          .map(
            (item) => OrderItem(
              productId: item.productId,
              name: item.name,
              image: item.image,
              emoji: item.emoji,
              variantName: item.variantName,
              unitPrice: item.unitPrice,
              qty: item.qty,
              note: item.note,
              customization: item.customization,
              serviceType: item.serviceType,
            ),
          )
          .toList(),
      subtotal: subtotal,
      deliveryFee: deliveryFee,
      total: subtotal + deliveryFee,
      status: OrderStatus.pendingConfirmation,
      paymentMethod: paymentMethod,
      paymentStatus: paymentMethod == PaymentMethod.cash
          ? PaymentStatus.unpaid
          : PaymentStatus.pending,
      createdAt: now,
      updatedAt: now,
      note: note,
      timeline: [
        TimelineEntry(
          status: OrderStatus.pendingConfirmation,
          at: now,
          note: 'Pesanan dikirim pelanggan.',
        ),
      ],
    );
    _persist([order, ...state]);
    return order;
  }

  void updateStatus(
    String orderId,
    OrderStatus newStatus, {
    String? note,
    Courier? courier,
    String? rejectionReason,
  }) {
    final order = state.where((item) => item.id == orderId).firstOrNull;
    if (order == null) return;
    if (!order.nextStatuses.contains(newStatus)) return;
    final now = DateTime.now();
    var paymentStatus = order.paymentStatus;
    if (newStatus == OrderStatus.completed &&
        order.paymentMethod == PaymentMethod.cash &&
        paymentStatus == PaymentStatus.unpaid) {
      paymentStatus = PaymentStatus.paid;
    }
    final timeline = [
      ...order.timeline,
      TimelineEntry(
        status: newStatus,
        at: now,
        note: note ?? (courier != null ? 'Kurir: ${courier.name}' : ''),
      ),
    ];
    _replace(
      order.copyWith(
        status: newStatus,
        paymentStatus: paymentStatus,
        timeline: timeline,
        updatedAt: now,
        courierId: courier?.id,
        courierName: courier?.name,
        rejectionReason: rejectionReason,
      ),
    );

    final api = _api;
    if (api != null) {
      _runSync(() async {
        final updated = await api.updateOrderStatus(
          orderId,
          newStatus,
          note: note,
          courierId: courier?.id,
          rejectionReason: rejectionReason,
        );
        _replace(updated);
      }, onError: refresh);
    }
  }

  Future<void> submitPaymentProof(
    String orderId,
    String path, {
    Uint8List? bytes,
    String? filename,
  }) async {
    final api = _api;
    if (api != null && bytes != null) {
      final updated = await api.uploadPaymentProof(
        orderId,
        bytes: bytes,
        filename: filename ?? 'bukti-bayar.jpg',
      );
      _replace(updated);
      return;
    }

    final order = state.where((item) => item.id == orderId).firstOrNull;
    if (order == null) return;
    _replace(
      order.copyWith(
        paymentProofPath: path,
        paymentStatus: PaymentStatus.waitingVerification,
        updatedAt: DateTime.now(),
      ),
    );
  }

  void verifyPayment(String orderId, bool approved) {
    final order = state.where((item) => item.id == orderId).firstOrNull;
    if (order == null) return;
    _replace(
      order.copyWith(
        paymentStatus: approved ? PaymentStatus.paid : PaymentStatus.rejected,
        updatedAt: DateTime.now(),
      ),
    );

    final api = _api;
    if (api != null) {
      _runSync(() async {
        final updated = await api.verifyPayment(orderId, approved);
        _replace(updated);
      }, onError: refresh);
    }
  }

  void cancelByCustomer(String orderId) {
    final order = state.where((item) => item.id == orderId).firstOrNull;
    if (order == null) return;
    if (order.status != OrderStatus.pendingConfirmation) return;

    final api = _api;
    if (api != null) {
      final now = DateTime.now();
      _replace(
        order.copyWith(
          status: OrderStatus.cancelled,
          updatedAt: now,
          timeline: [
            ...order.timeline,
            TimelineEntry(
              status: OrderStatus.cancelled,
              at: now,
              note: 'Dibatalkan oleh pelanggan.',
            ),
          ],
        ),
      );
      _runSync(() async {
        final updated = await api.cancelOrder(orderId);
        _replace(updated);
      }, onError: refresh);
      return;
    }

    updateStatus(
      orderId,
      OrderStatus.cancelled,
      note: 'Dibatalkan oleh pelanggan.',
    );
  }
}

final myOrdersProvider = Provider<List<Order>>((ref) {
  final user = ref.watch(authProvider);
  final orders = ref.watch(ordersProvider);
  if (user == null) return [];
  return orders.where((order) => order.userId == user.id).toList();
});

final adminStatsProvider = Provider<AdminStats>((ref) {
  final orders = ref.watch(ordersProvider);
  return AdminStats.fromOrders(orders);
});

class AdminStats {
  const AdminStats({
    required this.totalOrders,
    required this.incoming,
    required this.processing,
    required this.ready,
    required this.completed,
    required this.cancelled,
    required this.revenue,
    required this.todayOrders,
    required this.todayRevenue,
  });

  final int totalOrders;
  final int incoming;
  final int processing;
  final int ready;
  final int completed;
  final int cancelled;
  final int revenue;
  final int todayOrders;
  final int todayRevenue;

  factory AdminStats.fromOrders(List<Order> orders) {
    final now = DateTime.now();
    var revenue = 0;
    var todayRevenue = 0;
    var todayOrders = 0;
    for (final order in orders) {
      final paid = order.paymentStatus == PaymentStatus.paid;
      final valid =
          order.status != OrderStatus.rejected &&
          order.status != OrderStatus.cancelled;
      if (paid && valid) revenue += order.total;
      final sameDay =
          order.createdAt.year == now.year &&
          order.createdAt.month == now.month &&
          order.createdAt.day == now.day;
      if (sameDay) {
        todayOrders++;
        if (paid && valid) todayRevenue += order.total;
      }
    }
    return AdminStats(
      totalOrders: orders.length,
      incoming: orders
          .where((o) => o.status == OrderStatus.pendingConfirmation)
          .length,
      processing: orders
          .where(
            (o) =>
                o.status == OrderStatus.confirmed ||
                o.status == OrderStatus.preparing,
          )
          .length,
      ready: orders
          .where(
            (o) =>
                o.status == OrderStatus.readyForPickup ||
                o.status == OrderStatus.outForDelivery,
          )
          .length,
      completed: orders.where((o) => o.status == OrderStatus.completed).length,
      cancelled: orders
          .where(
            (o) =>
                o.status == OrderStatus.cancelled ||
                o.status == OrderStatus.rejected,
          )
          .length,
      revenue: revenue,
      todayOrders: todayOrders,
      todayRevenue: todayRevenue,
    );
  }
}
