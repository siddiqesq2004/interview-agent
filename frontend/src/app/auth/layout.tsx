import type { ReactNode } from "react";
import LegalStrip from "@/components/landing/LegalStrip";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-convolvulus">
      <main>{children}</main>
      <LegalStrip />
    </div>
  );
}
