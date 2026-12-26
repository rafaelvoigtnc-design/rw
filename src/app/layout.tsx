import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import ScrollObserver from "@/components/ScrollObserver";
import { AuthProvider } from "@/contexts/AuthContext";
import { Analytics } from "@vercel/analytics/next";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins",
  display: 'swap',
});

export const viewport: Viewport = {
  themeColor: "#f6f3ee",
};

export const metadata: Metadata = {
  title: "RW Brinquedos - Locação de Brinquedos e Itens de Festa",
  description: "Aluguel de brinquedos infantis e itens para festas",
  manifest: "/manifest.json",
  icons: {
    icon: "/favicon.png",
    apple: "/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "RW Brinquedos",
    statusBarStyle: "default",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="light">
      <body className={`${poppins.className} font-sans`}>
        <AuthProvider>
          {children}
          <Analytics />
        </AuthProvider>
        <WhatsAppFloat />
        <ScrollObserver />
      </body>
    </html>
  );
}
