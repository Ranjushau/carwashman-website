import type { Metadata } from "next";
import { AdminDashboard } from "@/components/admin";
export const metadata: Metadata = { title: "Operations Dashboard", robots: { index: false, follow: false } };
export default function AdminPage() { return <AdminDashboard />; }

