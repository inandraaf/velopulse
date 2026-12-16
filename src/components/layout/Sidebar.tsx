"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/", label: "Dashboard", icon: "bi-speedometer2" },
  { href: "/maintenance", label: "Maintenance", icon: "bi-tools" },
  { href: "/logs", label: "Logs", icon: "bi-journal-text" },
];

export default function Sidebar() {
  const pathname = usePathname();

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
        <Link
          href="/api/v1/cron/check"
          className="d-flex align-items-center text-decoration-none text-white small"
          target="_blank"
          rel="noopener noreferrer"
        >
          <i className="bi bi-arrow-repeat me-2"></i>
          <span>Sync Chiflow</span>
        </Link>
      </div>
    </aside>
  );
}
