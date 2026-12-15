import { useState } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { ArrowRight, Eye, EyeOff, Lock, Mail, Phone, User } from "lucide-react";
import { useStore } from "../data/store";
import { AuthShell } from "../components/AuthShell";
import { useToast } from "../components/Toast";

function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//")
    ? value
    : null;
}

export function RegisterPage() {
  const { currentUser, register } = useStore();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get("next"));

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  if (currentUser) return <Navigate to={next ?? "/"} replace />;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (name.trim().length < 2) {
      setError("Nama minimal 2 karakter.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Format email belum valid.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 9) {
      setError("Nomor telepon belum valid.");
      return;
    }
    if (password.length < 6) {
      setError("Kata sandi minimal 6 karakter.");
      return;
    }
    const result = await register({ name, email, phone, password });
    if (!result.ok) {
      setError(result.error ?? "Tidak dapat mendaftar.");
      return;
    }
    toast("Akun berhasil dibuat");
    navigate(next ?? "/", { replace: true });
  };

  return (
    <AuthShell
      eyebrow="Daftar"
      title={
        <>
          Mulai dari <em>meja kami.</em>
        </>
      }
      subtitle="Buat akun pelanggan untuk memesan lebih cepat dan memantau setiap pesanan."
      footer={
        <>
          Sudah punya akun?{" "}
          <Link
            to={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}
          >
            Masuk di sini
          </Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="register-name">Nama lengkap</label>
          <div className="input-icon">
            <User size={16} />
            <input
              id="register-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nama Anda"
              autoComplete="name"
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="register-email">Email</label>
          <div className="input-icon">
            <Mail size={16} />
            <input
              id="register-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nama@email.com"
              autoComplete="email"
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="register-phone">Nomor telepon</label>
          <div className="input-icon">
            <Phone size={16} />
            <input
              id="register-phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="0812-xxxx-xxxx"
              inputMode="tel"
              autoComplete="tel"
              required
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="register-password">Kata sandi</label>
          <div className="input-icon">
            <Lock size={16} />
            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Minimal 6 karakter"
              autoComplete="new-password"
              required
            />
            <button
              type="button"
              className="input-action"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {error && <div className="form-error">{error}</div>}

        <button type="submit" className="btn btn-dark btn-block btn-tall">
          Buat akun
          <ArrowRight size={16} />
        </button>

        <p className="auth-terms">
          Registrasi dari aplikasi hanya membuat akun pelanggan. Akun admin
          dikelola langsung oleh Kedai Ummi.
        </p>
      </form>
    </AuthShell>
  );
}
