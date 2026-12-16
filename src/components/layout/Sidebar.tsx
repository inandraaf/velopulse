"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

const primaryNav = [
  { href: "/", label: "Dashboard", icon: "bi-speedometer2" },
  { href: "/maintenance", label: "Maintenance", icon: "bi-tools" },
  { href: "/logs", label: "Logs", icon: "bi-journal-text" },
  { href: "/vehicles", label: "Vehicles", icon: "bi-truck" },
];

const secondaryNav = [
  { href: "/api/v1/cron/check", label: "Sync Chiflow", icon: "bi-arrow-repeat" },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();

  if (pathname === "/signin") {
    return null;
  }

  const handleLogout = async () => {
    await signOut({ callbackUrl: "/signin" });
  };

  const initials = (session?.user?.name || session?.user?.email || "VP")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("");

  const renderLink = (item: { href: string; label: string; icon: string }) => {
    const isActive = pathname === item.href;
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          onClick={onClose}
          className={`sidebar-link ${isActive ? "active" : ""}`}
          aria-current={isActive ? "page" : undefined}
        >
          <i className={`bi ${item.icon} sidebar-icon`} aria-hidden="true"></i>
          <span>{item.label}</span>
        </Link>
      </li>
    );
  };

  return (
    <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Navigasi utama">
      <div className="sidebar-brand">
        <Link
          href="/"
          onClick={onClose}
          className="d-flex align-items-center text-decoration-none"
          style={{ gap: 10 }}
        >
          <Image
            src="/images/logo-velopulse-icon.png"
            alt=""
            width={42}
            height={42}
            priority
            style={{ objectFit: "contain", flexShrink: 0 }}
          />
          <span className="d-flex flex-column">
            <span style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.1, color: "#fff" }}>
              Velo<span style={{ color: "#00d9f5" }}>Pulse</span>
            </span>
            <span
              style={{
                fontSize: 10,
                lineHeight: 1.3,
                color: "#a8a29e",
                marginTop: 2,
                whiteSpace: "nowrap",
              }}
            >
              Telemetry &amp; Predictive Maintenance
            </span>
          </span>
        </Link>
        <button
          type="button"
          className="icon-btn ms-auto d-lg-none"
          onClick={onClose}
          aria-label="Tutup navigasi"
        >
          <i className="bi bi-x-lg" aria-hidden="true"></i>
        </button>
      </div>

      <nav className="sidebar-nav">
        <p className="sidebar-section-label">Menu</p>
        <ul className="list-unstyled mb-3">{primaryNav.map(renderLink)}</ul>

        <p className="sidebar-section-label">Integrasi</p>
        <ul className="list-unstyled">{secondaryNav.map(renderLink)}</ul>
      </nav>

      <div className="sidebar-footer">
        {session?.user && (
          <div className="sidebar-user">
            <span className="avatar">{initials}</span>
            <div className="min-w-0">
              <div className="sidebar-user-name">{session.user.name || "Pengguna"}</div>
              <div className="sidebar-user-meta">{session.user.email}</div>
            </div>
          </div>
        )}
        <button onClick={handleLogout} className="btn btn-outline-danger btn-sm w-100">
          <i className="bi bi-box-arrow-right me-2" aria-hidden="true"></i>
          Keluar
        </button>
      </div>
    </aside>
  );
}