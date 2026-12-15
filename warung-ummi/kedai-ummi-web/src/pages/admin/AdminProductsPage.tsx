import { useMemo, useState } from "react";
import { Package, Search } from "lucide-react";
import { useStore } from "../../data/store";
import { cn, formatRupiah } from "../../data/utils";
import { ProductImage } from "../../components/ProductImage";
import { useToast } from "../../components/Toast";

export function AdminProductsPage() {
  const { data, toggleProductAvailability } = useStore();
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState("all");

  const categoryById = useMemo(
    () => new Map(data.categories.map((category) => [category.id, category])),
    [data.categories],
  );

  const products = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return data.products
      .filter((product) => {
        const matchesCategory =
          categoryId === "all" || product.categoryId === categoryId;
        const matchesQuery =
          !normalized || product.name.toLowerCase().includes(normalized);
        return matchesCategory && matchesQuery;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [categoryId, data.products, query]);

  const available = data.products.filter((product) => product.available).length;

  return (
    <div className="admin-page">
      <header className="admin-page-head">
        <div>
          <span className="eyebrow">Katalog</span>
          <h1>
            Produk <em>kedai.</em>
          </h1>
          <p>Atur ketersediaan menu yang tampil di toko.</p>
        </div>
        <div className="admin-head-actions">
          <span className="stat-chip">
            <Package size={14} /> {available}/{data.products.length} tersedia
          </span>
        </div>
      </header>

      <div className="admin-toolbar">
        <div className="search-field compact">
          <Search size={15} />
          <input
            type="search"
            placeholder="Cari produk…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Cari produk"
          />
        </div>
        <span className="stat-chip">
          {products.length} produk ditampilkan
        </span>
      </div>

      <div className="category-row admin-category-row">
        <button
          type="button"
          className={cn("chip small", categoryId === "all" && "active")}
          onClick={() => setCategoryId("all")}
        >
          Semua
        </button>
        {data.categories.map((category) => (
          <button
            key={category.id}
            type="button"
            className={cn(
              "chip small",
              categoryId === category.id && "active",
            )}
            onClick={() => setCategoryId(category.id)}
          >
            {category.name}
          </button>
        ))}
      </div>

      <section className="panel admin-table-panel">
        <div className="table-wrap">
          <table className="data-table product-table">
            <thead>
              <tr>
                <th>Produk</th>
                <th>Kategori</th>
                <th>Harga dasar</th>
                <th>Varian</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td>
                    <div className="table-product">
                      <ProductImage
                        src={product.image}
                        alt={product.name}
                        emoji={product.emoji}
                        className="table-product-image"
                      />
                      <div>
                        <strong>{product.name}</strong>
                        <span>{product.description}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    {categoryById.get(product.categoryId)?.emoji}{" "}
                    {categoryById.get(product.categoryId)?.name ?? "—"}
                  </td>
                  <td>{formatRupiah(product.price)}</td>
                  <td>{product.variants.length} varian</td>
                  <td>
                    <span
                      className={
                        product.available
                          ? "availability-tag available"
                          : "availability-tag"
                      }
                    >
                      <i />
                      {product.available ? "Tersedia" : "Habis"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      onClick={() => {
                        toggleProductAvailability(product.id);
                        toast(
                          `${product.name} ditandai ${
                            product.available ? "habis" : "tersedia"
                          }`,
                        );
                      }}
                    >
                      {product.available ? "Tandai habis" : "Tandai tersedia"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {products.length === 0 && (
          <div className="empty-state small">
            <Search size={22} strokeWidth={1.4} />
            <h3>Produk tidak ditemukan</h3>
            <p>Ubah kata kunci atau kategori.</p>
          </div>
        )}
      </section>
    </div>
  );
}
