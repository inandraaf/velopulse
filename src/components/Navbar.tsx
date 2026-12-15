"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Navbar() {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Dashboard", icon: "bi-speedometer2" },
    { href: "/maintenance", label: "Maintenance", icon: "bi-tools" },
    { href: "/logs", label: "Logs", icon: "bi-journal-text" },
  ];

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark fixed-top">
      <div className="container-fluid">
        <Link href="/" className="navbar-brand">
          <i className="bi bi-bicycle me-2"></i> VeloPulse
        </Link>
        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#navbarNav"
          aria-controls="navbarNav"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon"></span>
        </button>
        <div className="collapse navbar-collapse" id="navbarNav">
          <ul className="navbar-nav me-auto mb-2 mb-lg-0">
            {navItems.map((item) => (
              <li key={item.href} className="nav-item">
                <Link
                  href={item.href}
                  className={`nav-link ${pathname === item.href ? "active" : ""}`}
                >
                  <i className={`bi ${item.icon} me-1`}></i>{item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="d-flex">
            <Link
              href="/api/v1/cron/check"
              className="btn btn-outline-light btn-sm me-2"
              target="_blank"
              rel="noopener noreferrer"
            >
              <i className="bi bi-arrow-repeat me-1"></i> Sync Chiflow
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
}
