import 'dart:convert';
import 'dart:typed_data';

import 'package:http/http.dart' as http;

import '../core/config/api_config.dart';
import 'models.dart';

class ApiException implements Exception {
  const ApiException(this.statusCode, this.message);

  final int statusCode;
  final String message;

  @override
  String toString() => message;
}

class AuthSession {
  const AuthSession({required this.token, required this.user});

  final String token;
  final AppUser user;
}

/// REST client untuk berkomunikasi dengan API Gateway Kedai Ummi.
class ApiClient {
  ApiClient({
    String? baseUrl,
    http.Client? httpClient,
    this.tokenProvider,
  }) : baseUrl = baseUrl ?? ApiConfig.baseUrl,
       _client = httpClient ?? http.Client();

  final String baseUrl;
  final http.Client _client;
  final String? Function()? tokenProvider;

  Map<String, String> _headers({bool jsonBody = false}) {
    final token = tokenProvider?.call();
    return {
      if (jsonBody) 'Content-Type': 'application/json',
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  Uri _uri(String path, [Map<String, String>? query]) {
    final uri = Uri.parse('$baseUrl$path');
    return query == null || query.isEmpty
        ? uri
        : uri.replace(queryParameters: query);
  }

  dynamic _decodeResponse(http.Response response) {
    if (response.statusCode == 204 || response.body.isEmpty) {
      if (response.statusCode >= 400) {
        throw ApiException(response.statusCode, 'Permintaan gagal (${response.statusCode}).');
      }
      return null;
    }

    dynamic decoded;
    try {
      decoded = jsonDecode(response.body);
    } catch (_) {
      if (response.statusCode >= 400) {
        throw ApiException(
          response.statusCode,
          'Kesalahan server (${response.statusCode}).',
        );
      }
      return response.body;
    }

    if (response.statusCode >= 400) {
      final msg = decoded is Map && decoded['error'] != null
          ? decoded['error'].toString()
          : 'Permintaan gagal (${response.statusCode}).';
      throw ApiException(response.statusCode, msg);
    }
    return decoded;
  }

  Future<dynamic> _get(String path, [Map<String, String>? query]) async {
    final res = await _client.get(_uri(path, query), headers: _headers());
    return _decodeResponse(res);
  }

  Future<dynamic> _post(String path, Map<String, dynamic> body) async {
    final res = await _client.post(
      _uri(path),
      headers: _headers(jsonBody: true),
      body: jsonEncode(body),
    );
    return _decodeResponse(res);
  }

  Future<dynamic> _patch(String path, Map<String, dynamic> body) async {
    final res = await _client.patch(
      _uri(path),
      headers: _headers(jsonBody: true),
      body: jsonEncode(body),
    );
    return _decodeResponse(res);
  }

  Future<void> _delete(String path) async {
    final res = await _client.delete(_uri(path), headers: _headers());
    _decodeResponse(res);
  }

  // ---------------------------------------------------------------- AUTH

  Future<AuthSession> login(String identifier, String password) async {
    final data = Map<String, dynamic>.from(
      await _post('/api/auth/login', {
        'identifier': identifier.trim(),
        'password': password,
      }) as Map,
    );
    return AuthSession(
      token: data['token'] as String,
      user: AppUser.fromJson(Map<String, dynamic>.from(data['user'] as Map)),
    );
  }

  Future<AuthSession> register({
    required String name,
    required String email,
    required String phone,
    required String password,
  }) async {
    final data = Map<String, dynamic>.from(
      await _post('/api/auth/register', {
        'name': name.trim(),
        'email': email.trim(),
        'phone': phone.trim(),
        'password': password,
      }) as Map,
    );
    return AuthSession(
      token: data['token'] as String,
      user: AppUser.fromJson(Map<String, dynamic>.from(data['user'] as Map)),
    );
  }

  Future<AuthSession> loginAsGuest() async {
    final data = Map<String, dynamic>.from(
      await _post('/api/auth/guest', const {}) as Map,
    );
    return AuthSession(
      token: data['token'] as String,
      user: AppUser.fromJson(Map<String, dynamic>.from(data['user'] as Map)),
    );
  }

  Future<AppUser> fetchMe() async {
    final data = Map<String, dynamic>.from(await _get('/api/auth/me') as Map);
    return AppUser.fromJson(data);
  }

  Future<AppUser> updateProfile({
    required String name,
    required String phone,
  }) async {
    final data = Map<String, dynamic>.from(
      await _patch('/api/auth/me', {
        'name': name.trim(),
        'phone': phone.trim(),
      }) as Map,
    );
    return AppUser.fromJson(data);
  }

  // ---------------------------------------------------------------- ADDRESSES

  Future<List<Address>> fetchAddresses() async {
    final list = await _get('/api/addresses') as List<dynamic>;
    return list
        .map((e) => Address.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  Future<Address> createAddress(Address address) async {
    final data = Map<String, dynamic>.from(
      await _post('/api/addresses', address.toJson()) as Map,
    );
    return Address.fromJson(data);
  }

  Future<Address> updateAddress(Address address) async {
    final data = Map<String, dynamic>.from(
      await _patch('/api/addresses/${address.id}', address.toJson()) as Map,
    );
    return Address.fromJson(data);
  }

  Future<void> deleteAddress(String id) => _delete('/api/addresses/$id');

  // ---------------------------------------------------------------- CATALOG

  Future<List<Category>> fetchCategories() async {
    final list = await _get('/api/categories') as List<dynamic>;
    return list
        .map((e) => Category.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  Future<Category> createCategory(Category category) async {
    final data = Map<String, dynamic>.from(
      await _post('/api/categories', category.toJson()) as Map,
    );
    return Category.fromJson(data);
  }

  Future<Category> updateCategory(Category category) async {
    final data = Map<String, dynamic>.from(
      await _patch('/api/categories/${category.id}', category.toJson()) as Map,
    );
    return Category.fromJson(data);
  }

  Future<void> deleteCategory(String id) => _delete('/api/categories/$id');

  Future<List<Product>> fetchProducts() async {
    final list = await _get('/api/products') as List<dynamic>;
    return list
        .map((e) => Product.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  Future<Product> createProduct(Product product) async {
    final data = Map<String, dynamic>.from(
      await _post('/api/products', product.toJson()) as Map,
    );
    return Product.fromJson(data);
  }

  Future<Product> updateProduct(Product product) async {
    final data = Map<String, dynamic>.from(
      await _patch('/api/products/${product.id}', product.toJson()) as Map,
    );
    return Product.fromJson(data);
  }

  Future<void> deleteProduct(String id) => _delete('/api/products/$id');

  Future<List<TableSpot>> fetchTables() async {
    final list = await _get('/api/tables') as List<dynamic>;
    return list
        .map((e) => TableSpot.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  Future<TableSpot> createTable(TableSpot table) async {
    final data = Map<String, dynamic>.from(
      await _post('/api/tables', table.toJson()) as Map,
    );
    return TableSpot.fromJson(data);
  }

  Future<TableSpot> updateTable(TableSpot table) async {
    final data = Map<String, dynamic>.from(
      await _patch('/api/tables/${table.id}', table.toJson()) as Map,
    );
    return TableSpot.fromJson(data);
  }

  Future<void> deleteTable(String id) => _delete('/api/tables/$id');

  Future<StoreSettings> fetchSettings() async {
    final data = Map<String, dynamic>.from(await _get('/api/settings') as Map);
    return StoreSettings.fromJson(data);
  }

  Future<StoreSettings> updateSettings(StoreSettings settings) async {
    final data = Map<String, dynamic>.from(
      await _patch('/api/settings', settings.toJson()) as Map,
    );
    return StoreSettings.fromJson(data);
  }

  // ---------------------------------------------------------------- ZONES & COURIERS

  Future<List<DeliveryZone>> fetchZones() async {
    final list = await _get('/api/zones') as List<dynamic>;
    return list
        .map((e) => DeliveryZone.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  Future<DeliveryZone> createZone(DeliveryZone zone) async {
    final data = Map<String, dynamic>.from(
      await _post('/api/zones', zone.toJson()) as Map,
    );
    return DeliveryZone.fromJson(data);
  }

  Future<DeliveryZone> updateZone(DeliveryZone zone) async {
    final data = Map<String, dynamic>.from(
      await _patch('/api/zones/${zone.id}', zone.toJson()) as Map,
    );
    return DeliveryZone.fromJson(data);
  }

  Future<void> deleteZone(String id) => _delete('/api/zones/$id');

  Future<List<Courier>> fetchCouriers() async {
    final list = await _get('/api/couriers') as List<dynamic>;
    return list
        .map((e) => Courier.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
  }

  Future<Courier> createCourier(Courier courier) async {
    final data = Map<String, dynamic>.from(
      await _post('/api/couriers', courier.toJson()) as Map,
    );
    return Courier.fromJson(data);
  }

  Future<Courier> updateCourier(Courier courier) async {
    final data = Map<String, dynamic>.from(
      await _patch('/api/couriers/${courier.id}', courier.toJson()) as Map,
    );
    return Courier.fromJson(data);
  }

  Future<void> deleteCourier(String id) => _delete('/api/couriers/$id');

  // ---------------------------------------------------------------- ORDERS

  Future<List<Order>> fetchOrders() async {
    final list = await _get('/api/orders') as List<dynamic>;
    return list
        .map((e) => Order.fromJson(Map<String, dynamic>.from(e as Map)))
        .toList();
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
    final data = Map<String, dynamic>.from(
      await _post('/api/orders', {
        'customerName': user.name,
        'customerPhone': user.phone,
        'serviceType': serviceType.name,
        'tableCode': tableCode,
        'addressText': addressText,
        'zoneId': zone?.id,
        'paymentMethod': paymentMethod.name,
        'note': note,
        'items': items
            .map(
              (item) => {
                'productId': item.productId,
                'name': item.name,
                'image': item.image,
                'emoji': item.emoji,
                'variantName': item.variantName,
                'unitPrice': item.unitPrice,
                'qty': item.qty,
                'note': item.note,
                'customization': item.customization,
                'serviceType': ?item.serviceType?.name,
              },
            )
            .toList(),
      }) as Map,
    );
    return Order.fromJson(data);
  }

  Future<Order> updateOrderStatus(
    String orderId,
    OrderStatus status, {
    String? note,
    String? courierId,
    String? rejectionReason,
  }) async {
    final data = Map<String, dynamic>.from(
      await _patch('/api/orders/$orderId/status', {
        'status': status.name,
        'note': ?note,
        'courierId': ?courierId,
        'rejectionReason': ?rejectionReason,
      }) as Map,
    );
    return Order.fromJson(data);
  }

  Future<Order> verifyPayment(String orderId, bool approved) async {
    final data = Map<String, dynamic>.from(
      await _patch('/api/orders/$orderId/payment', {
        'paymentStatus': approved ? 'paid' : 'rejected',
      }) as Map,
    );
    return Order.fromJson(data);
  }

  Future<Order> cancelOrder(String orderId) async {
    final data = Map<String, dynamic>.from(
      await _post('/api/orders/$orderId/cancel', {
        'note': 'Dibatalkan oleh pelanggan.',
      }) as Map,
    );
    return Order.fromJson(data);
  }

  Future<Order> uploadPaymentProof(
    String orderId, {
    required Uint8List bytes,
    required String filename,
  }) async {
    final request = http.MultipartRequest(
      'POST',
      _uri('/api/orders/$orderId/payment-proof'),
    );
    request.headers.addAll(_headers());
    request.files.add(
      http.MultipartFile.fromBytes('file', bytes, filename: filename),
    );
    final streamed = await _client.send(request);
    final response = await http.Response.fromStream(streamed);
    final data = Map<String, dynamic>.from(_decodeResponse(response) as Map);
    return Order.fromJson(data);
  }
}
