"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const titles: Record<string, string> = {
  "/": "Dashboard",
  "/maintenance": "Maintenance",
  "/logs": "Logs",
  "/vehicles": "Vehicles",
};

export default function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const pathname = usePathname();
  const title = titles[pathname] ?? "VeloPulse";

  if (pathname === "/signin") {
    return null;
  }

  return (
    <header className="topbar">
      <button
        type="button"
        className="icon-btn d-lg-none"
        onClick={onMenuClick}
        aria-label="Buka navigasi"
      >
        <i className="bi bi-list" aria-hidden="true"></i>
      </button>

      <span className="topbar-title">{title}</span>

      <div className="topbar-actions">
        <Link
          href="/api/v1/cron/check"
          className="btn btn-outline-secondary btn-sm d-none d-sm-inline-flex align-items-center"
          target="_blank"
          rel="noopener noreferrer"
        >
          <i className="bi bi-arrow-repeat me-2" aria-hidden="true"></i>
          Sync Chiflow
        </Link>
        <Link
          href="/api/v1/cron/check"
          className="icon-btn d-sm-none"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Sync Chiflow"
        >
          <i className="bi bi-arrow-repeat" aria-hidden="true"></i>
        </Link>
      </div>
    </header>
  );
}
