import type { MouseEvent } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import type { Product } from "../data/types";
import { formatRupiah } from "../data/utils";
import { useStore } from "../data/store";
import { useToast } from "./Toast";
import { ProductImage } from "./ProductImage";
import { useAuthGate } from "./useAuthGate";

export function ProductCard({
  product,
  categoryName,
}: {
  product: Product;
  categoryName: string;
}) {
  const { addToCart, data, currentUser } = useStore();
  const { toast } = useToast();
  const requireAuth = useAuthGate();

  const quickAdd = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!product.available) return;
    if (!requireAuth("Masuk untuk menambahkan menu ke keranjang.")) return;
    const variant = product.variants[0];
    addToCart({
      productId: product.id,
      name: product.name,
      image: product.image,
      emoji: product.emoji,
      variantId: variant?.id,
      variantName: variant?.name,
      unitPrice: product.price + (variant?.priceDelta ?? 0),
      qty: 1,
      note: "",
    });
    toast(`${product.name} masuk keranjang`);
  };

  return (
    <article className="product-card">
      <div className="product-card-media">
        <Link
          to={`/menu/${product.id}`}
          className="product-card-link"
          aria-label={`Lihat ${product.name}`}
        >
          <ProductImage
            src={product.image}
            alt={product.name}
            emoji={product.emoji}
          />
        </Link>
        {!product.available && <span className="sold-out">Habis</span>}
        {product.available && data.settings.isOpen && (
          <button
            type="button"
            className="quick-add"
            onClick={quickAdd}
            aria-label={
              currentUser
                ? `Tambah ${product.name} ke keranjang`
                : `Masuk untuk menambah ${product.name} ke keranjang`
            }
          >
            <Plus size={17} />
          </button>
        )}
      </div>
      <div className="product-card-body">
        <span className="product-card-cat">{categoryName}</span>
        <div className="product-card-row">
          <Link to={`/menu/${product.id}`} className="product-card-name">
            {product.name}
          </Link>
          <span className="product-card-price">
            {formatRupiah(product.price)}
          </span>
        </div>
      </div>
    </article>
  );
}
