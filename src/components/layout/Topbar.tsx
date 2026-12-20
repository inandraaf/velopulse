"use client";

import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { syncChiflow } from "@/app/sync-actions";

const titles: Record<string, string> = {
  "/": "Dasbor",
  "/maintenance": "Perawatan",
  "/templates": "Template Komponen",
  "/logs": "Riwayat",
  "/vehicles": "Kendaraan",
};

export default function Topbar({ onMenuClick }: { onMenuClick: () => void }) {
  const pathname = usePathname();
  const title = titles[pathname] ?? "VeloPulse";
  const [isSyncing, startSync] = useTransition();
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  if (pathname === "/signin") {
    return null;
  }

  const handleSync = () => {
    setSyncMessage(null);
    startSync(async () => {
      const result = await syncChiflow();
      if (!result.success) {
        setSyncMessage(result.error ?? "Gagal sinkronisasi");
        return;
      }
      setSyncMessage(
        `Sinkron selesai: ${result.succeeded ?? 0} sukses, ${result.failed ?? 0} gagal`
      );
    });
  };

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
        {syncMessage && (
          <span className="text-muted small d-none d-md-inline me-2">{syncMessage}</span>
        )}
        <button
          type="button"
          onClick={handleSync}
          disabled={isSyncing}
          className="btn btn-outline-secondary btn-sm d-none d-sm-inline-flex align-items-center"
        >
          <i
            className={`bi bi-arrow-repeat me-2 ${isSyncing ? "spin" : ""}`}
            aria-hidden="true"
          ></i>
          {isSyncing ? "Menyinkronkan..." : "Sinkron Chiflow"}
        </button>
        <button
          type="button"
          onClick={handleSync}
          disabled={isSyncing}
          className="icon-btn d-sm-none"
          aria-label="Sinkron Chiflow"
        >
          <i className="bi bi-arrow-repeat" aria-hidden="true"></i>
        </button>
      </div>
    </header>
  );
}
