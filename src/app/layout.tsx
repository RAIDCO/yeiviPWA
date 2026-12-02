import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Newsreader } from "next/font/google";
import "./globals.css";
import { PwaProvider } from "@/components/PwaContext";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Estante — Tu Biblioteca Personal y Progreso de Lectura",
  description:
    "Aplicación Web Progresiva offline-first para organizar tus libros, registrar páginas sin señal, guardar citas y controlar préstamos.",
  manifest: "/manifest.json",
  applicationName: "Estante",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Estante",
  },
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#2B3A4A",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es-MX"
      className={`${plusJakarta.variable} ${newsreader.variable}`}
    >
      <body className="antialiased bg-[#FAF8F4] text-[#1E262F] selection:bg-[#2B3A4A]/15 selection:text-[#2B3A4A]">
        <PwaProvider>{children}</PwaProvider>
      </body>
    </html>
  );
}
