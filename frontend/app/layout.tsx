import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "FemSense AI — Intelligent Menstrual Health & Public Health Monitoring",
  description:
    "Empowering Menstrual Health Through Intelligent Technology. Academic healthcare technology platform with RAG-assisted health screening and public welfare monitoring.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={plusJakarta.variable}>
      <body className="min-h-screen bg-white font-sans text-[#252338] antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
