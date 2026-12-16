"use client";

import Image from "next/image";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        setError("Email atau password salah");
      } else {
        router.push("/");
        router.refresh();
      }
    } catch {
      setError("Terjadi kesalahan saat login");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="signin-screen">
      <div className="signin-card">
        <div className="d-flex flex-column align-items-center text-center mb-4">
          <Image
            src="/images/logo-velopulse-icon.png"
            alt=""
            width={72}
            height={72}
            priority
            style={{ objectFit: "contain" }}
          />
          <span style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.1, color: "#fff", marginTop: 6 }}>
            Velo<span style={{ color: "#00d9f5" }}>Pulse</span>
          </span>
          <span style={{ fontSize: 12, color: "#a8a29e", marginTop: 4 }}>
            Telemetry &amp; Predictive Maintenance
          </span>
        </div>

        <h1 className="signin-title">Masuk ke akun Anda</h1>
        <p className="signin-subtitle">Gunakan kredensial yang diberikan administrator.</p>

        {error && (
          <div className="alert alert-danger d-flex align-items-center gap-2" role="alert">
            <i className="bi bi-exclamation-circle" aria-hidden="true"></i>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          <div>
            <label htmlFor="email" className="form-label">
              Email
            </label>
            <input
              type="email"
              className="form-control"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@velopulse.com"
              autoComplete="email"
              required
            />
          </div>

          <div>
            <label htmlFor="password" className="form-label">
              Password
            </label>
            <input
              type="password"
              className="form-control"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary w-100" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                Memproses…
              </>
            ) : (
              "Masuk"
            )}
          </button>
        </form>

        <p className="signin-footnote">
          Belum punya akun? Hubungi administrator untuk registrasi.
        </p>
      </div>
    </div>
  );
}