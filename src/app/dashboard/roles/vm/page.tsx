"use client";

import {
  Building2,
  CheckCircle,
  FileText,
  Receipt,
  Users,
} from "lucide-react";
import DashboardShell from "@/components/dashboard/dashboard-shell";
import type { DashboardStats } from "@/components/dashboard/dashboard-shell";
import { StatCard } from "@/components/ui/stat-card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getStatusLabel } from "@/lib/utils";

export default function VMDashboardPage() {
  return (
    <DashboardShell allowedRoles={["VM"]}>
      {(stats: DashboardStats) => (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <StatCard
              title="Vendor Aktif"
              value={stats.totalVendor || 0}
              icon={<Building2 size={24} />}
              href="/dashboard/vendor"
            />
            <StatCard
              title="Mitra OS Aktif"
              value={stats.totalMitra || 0}
              icon={<Users size={24} />}
              href="/dashboard/mitra"
            />
            <StatCard
              title="Pending Approval"
              value={stats.pendingApprovals || 0}
              icon={<CheckCircle size={24} />}
              href="/dashboard/approval-akun"
            />
            <StatCard
              title="Request OS"
              value={stats.pendingRequests || 0}
              icon={<FileText size={24} />}
              href="/dashboard/request-os"
            />
            <StatCard
              title="Invoice Pending"
              value={stats.totalInvoice || 0}
              icon={<Receipt size={24} />}
              href="/dashboard/invoice"
            />
          </div>
          <section className="space-y-3 rounded-lg border bg-background p-4">
            <div>
              <h2 className="text-lg font-semibold">KPI Pemenuhan Request per Vendor</h2>
              <p className="text-sm text-muted-foreground">
                Satu request dihitung terpenuhi jika vendor mengirim minimal satu kandidat.
              </p>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Total Request</TableHead>
                  <TableHead>Terpenuhi</TableHead>
                  <TableHead>Belum Terpenuhi</TableHead>
                  <TableHead>Persentase</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.vendorRequestKpis?.length ? stats.vendorRequestKpis.map((vendor) => (
                  <TableRow key={vendor.vendorId}>
                    <TableCell className="font-medium">{vendor.vendorName}</TableCell>
                    <TableCell>{getStatusLabel(vendor.status)}</TableCell>
                    <TableCell>{vendor.total}</TableCell>
                    <TableCell>{vendor.fulfilled}</TableCell>
                    <TableCell>{vendor.unfulfilled}</TableCell>
                    <TableCell className="font-semibold">
                      {vendor.total > 0
                        ? `${vendor.rate.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`
                        : "—"}
                    </TableCell>
                  </TableRow>
                )) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground">
                      Belum ada data vendor.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </section>
        </div>
      )}
    </DashboardShell>
  );
}
