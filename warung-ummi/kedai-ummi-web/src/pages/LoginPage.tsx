import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, Info, Lock, Mail, ShieldCheck } from "lucide-react";
import { useStore } from "../data/store";
import { ACCESS_ACCOUNTS } from "../data/seed";
import { AuthShell } from "../components/AuthShell";
import { useToast } from "../components/Toast";

function safeNext(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//")
    ? value
    : null;
}

export function LoginPage() {
  const { currentUser, login } = useStore();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  if (currentUser) {
    return (
      <Navigate
        to={next ?? (currentUser.role === "admin" ? "/admin" : "/")}
        replace
      />
    );
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await login(email, password);
    if (!result.ok || !result.user) {
      setError(result.error ?? "Tidak dapat masuk.");
      return;
    }
    setError("");
    toast(`Selamat datang, ${result.user.name.split(" ")[0]}`);
    navigate(
      next ?? (result.user.role === "admin" ? "/admin" : "/"),
      { replace: true },
    );
  };

  const quickLogin = async (role: "admin" | "customer") => {
    const account = ACCESS_ACCOUNTS[role];
    setEmail(account.email);
    setPassword(account.password);
    const result = await login(account.email, account.password);
    if (!result.ok || !result.user) {
      setError(result.error ?? "Tidak dapat masuk.");
      return;
    }
    setError("");
    toast(`Masuk sebagai ${result.user.name}`);
    navigate(
      next ?? (result.user.role === "admin" ? "/admin" : "/"),
      { replace: true },
    );
  };

  return (
    <AuthShell
      eyebrow="Masuk"
      title={
        <>
          Selamat datang <em>kembali.</em>
        </>
      }
      subtitle="Masuk untuk melanjutkan pesanan, memantau status, dan menyimpan riwayat."
      footer={
        <>
          Belum punya akun?{" "}
          <Link
            to={next ? `/register?next=${encodeURIComponent(next)}` : "/register"}
          >
            Daftar sekarang
          </Link>
        </>
      }
    >
      {next && (
        <div className="auth-notice">
          <Info size={15} />
          <span>
            Masuk untuk melanjutkan. Setelah berhasil, Anda kembali ke halaman
            yang tadi dibuka.
          </span>
        </div>
      )}
      <form className="auth-form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="login-email">Email</label>
          <div className="input-icon">
            <Mail size={16} />
            <input
              id="login-email"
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
          <label htmlFor="login-password">Kata sandi</label>
          <div className="input-icon">
            <Lock size={16} />
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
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
          Masuk
          <ArrowRight size={16} />
        </button>
      </form>

      <div className="demo-box">
        <span className="demo-label">
          <ShieldCheck size={14} /> Akun demo
        </span>
        <div className="demo-buttons">
          <button
            type="button"
            className="demo-btn"
            onClick={() => quickLogin("customer")}
          >
            <span>Pelanggan</span>
            <small>budi@mail.com</small>
          </button>
          <button
            type="button"
            className="demo-btn"
            onClick={() => quickLogin("admin")}
          >
            <span>Admin kedai</span>
            <small>admin@kedaiummi.id</small>
          </button>
        </div>
        <p>Kata sandi demo: 123456 · admin123</p>
      </div>
    </AuthShell>
  );
}
