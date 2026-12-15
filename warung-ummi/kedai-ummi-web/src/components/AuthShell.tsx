import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { ArrowLeft, Star } from "lucide-react";
import { BowlScene } from "../three/BowlSceneLazy";
import { Logo } from "./Layout";

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string;
  title: ReactNode;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="auth-page">
      <div className="auth-main">
        <div className="auth-topbar">
          <Link to="/" className="header-logo">
            <Logo />
          </Link>
          <Link to="/" className="back-link">
            <ArrowLeft size={15} /> Beranda
          </Link>
        </div>

        <div className="auth-form-wrap">
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p className="auth-subtitle">{subtitle}</p>
          {children}
          <div className="auth-footer">{footer}</div>
        </div>

        <div className="auth-baseline">
          <span>Kedai Ummi · Bandung</span>
          <span>React · Three.js</span>
        </div>
      </div>

      <aside className="auth-visual">
        <BowlScene className="auth-scene" variant="auth" />
        <div className="auth-visual-copy">
          <span className="auth-rating">
            <Star size={13} fill="currentColor" /> 4.9 · 1.200+ pesanan
          </span>
          <blockquote>
            “Rasa rumahan yang tidak perlu jauh-jauh dicari.”
          </blockquote>
          <span className="auth-visual-meta">
            Dine-in · Takeaway · Delivery
          </span>
        </div>
        <span className="auth-visual-tag">Live 3D</span>
      </aside>
    </div>
  );
}
