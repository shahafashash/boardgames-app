import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { DialogProvider } from "@/client/Dialog";
import "./globals.css";

export const metadata: Metadata = { title: "Game Night" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", margin: "0 auto", padding: 16, maxWidth: 480 }}>
        <DialogProvider>{children}</DialogProvider>
      </body>
    </html>
  );
}
