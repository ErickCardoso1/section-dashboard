import type { Metadata } from "next";
import { Admin } from "@/components/admin/Admin";

export const metadata: Metadata = { title: "Administração · Painel da Seção" };

export default function Page() {
  return <Admin />;
}
