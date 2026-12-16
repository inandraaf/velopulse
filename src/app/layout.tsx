import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import Sidebar from "@/components/layout/Sidebar";
import BootstrapScript from "@/components/bootstrap/BootstrapScript";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "VeloPulse — Motorcycle Telemetry & Fuel Runway",
  description: "Aplikasi telemetri motor, estimasi sisa bensin, dan predictive maintenance",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      data-bs-theme="dark"
    >
      <body className="min-h-full flex flex-col">
        <div className="app-shell d-flex">
          <Sidebar />
          <main className="flex-grow-1 d-flex flex-column">
            <BootstrapScript />
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
