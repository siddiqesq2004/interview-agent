import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import NetworkResilience from "@/components/NetworkResilience";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Interview Agent",
  description: "Practise and take AI-run first-round interviews, with resume matching. A product of RAD Group of Companies Pvt Ltd.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-slate-950 text-slate-50 antialiased`}>
        <NetworkResilience />
        {children}
      </body>
    </html>
  );
}
