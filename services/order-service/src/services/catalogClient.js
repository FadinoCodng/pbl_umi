const CATALOG_SERVICE_URL = (
  process.env.CATALOG_SERVICE_URL || 'http://localhost:3002'
).replace(/\/+$/, '');

const CATALOG_TIMEOUT_MS = Number(process.env.CATALOG_TIMEOUT_MS || 5000);

export class CatalogUnavailableError extends Error {
  constructor(message = 'Catalog Service tidak dapat dijangkau saat ini.') {
    super(message);
    this.name = 'CatalogUnavailableError';
    this.statusCode = 503;
  }
}

async function requestCatalog(path) {
  let response;
  try {
    response = await fetch(`${CATALOG_SERVICE_URL}${path}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(CATALOG_TIMEOUT_MS),
    });
  } catch (err) {
    throw new CatalogUnavailableError(
      `Gagal terhubung ke Catalog Service (${err.message}).`
    );
  }

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new CatalogUnavailableError(
      `Catalog Service merespons dengan status ${response.status}.`
    );
  }
  return response.json();
}

export async function fetchStoreSettings() {
  const data = await requestCatalog('/api/settings');
  if (!data) {
    throw new CatalogUnavailableError('Pengaturan toko belum tersedia di Catalog Service.');
  }
  return data;
}

export async function fetchProductById(productId) {
  if (!productId) return null;
  return requestCatalog(`/api/products/${encodeURIComponent(productId)}`);
}

export async function fetchActiveTables() {
  const data = await requestCatalog('/api/tables?active=true');
  return Array.isArray(data) ? data : [];
}

export async function fetchCategories() {
  const data = await requestCatalog('/api/categories');
  return Array.isArray(data) ? data : [];
}
