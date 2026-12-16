"use client";

import { SessionProvider } from "next-auth/react";
import Sidebar from "@/components/layout/Sidebar";
import BootstrapScript from "@/components/bootstrap/BootstrapScript";

export default function ClientShell({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <div className="app-shell d-flex">
        <Sidebar />
        <main className="flex-grow-1 d-flex flex-column">
          <BootstrapScript />
          {children}
        </main>
      </div>
    </SessionProvider>
  );
}
