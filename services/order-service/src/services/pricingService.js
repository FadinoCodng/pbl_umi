import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PRICES_PATH = path.join(__dirname, '..', 'data', 'assembly-prices.json');
const assemblyPrices = JSON.parse(fs.readFileSync(PRICES_PATH, 'utf8'));

function normalizeText(value) {
  return String(value || '').trim().toLowerCase();
}

function isDrinkCategory(categoryName) {
  const name = normalizeText(categoryName);
  return (
    name.includes('es') ||
    name.includes('jeruk') ||
    name.includes('juice') ||
    name.includes('minum') ||
    name.includes('kopi') ||
    name.includes('teh')
  );
}

export function getAssemblySpec(productId, categoryName = '') {
  if (assemblyPrices.products[productId]) {
    return assemblyPrices.products[productId];
  }
  return isDrinkCategory(categoryName)
    ? assemblyPrices.defaults.beverage
    : assemblyPrices.defaults.food;
}

/**
 * Parse customization string produced by Flutter AssemblyPage:
 * e.g. "Takeaway • Kertas Nasi • Nasi Goreng, Telur Mata Sapi, Sambal"
 */
export function parseCustomizationSummary(summary) {
  const raw = String(summary || '').trim();
  if (!raw) return [];
  const parts = raw
    .split('•')
    .map((p) => p.trim())
    .filter(Boolean);
  const segment = parts.length >= 3 ? parts[parts.length - 1] : raw;
  return segment
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Resolve item variant, assembly customizations, and authoritative unitPrice.
 * Matches warung-ummi/lib/features/assembly/engine/price_calculation_service.dart.
 */
export function calculateItemPricing({
  rawItem,
  product,
  categoryName = '',
}) {
  const variants = Array.isArray(product.variants) ? product.variants : [];
  let matchedVariant = null;

  if (rawItem.variantId) {
    matchedVariant =
      variants.find((v) => v.id === String(rawItem.variantId)) || null;
  }
  if (!matchedVariant && rawItem.variantName) {
    const targetName = normalizeText(rawItem.variantName);
    matchedVariant =
      variants.find((v) => normalizeText(v.name) === targetName) || null;
  }

  const variantDelta = matchedVariant ? Number(matchedVariant.priceDelta || 0) : 0;
  const spec = getAssemblySpec(product.id, categoryName);
  const includedIngredientId = matchedVariant
    ? spec.variantIngredients?.[matchedVariant.id] || null
    : null;

  const ingredientsMap = spec.ingredients || {};
  const byName = new Map();
  for (const [id, info] of Object.entries(ingredientsMap)) {
    byName.set(normalizeText(info.name), { id, ...info });
  }

  const resolvedCustomizations = [];
  const seenIds = new Set();

  if (Array.isArray(rawItem.customizations) && rawItem.customizations.length > 0) {
    for (const c of rawItem.customizations) {
      const reqId = normalizeText(c.ingredientId || c.id);
      const reqName = normalizeText(c.ingredientName || c.name);
      let ing = reqId && ingredientsMap[reqId]
        ? { id: reqId, ...ingredientsMap[reqId] }
        : byName.get(reqName);

      if (!ing) {
        ing = {
          id: reqId || reqName.replace(/\s+/g, '-') || 'custom',
          name: String(c.ingredientName || c.name || reqId || 'Tambahan'),
          group: String(c.ingredientGroup || c.group || 'topping'),
          price: Math.max(0, Number(c.unitPrice ?? c.price ?? 0)),
        };
      }

      if (seenIds.has(ing.id)) continue;
      seenIds.add(ing.id);

      const includedInVariant = ing.id === includedIngredientId;
      resolvedCustomizations.push({
        ingredientId: ing.id,
        ingredientName: ing.name,
        ingredientGroup: ing.group || 'topping',
        unitPrice: includedInVariant ? 0 : Number(ing.price || 0),
        includedInVariant,
      });
    }
  } else if (rawItem.customization) {
    const names = parseCustomizationSummary(rawItem.customization);
    for (const ingName of names) {
      const key = normalizeText(ingName);
      const ing = byName.get(key) || {
        id: key.replace(/\s+/g, '-'),
        name: ingName,
        group: 'topping',
        price: 0,
      };
      if (seenIds.has(ing.id)) continue;
      seenIds.add(ing.id);

      const includedInVariant = ing.id === includedIngredientId;
      resolvedCustomizations.push({
        ingredientId: ing.id,
        ingredientName: ing.name,
        ingredientGroup: ing.group || 'topping',
        unitPrice: includedInVariant ? 0 : Number(ing.price || 0),
        includedInVariant,
      });
    }
  }

  const customizationTotal = resolvedCustomizations.reduce(
    (sum, c) => sum + c.unitPrice,
    0
  );
  const unitPrice = Number(product.price || 0) + variantDelta + customizationTotal;
  const qty = Math.max(1, Number(rawItem.qty ?? 1));

  return {
    productId: product.id,
    name: product.name,
    image: String(product.image || rawItem.image || ''),
    emoji: String(product.emoji || rawItem.emoji || '🍽️'),
    variantId: matchedVariant ? matchedVariant.id : (rawItem.variantId || null),
    variantName: matchedVariant
      ? matchedVariant.name
      : (rawItem.variantName ? String(rawItem.variantName) : null),
    unitPrice,
    qty,
    lineTotal: unitPrice * qty,
    note: String(rawItem.note || ''),
    customizationSummary: String(
      rawItem.customization ||
        resolvedCustomizations.map((c) => c.ingredientName).join(', ')
    ),
    serviceType: rawItem.serviceType ? String(rawItem.serviceType) : null,
    customizations: resolvedCustomizations,
  };
}
