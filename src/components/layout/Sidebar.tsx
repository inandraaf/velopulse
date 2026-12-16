"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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

const navItems = [
  { href: "/", label: "Dashboard", icon: "bi-speedometer2" },
  { href: "/maintenance", label: "Maintenance", icon: "bi-tools" },
  { href: "/logs", label: "Logs", icon: "bi-journal-text" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();

  const handleLogout = async () => {
    await signOut({ callbackUrl: "/signin" });
    router.refresh();
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <Link href="/" className="d-flex align-items-center text-white text-decoration-none">
          <i className="bi bi-bicycle me-2"></i>
          <span className="fw-bold">VeloPulse</span>
        </Link>
      </div>
      <nav className="sidebar-nav">
        <ul className="list-unstyled">
          {navItems.map((item) => (
            <li key={item.href} className="mb-1">
              <Link
                href={item.href}
                className={`sidebar-link d-flex align-items-center px-3 py-2 rounded ${
                  pathname === item.href ? "active" : ""
                }`}
              >
                <i className={`bi ${item.icon} me-3 sidebar-icon`}></i>
                <span>{item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="sidebar-footer mt-auto p-3 border-top">
        {session?.user && (
          <div className="user-info mb-3">
            <div className="text-white small fw-semibold">{session.user.name}</div>
            <div className="text-muted small">{session.user.email}</div>
            <div className="text-success small fw-semibold">{session.user.role}</div>
          </div>
        )}
        <button
          onClick={handleLogout}
          className="btn btn-outline-danger w-100 py-2 text-sm"
        >
          <i className="bi bi-box-arrow-right me-2"></i>
          Keluar
        </button>
        <Link
          href="/api/v1/cron/check"
          className="d-flex align-items-center justify-content-between text-decoration-none text-white small py-2 border-bottom mb-2"
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>
            <i className="bi bi-arrow-repeat me-2"></i>
            <span>Sync Chiflow</span>
          </span>
          <i className="bi bi-box-arrow-up-right opacity-75"></i>
        </Link>
      </div>
    </aside>
  );
}
