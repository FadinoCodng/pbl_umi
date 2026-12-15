import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChefHat,
  Clock,
  Leaf,
  LogIn,
  PackageCheck,
  ShoppingBag,
} from "lucide-react";
import { useStore } from "../data/store";
import { formatRupiah } from "../data/utils";
import { QuantityStepper } from "../components/QuantityStepper";
import { ProductImage } from "../components/ProductImage";
import { ProductCard } from "../components/ProductCard";
import { Reveal } from "../components/Reveal";
import { useToast } from "../components/Toast";
import { useCartUI } from "../components/Layout";
import { useAuthGate } from "../components/useAuthGate";

export function ProductPage() {
  const { id } = useParams();
  const { data, addToCart, currentUser } = useStore();
  const { toast } = useToast();
  const { setOpen } = useCartUI();
  const requireAuth = useAuthGate();

  const product = data.products.find((item) => item.id === id);
  const [variantId, setVariantId] = useState<string | undefined>(
    product?.variants[0]?.id,
  );
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");

  useEffect(() => {
    setVariantId(product?.variants[0]?.id);
    setQty(1);
    setNote("");
  }, [product?.id, product?.variants]);

  const category = data.categories.find(
    (item) => item.id === product?.categoryId,
  );

  const related = useMemo(() => {
    if (!product) return [];
    const sameCategory = data.products.filter(
      (item) =>
        item.id !== product.id && item.categoryId === product.categoryId,
    );
    const others = data.products.filter(
      (item) =>
        item.id !== product.id && item.categoryId !== product.categoryId,
    );
    return [...sameCategory, ...others].slice(0, 3);
  }, [data.products, product]);

  if (!product) {
    return (
      <div className="container not-found">
        <span className="eyebrow">Tidak ditemukan</span>
        <h1>Menu ini sudah tidak tersedia.</h1>
        <Link to="/menu" className="btn btn-dark">
          Kembali ke menu
          <ArrowRight size={16} />
        </Link>
      </div>
    );
  }

  const variant = product.variants.find((item) => item.id === variantId);
  const unitPrice = product.price + (variant?.priceDelta ?? 0);
  const soldOut = !product.available;
  const closed = !data.settings.isOpen;

  const add = () => {
    if (soldOut) return;
    if (!requireAuth("Masuk untuk menambahkan menu ke keranjang.")) return;
    addToCart({
      productId: product.id,
      name: product.name,
      image: product.image,
      emoji: product.emoji,
      variantId: variant?.id,
      variantName: variant?.name,
      unitPrice,
      qty,
      note: note.trim(),
    });
    toast(`${qty}× ${product.name} masuk keranjang`);
    setOpen(true);
  };

  return (
    <div className="product-page">
      <div className="container">
        <div className="breadcrumb">
          <Link to="/menu" className="back-link">
            <ArrowLeft size={15} /> Menu
          </Link>
          <span>/</span>
          {category && category.name !== product.name && (
            <>
              <span>{category.name}</span>
              <span>/</span>
            </>
          )}
          <span className="breadcrumb-current">{product.name}</span>
        </div>

        <div className="product-detail">
          <Reveal className="product-gallery">
            <div className="product-hero-image">
              <ProductImage
                src={product.image}
                alt={product.name}
                emoji={product.emoji}
                eager
              />
              <span className="photo-label">
                <span>{product.emoji}</span> Foto menu
              </span>
              {soldOut && <span className="sold-out large">Habis</span>}
            </div>
            <div className="product-gallery-strip">
              <div>
                <Leaf size={15} />
                <span>Bahan segar</span>
              </div>
              <div>
                <ChefHat size={15} />
                <span>Dimasak saat dipesan</span>
              </div>
              <div>
                <PackageCheck size={15} />
                <span>Kemasan aman</span>
              </div>
            </div>
          </Reveal>

          <Reveal className="product-info" delay={0.08}>
            <div className="product-info-top">
              <span className="eyebrow">
                {category?.emoji} {category?.name}
              </span>
              <span className="availability">
                <i className={soldOut ? "off" : ""} />
                {soldOut ? "Sedang habis" : "Tersedia"}
              </span>
            </div>

            <h1>{product.name}</h1>
            <p className="product-desc">{product.description}</p>
            <span className="product-price">
              {formatRupiah(unitPrice)}
              <small>{variant ? ` · ${variant.name}` : ""}</small>
            </span>

            {product.variants.length > 0 && (
              <div className="option-group">
                <div className="option-head">
                  <span className="option-label">Pilih varian</span>
                  <span className="option-value">
                    {variant?.name ?? "Pilih satu"}
                  </span>
                </div>
                <div className="option-grid">
                  {product.variants.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={
                        item.id === variantId ? "option active" : "option"
                      }
                      onClick={() => setVariantId(item.id)}
                    >
                      <span>{item.name}</span>
                      <small>
                        {item.priceDelta === 0
                          ? formatRupiah(product.price)
                          : `+${formatRupiah(item.priceDelta)}`}
                      </small>
                      {item.id === variantId && <Check size={13} />}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="option-group">
              <div className="option-head">
                <span className="option-label">Jumlah</span>
                <span className="option-value">Maks. 99</span>
              </div>
              <div className="qty-row">
                <QuantityStepper value={qty} onChange={setQty} />
                <span className="qty-total">
                  {formatRupiah(unitPrice * qty)}
                </span>
              </div>
            </div>

            <div className="field">
              <label htmlFor="product-note">Catatan untuk dapur</label>
              <textarea
                id="product-note"
                placeholder="Contoh: tanpa saus, pedas sedang…"
                value={note}
                maxLength={140}
                rows={2}
                onChange={(event) => setNote(event.target.value)}
              />
              <span className="field-hint">{note.length}/140</span>
            </div>

            <button
              type="button"
              className="btn btn-dark btn-block btn-tall"
              onClick={add}
              disabled={soldOut}
            >
              {currentUser ? (
                <ShoppingBag size={17} />
              ) : (
                <LogIn size={17} />
              )}
              {soldOut
                ? "Menu sedang habis"
                : currentUser
                  ? `Tambah ke keranjang · ${formatRupiah(unitPrice * qty)}`
                  : `Masuk untuk memesan · ${formatRupiah(unitPrice * qty)}`}
            </button>

            {closed && (
              <p className="inline-note">
                <Clock size={14} />
                Kedai sedang tutup. Anda tetap bisa menyiapkan pesanan untuk
                nanti.
              </p>
            )}
          </Reveal>
        </div>

        {related.length > 0 && (
          <section className="related">
            <Reveal className="section-head">
              <div>
                <span className="eyebrow">Teman makan</span>
                <h2>Cocok dinikmati bersama.</h2>
              </div>
              <Link to="/menu" className="link-arrow">
                Semua menu <ArrowRight size={15} />
              </Link>
            </Reveal>
            <div className="product-grid grid-3">
              {related.map((item, index) => (
                <Reveal key={item.id} delay={index * 0.06}>
                  <ProductCard
                    product={item}
                    categoryName={
                      data.categories.find(
                        (categoryItem) => categoryItem.id === item.categoryId,
                      )?.name ?? "Menu"
                    }
                  />
                </Reveal>
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="mobile-buybar">
        <div>
          <span>{product.name}</span>
          <strong>{formatRupiah(unitPrice * qty)}</strong>
        </div>
        <button
          type="button"
          className="btn btn-dark btn-sm"
          onClick={add}
          disabled={soldOut}
        >
          {currentUser ? "Tambah" : "Masuk"}
          {currentUser ? <ShoppingBag size={15} /> : <LogIn size={15} />}
        </button>
      </div>
    </div>
  );
}
