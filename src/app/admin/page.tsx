import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AdminLogin } from "@/components/admin/AdminLogin";
import { isAdminAuthenticated, isAdminEnabled } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Rally Admin",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  if (!isAdminEnabled()) notFound();
  const authed = await isAdminAuthenticated();
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      {authed ? <AdminDashboard /> : <AdminLogin />}
    </main>
  );
}
