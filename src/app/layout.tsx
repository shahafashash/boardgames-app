import type { Metadata, Viewport } from "next";
import { Alegreya, Alegreya_Sans, Alegreya_SC, Fraunces, Source_Sans_3, Archivo } from "next/font/google";
import "./globals.css";

// PROTOTYPE app for "Which visual direction does the app take?" (#77). Throwaway.
const alegreya = Alegreya({ variable: "--font-alegreya", subsets: ["latin"], style: ["normal", "italic"] });
const alegreyaSans = Alegreya_Sans({ variable: "--font-alegreya-sans", subsets: ["latin"], weight: ["400", "500", "700"] });
const alegreyaSC = Alegreya_SC({ variable: "--font-alegreya-sc", subsets: ["latin"], weight: ["500", "700", "800"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], axes: ["SOFT", "WONK", "opsz"], style: ["normal", "italic"] });
const sourceSans = Source_Sans_3({ variable: "--font-source-sans", subsets: ["latin"] });
const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"], axes: ["wdth"] });

export const metadata: Metadata = {
  title: "Game Night — visual direction prototype",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={[alegreya, alegreyaSans, alegreyaSC, fraunces, sourceSans, archivo].map((f) => f.variable).join(" ")}
    >
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
