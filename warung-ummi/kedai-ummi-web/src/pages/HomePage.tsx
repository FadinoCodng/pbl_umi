import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Bike,
  Clock,
  MapPin,
  Sparkles,
  Star,
  UtensilsCrossed,
} from "lucide-react";
import { useStore } from "../data/store";
import { formatRupiah } from "../data/utils";
import { ProductCard } from "../components/ProductCard";
import { Reveal } from "../components/Reveal";
import { BowlScene } from "../three/BowlSceneLazy";

const featuredIds = [
  "prod-kebab",
  "prod-mie-ayam",
  "prod-nasi-goreng",
  "prod-es-jeruk",
];

export function HomePage() {
  const { data } = useStore();
  const categoryById = new Map(
    data.categories.map((category) => [category.id, category.name]),
  );
  const featured = featuredIds
    .map((id) => data.products.find((product) => product.id === id))
    .filter((product): product is NonNullable<typeof product> =>
      Boolean(product),
    );
  const showcase = data.products.find(
    (product) => product.id === "prod-mie-ayam",
  );

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-grain" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <motion.span
              className="hero-eyebrow"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
              <i className={data.settings.isOpen ? "live-dot" : "live-dot off"} />
              {data.settings.name} · Bandung
              <span className="hero-eyebrow-sep">/</span>
              {data.settings.isOpen ? "Buka sekarang" : "Sedang tutup"}
            </motion.span>

            <motion.h1
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.85,
                delay: 0.08,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              Rasa rumahan,
              <br />
              disajikan <em>sederhana.</em>
            </motion.h1>

            <motion.p
              className="hero-lead"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.8,
                delay: 0.18,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              Makanan yang dimasak pelan-pelan, dengan bahan segar dari dapur
              kami di Bandung. Pesan untuk meja, dibungkus, atau diantar ke
              pintu.
            </motion.p>

            <motion.div
              className="hero-actions"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.8,
                delay: 0.26,
                ease: [0.16, 1, 0.3, 1],
              }}
            >
              <Link to="/menu" className="btn btn-dark">
                Lihat menu
                <ArrowRight size={16} />
              </Link>
              <a href="/#cerita" className="btn btn-ghost">
                Kenali kami
                <ArrowUpRight size={16} />
              </a>
            </motion.div>

            <motion.div
              className="hero-stats"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.9, delay: 0.4 }}
            >
              <div>
                <strong>{data.products.length}</strong>
                <span>Menu pilihan</span>
              </div>
              <div>
                <strong>3</strong>
                <span>Cara menikmati</span>
              </div>
              <div>
                <strong>09–21</strong>
                <span>Setiap hari</span>
              </div>
            </motion.div>
          </div>

          <motion.div
            className="hero-visual"
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              duration: 1.1,
              delay: 0.15,
              ease: [0.16, 1, 0.3, 1],
            }}
          >
            <div className="hero-orbit" aria-hidden="true" />
            <div className="hero-orbit orbit-inner" aria-hidden="true" />
            <BowlScene className="hero-scene" />

            <div className="scene-tag scene-tag-top">
              <span className="scene-rating">
                <Star size={13} fill="currentColor" /> 4.9
              </span>
              <span className="scene-tag-copy">
                <strong>Mie Ayam Komplit</strong>
                <small>favorit hari ini</small>
              </span>
            </div>

            <div className="scene-tag scene-tag-bottom">
              <span className="scene-live">
                <i /> Live 3D · Three.js
              </span>
              <span className="scene-hint">Gerakkan kursor</span>
            </div>
          </motion.div>
        </div>
      </section>

      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[...data.categories, ...data.categories].map((category, index) => (
            <span className="marquee-item" key={`${category.id}-${index}`}>
              <span>{category.emoji}</span>
              {category.name}
              <i>✳</i>
            </span>
          ))}
        </div>
      </div>

      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <div>
              <span className="eyebrow">Paling sering dipesan</span>
              <h2>
                Menu yang bikin <em>kembali.</em>
              </h2>
            </div>
            <Link to="/menu" className="link-arrow">
              Lihat semua menu
              <ArrowRight size={15} />
            </Link>
          </Reveal>

          <div className="product-grid">
            {featured.map((product, index) => (
              <Reveal key={product.id} delay={index * 0.06}>
                <ProductCard
                  product={product}
                  categoryName={
                    categoryById.get(product.categoryId) ?? "Menu"
                  }
                />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-tight" id="cerita">
        <div className="container story">
          <Reveal className="story-media">
            <img
              src="/products/mie-ayam.jpg"
              alt="Mie ayam hangat dari Kedai Ummi"
              loading="lazy"
            />
            <div className="story-media-card">
              <span className="eyebrow">Hari ini</span>
              <strong>{showcase?.name ?? "Mie Ayam"}</strong>
              <div>
                <span>{formatRupiah(showcase?.price ?? 8000)}</span>
                <Link to={`/menu/${showcase?.id ?? "prod-mie-ayam"}`}>
                  Pesan <ArrowUpRight size={13} />
                </Link>
              </div>
            </div>
            <span className="story-badge">
              <Sparkles size={14} /> Dimasak harian
            </span>
          </Reveal>

          <Reveal className="story-copy" delay={0.1}>
            <span className="eyebrow">Cerita kami</span>
            <h2>
              Dapur kecil,
              <br />
              <em>perhatian besar.</em>
            </h2>
            <p>
              Kedai Ummi lahir dari kebiasaan memasak untuk keluarga. Resepnya
              sederhana: bahan yang segar, bumbu yang ditumbuk sendiri, dan
              waktu yang cukup untuk setiap masakan.
            </p>
            <p>
              Hari ini kami melayani makan di tempat, takeaway, dan pengantaran
              di Bandung — dengan menu yang sama seperti yang kami santap di
              rumah.
            </p>
            <div className="story-stats">
              <div>
                <span>01</span>
                <strong>Bahan segar</strong>
                <small>Dibeli setiap pagi</small>
              </div>
              <div>
                <span>02</span>
                <strong>Dimasak harian</strong>
                <small>Tanpa stok lama</small>
              </div>
              <div>
                <span>03</span>
                <strong>Tiga layanan</strong>
                <small>Dine-in, takeaway, delivery</small>
              </div>
            </div>
            <Link to="/menu" className="link-arrow">
              Kenali menu kami
              <ArrowRight size={15} />
            </Link>
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <div>
              <span className="eyebrow">Cara menikmati</span>
              <h2>Tiga langkah, satu rasa.</h2>
            </div>
            <span className="section-note">
              <Clock size={14} /> Rata-rata siap dalam 15 menit
            </span>
          </Reveal>

          <div className="steps">
            {[
              {
                icon: <UtensilsCrossed size={20} />,
                title: "Pilih menu",
                body: "Jelajahi menu, pilih varian dan catatan khusus sesuai selera.",
              },
              {
                icon: <MapPin size={20} />,
                title: "Tentukan layanan",
                body: "Makan di tempat, ambil sendiri, atau minta diantar kurir kami.",
              },
              {
                icon: <Bike size={20} />,
                title: "Kami siapkan",
                body: "Dapur menyiapkan pesanan dan Anda bisa memantau statusnya.",
              },
            ].map((step, index) => (
              <Reveal key={step.title} className="step" delay={index * 0.08}>
                <div className="step-top">
                  <span className="step-number">0{index + 1}</span>
                  <span className="step-icon">{step.icon}</span>
                </div>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="quote-section">
        <div className="container quote-inner">
          <Reveal>
            <span className="quote-mark">“</span>
            <blockquote>
              Makanan yang baik tidak perlu banyak penjelasan. Cukup hangat,
              jujur, dan dibuat dengan <em>perhatian.</em>
            </blockquote>
            <span className="quote-author">— Ummi, pendiri Kedai Ummi</span>
          </Reveal>
        </div>
      </section>

      <section className="cta-section">
        <div className="container cta-inner">
          <Reveal>
            <span className="eyebrow light">Siap makan?</span>
            <h2>
              Meja Anda <em>menunggu.</em>
            </h2>
            <p>
              Pesan sekarang dan nikmati makanan hangat dari dapur Kedai Ummi.
            </p>
            <div className="cta-actions">
              <Link to="/menu" className="btn btn-light">
                Pesan sekarang
                <ArrowRight size={16} />
              </Link>
              <a
                href={`https://wa.me/62${data.settings.phone.replace(/^0/, "")}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-outline-light"
              >
                Tanya via WhatsApp
              </a>
            </div>
          </Reveal>
          <div className="cta-foot">
            <span>
              <MapPin size={14} /> {data.settings.address}
            </span>
            <span>
              <Clock size={14} /> {data.settings.openHours}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
