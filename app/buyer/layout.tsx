import type { ReactNode } from "react";
import AppLayout from "@/components/AppLayout";

export default function BuyerLayout({ children }: { children: ReactNode }) {
  return <AppLayout allowedRoles={["buyer", "admin"]}>{children}</AppLayout>;
}
