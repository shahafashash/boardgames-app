import type { Metadata, Viewport } from "next";
// The fonts ship with the app: nothing is fetched at the table.
import "@fontsource/alegreya/400.css";
import "@fontsource/alegreya/400-italic.css";
import "@fontsource/alegreya/700.css";
import "@fontsource/alegreya-sans/400.css";
import "@fontsource/alegreya-sans/500.css";
import "@fontsource/alegreya-sans/700.css";
import "@fontsource/alegreya-sc/500.css";
import "@fontsource/alegreya-sc/700.css";
import "@fontsource/alegreya-sc/800.css";
import "./globals.css";
import { ApplyLook } from "@/ui/look";

export const metadata: Metadata = { title: "Game Night" };

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-dvh font-sans antialiased">
        <ApplyLook />
        {children}
      </body>
    </html>
  );
}
