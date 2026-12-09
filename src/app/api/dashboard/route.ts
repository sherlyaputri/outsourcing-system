import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getMitraShift } from "@/lib/mitra-shift";
import { expireMissingSkbn } from "@/lib/expire-missing-skbn";
import { calculateVendorRequestKpis } from "@/lib/vendor-request-kpi";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { role, vendorId } = session.user;
    let stats: any = {};

    if (role === "MITRA") {
      const totalAbsensi = await prisma.attendance.count({
        where: { userId: session.user.id },
      });
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);
      const absensiTerbuka = await prisma.attendance.findFirst({
        where: {
          userId: session.user.id,
          date: { gte: yesterday },
          checkIn: { not: null },
          checkOut: null,
        },
        orderBy: { date: "desc" },
      });
      const absensiHariIni = absensiTerbuka || await prisma.attendance.findFirst({
        where: {
          userId: session.user.id,
          date: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
            lt: new Date(new Date().setHours(23, 59, 59, 999)),
          },
        },
      });
      const waktuKerja = await getMitraShift(session.user.id, session.user.email);
      stats = { totalAbsensi, sudahAbsenHariIni: !!absensiHariIni, absensiHariIni, waktuKerja };
    } else if (role === "VENDOR") {
      await expireMissingSkbn();
      const [totalMitra, totalKlaim, totalInvoice, pendingAccountReqs, overdueSkbnMitras, offeredRequests] = await Promise.all([
        prisma.user.count({ where: { vendorId, role: "MITRA", status: "ACTIVE" } }),
        prisma.claim.count({ where: { vendorId: vendorId! } }),
        prisma.invoice.count({ where: { vendorId: vendorId! } }),
        prisma.accountRequest.count({ where: { requesterId: session.user.id, status: "PENDING" } }),
        prisma.mitraProfile.findMany({
          where: {
            vendorId: vendorId!,
            status: "INACTIVE",
            skbnDeadlineAt: { lte: new Date() },
            documents: { none: { name: "SKBN" } },
            user: { is: { status: "CLOSED" } },
          },
          select: { user: { select: { name: true } } },
          orderBy: { user: { name: "asc" } },
        }),
        prisma.oSRequest.findMany({
          where: {
            OR: [
              { vendorId: vendorId! },
              { vendorAssignments: { some: { vendorId: vendorId! } } },
            ],
          },
          select: {
            vendorId: true,
            vendorAssignments: {
              where: { vendorId: vendorId! },
              select: { vendorId: true },
            },
            candidates: {
              select: {
                vendorId: true,
                accountRequest: { select: { vendorId: true } },
              },
            },
          },
        }),
      ]);
      const skbnClosureNotices = overdueSkbnMitras.map(({ user }) =>
        `Akun Mitra ${user.name} ditutup karena SKBN melewati tenggat. Tugaskan Mitra OS pengganti.`,
      );
      const vendorRequestKpi = calculateVendorRequestKpis([vendorId!], offeredRequests)[vendorId!];
      stats = {
        totalMitra,
        totalKlaim,
        totalInvoice,
        pendingAccountReqs,
        skbnClosureNotices,
        vendorRequestKpi,
      };
    } else if (role === "FINANCE") {
      const totalInvoice = await prisma.invoice.count();
      const totalKlaim = await prisma.claim.count();
      return NextResponse.json({ totalInvoice, totalKlaim });
    } else if (role === "VM") {
      const [vendors, totalMitra, pendingAccountRequests, pendingRequests, totalKlaim, totalInvoice, assignedRequests] = await Promise.all([
        prisma.vendor.findMany({
          select: { id: true, name: true, status: true },
          orderBy: { name: "asc" },
        }),
        prisma.user.count({ where: { role: "MITRA", status: "ACTIVE" } }),
        prisma.accountRequest.count({ where: { status: "PENDING", type: "MITRA" } }),
        prisma.oSRequest.count({
          where: { status: { in: ["APPROVED_COO", "VENDOR_SELECTED"] } },
        }),
        prisma.claim.count({ where: { status: "SUBMITTED" } }),
        prisma.invoice.count({ where: { status: "SUBMITTED" } }),
        prisma.oSRequest.findMany({
          where: {
            OR: [
              { vendorId: { not: null } },
              { vendorAssignments: { some: {} } },
            ],
          },
          select: {
            vendorId: true,
            vendorAssignments: { select: { vendorId: true } },
            candidates: {
              select: {
                vendorId: true,
                accountRequest: { select: { vendorId: true } },
              },
            },
          },
        }),
      ]);
      const totalVendor = vendors.filter((vendor) => vendor.status === "ACTIVE").length;
      const pendingApprovals = pendingAccountRequests;
      const requestKpis = calculateVendorRequestKpis(vendors.map((vendor) => vendor.id), assignedRequests);
      stats = {
        totalVendor,
        totalMitra,
        pendingApprovals,
        pendingRequests,
        totalKlaim,
        totalInvoice,
        vendorRequestKpis: vendors.map((vendor) => ({
          vendorId: vendor.id,
          vendorName: vendor.name,
          status: vendor.status,
          ...requestKpis[vendor.id],
        })),
      };
    } else if (role === "SM") {
      const myRequests = await prisma.oSRequest.count({
        where: { requesterId: session.user.id },
      });
      const pendingRequests = await prisma.oSRequest.count({
        where: { requesterId: session.user.id, status: "PENDING" },
      });
      const approvedRequests = await prisma.oSRequest.count({
        where: { requesterId: session.user.id, status: "COMPLETED" },
      });
      stats = { myRequests, pendingRequests, approvedRequests };
    } else if (role === "GM" || role === "COO") {
      const level = role;
      const pendingApprovals = await prisma.approval.count({
        where: { level, status: "PENDING" },
      });
      const approvedTotal = await prisma.approval.count({
        where: { level, status: "APPROVED" },
      });
      const rejectedTotal = await prisma.approval.count({
        where: { level, status: "REJECTED" },
      });
      stats = { pendingApprovals, approvedTotal, rejectedTotal };
    }

    return NextResponse.json(stats);
  } catch (error) {
    console.error("Dashboard error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
