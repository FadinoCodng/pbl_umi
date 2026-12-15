import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Info, Search, SlidersHorizontal, X } from "lucide-react";
import { useStore } from "../data/store";
import { ProductCard } from "../components/ProductCard";
import { Reveal } from "../components/Reveal";
import { cn } from "../data/utils";

type SortMode = "default" | "price-asc" | "price-desc";

export function MenuPage() {
  const { data, currentUser } = useStore();
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [sort, setSort] = useState<SortMode>("default");

  const categoryById = useMemo(
    () => new Map(data.categories.map((category) => [category.id, category])),
    [data.categories],
  );

  const products = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    let list = data.products.filter((product) => {
      const matchesCategory =
        categoryId === "all" || product.categoryId === categoryId;
      const matchesQuery =
        !normalized ||
        product.name.toLowerCase().includes(normalized) ||
        product.description.toLowerCase().includes(normalized) ||
        (categoryById.get(product.categoryId)?.name ?? "")
          .toLowerCase()
          .includes(normalized);
      return matchesCategory && matchesQuery;
    });

    if (sort === "price-asc") {
      list = [...list].sort((a, b) => a.price - b.price);
    } else if (sort === "price-desc") {
      list = [...list].sort((a, b) => b.price - a.price);
    } else {
      list = [...list].sort((a, b) => a.sortOrder - b.sortOrder);
    }
    return list;
  }, [categoryById, categoryId, data.products, query, sort]);

  const activeCategory =
    categoryId === "all" ? null : categoryById.get(categoryId);

  return (
    <div className="menu-page">
      <section className="page-hero">
        <div className="container">
          <Reveal>
            <span className="eyebrow">Menu · {data.products.length} pilihan</span>
            <h1>
              Semua yang hangat,
              <br />
              dalam <em>satu tempat.</em>
            </h1>
            <p>
              Dari kebab hingga jeruk hangat. Semua dimasak saat dipesan, dengan
              varian yang bisa Anda sesuaikan.
            </p>
          </Reveal>
        </div>
      </section>

      {!currentUser && (
        <div className="container">
          <div className="guest-note">
            <Info size={15} />
            <span>
              Anda menjelajah sebagai tamu. Lihat menu sepuasnya, masuk untuk
              memesan dan membuka keranjang.
            </span>
            <Link to="/login?next=/menu" className="guest-note-link">
              Masuk
              <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}

      <div className="menu-toolbar-wrap">
        <div className="container menu-toolbar">
          <div className="search-field">
            <Search size={16} />
            <input
              type="search"
              placeholder="Cari menu atau bahan…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Cari menu"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Bersihkan pencarian"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="sort-field">
            <SlidersHorizontal size={15} />
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortMode)}
              aria-label="Urutkan menu"
            >
              <option value="default">Pilihan kedai</option>
              <option value="price-asc">Harga terendah</option>
              <option value="price-desc">Harga tertinggi</option>
            </select>
          </div>
        </div>
      </div>

      <div className="container">
        <div className="category-row" role="tablist" aria-label="Kategori menu">
          <button
            type="button"
            role="tab"
            aria-selected={categoryId === "all"}
            className={cn("chip", categoryId === "all" && "active")}
            onClick={() => setCategoryId("all")}
          >
            Semua
          </button>
          {data.categories
            .filter((category) => category.active)
            .map((category) => (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={categoryId === category.id}
                className={cn("chip", categoryId === category.id && "active")}
                onClick={() => setCategoryId(category.id)}
              >
                <span>{category.emoji}</span>
                {category.name}
              </button>
            ))}
        </div>

        <div className="menu-meta">
          <span>
            {products.length} menu
            {activeCategory ? ` · ${activeCategory.name}` : ""}
          </span>
          <span className="menu-meta-line" />
          <span>Harga sudah termasuk pajak</span>
        </div>

        {products.length === 0 ? (
          <div className="empty-state">
            <Search size={24} strokeWidth={1.4} />
            <h3>Tidak ada menu yang cocok</h3>
            <p>Coba kata kunci lain atau lihat seluruh kategori.</p>
            <button
              type="button"
              className="btn btn-dark btn-sm"
              onClick={() => {
                setQuery("");
                setCategoryId("all");
              }}
            >
              Reset pencarian
            </button>
          </div>
        ) : (
          <div className="product-grid menu-grid">
            {products.map((product, index) => (
              <Reveal key={product.id} delay={(index % 4) * 0.04}>
                <ProductCard
                  product={product}
                  categoryName={
                    categoryById.get(product.categoryId)?.name ?? "Menu"
                  }
                />
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
