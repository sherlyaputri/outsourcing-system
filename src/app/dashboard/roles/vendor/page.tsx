"use client";

import { CheckCircle2, Receipt, UserPlus, Users } from "lucide-react";
import DashboardShell from "@/components/dashboard/dashboard-shell";
import type { DashboardStats } from "@/components/dashboard/dashboard-shell";
import { StatCard } from "@/components/ui/stat-card";

export default function VendorDashboardPage() {
  return (
    <DashboardShell allowedRoles={["VENDOR"]}>
      {(stats: DashboardStats) => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Mitra OS"
              value={stats.totalMitra || 0}
              icon={<Users size={24} />}
              href="/dashboard/mitra"
            />
            <StatCard
              title="Total Invoice"
              value={stats.totalInvoice || 0}
              icon={<Receipt size={24} />}
              href="/dashboard/invoice"
            />
            <StatCard
              title="Pending Akun"
              value={stats.pendingAccountReqs || 0}
              icon={<UserPlus size={24} />}
              href="/dashboard/request-os"
            />
            <StatCard
              title="KPI Pemenuhan Request"
              value={stats.vendorRequestKpi?.total
                ? `${stats.vendorRequestKpi.fulfilled}/${stats.vendorRequestKpi.total} (${stats.vendorRequestKpi.rate.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%)`
                : "—"}
              description={stats.vendorRequestKpi?.total
                ? `${stats.vendorRequestKpi.unfulfilled} request belum terpenuhi`
                : "Belum ada request yang ditawarkan"}
              icon={<CheckCircle2 size={24} />}
              href="/dashboard/request-os"
            />
          </div>
          {stats.skbnClosureNotices?.length ? (
            <div className="space-y-2" aria-label="Pemberitahuan akun Mitra ditutup">
              {stats.skbnClosureNotices.map((notice) => (
                <div key={notice} role="status" className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                  {notice}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </DashboardShell>
  );
}
