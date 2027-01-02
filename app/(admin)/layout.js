"use client";
import AdminShell from "@/components/AdminShell";
import { AdminDataProvider } from "@/context/AdminDataContext";

export default function AdminGroupLayout({ children }) {
  return (
    <AdminDataProvider>
      <AdminShell>{children}</AdminShell>
    </AdminDataProvider>
  );
}
