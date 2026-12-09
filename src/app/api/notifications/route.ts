import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const counts: Record<string, number> = {};
    if (session.user.role === "MITRA") {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      const yesterday = new Date(startOfToday);
      yesterday.setDate(yesterday.getDate() - 1);
      const openAttendance = await prisma.attendance.findFirst({
        where: {
          userId: session.user.id,
          date: { gte: yesterday },
          checkIn: { not: null },
          checkOut: null,
        },
        orderBy: { date: "desc" },
        select: { checkIn: true, checkOut: true },
      });
      const todayAttendance = openAttendance || await prisma.attendance.findFirst({
        where: {
          userId: session.user.id,
          date: { gte: startOfToday },
        },
        orderBy: { date: "desc" },
        select: { checkIn: true, checkOut: true },
      });
      counts["/dashboard/absensi"] = todayAttendance?.checkIn && todayAttendance.checkOut ? 0 : 1;
    } else if (session.user.role === "VENDOR" && session.user.vendorId) {
      const [requests, incompleteEmployees, incompleteMitraProfiles, incompleteSkbn, invoicesNeedingTaxInvoice] = await Promise.all([
        prisma.oSRequest.count({
          where: {
            OR: [
              {
                vendorId: session.user.vendorId,
                status: "VENDOR_SELECTED",
              },
              {
                type: "PENAMBAHAN",
                status: { in: ["VENDOR_SELECTED", "WAITING_SELECTION"] },
                vendorAssignments: {
                  some: {
                    vendorId: session.user.vendorId,
                    status: "OPEN",
                  },
                },
              },
              {
                status: { in: ["WAITING_VENDOR_REQUEST", "WAITING_ACTIVATION"] },
                candidates: {
                  some: {
                    status: "TERPILIH",
                    accountRequest: {
                      is: {
                        vendorId: session.user.vendorId,
                        status: "WAITING_SELECTION",
                      },
                    },
                  },
                },
              },
            ],
          },
        }),
        prisma.vendorEmployee.count({
          where: { vendorId: session.user.vendorId, status: { in: ["ACTIVE", "IN_SELECTION"] }, skck: null },
        }),
        prisma.mitraProfile.count({
          where: { vendorId: session.user.vendorId, waktuKerja: null },
        }),
        prisma.mitraProfile.count({
          where: {
            vendorId: session.user.vendorId,
            status: "ACTIVE",
            skbnDeadlineAt: { not: null },
            documents: { none: { name: "SKBN" } },
            user: { is: { status: "ACTIVE" } },
          },
        }),
        prisma.invoice.count({
          where: {
            vendorId: session.user.vendorId,
            status: "PUBLISHED",
            statusPembayaran: { not: "PAID" },
            fakturPajakNama: null,
          },
        }),
      ]);
      // Count only requests that still need vendor action. Informational notices are displayed separately.
      counts["/dashboard/request-os"] = requests;
      counts["/dashboard/data-karyawan"] = incompleteEmployees;
      counts["/dashboard/mitra"] = incompleteMitraProfiles + incompleteSkbn;
      counts["/dashboard/invoice"] = invoicesNeedingTaxInvoice;
    } else if (session.user.role === "VM") {
      const [accountRequests, pendingSkbnReviews, osRequests] = await Promise.all([
        prisma.accountRequest.count({ where: { status: "PENDING", type: "MITRA" } }),
        prisma.mitraDocument.count({ where: { name: "SKBN", reviewStatus: "PENDING" } }),
        prisma.oSRequest.count({ where: { status: "APPROVED_COO" } }),
      ]);
      counts["/dashboard/approval-akun"] = accountRequests + pendingSkbnReviews;
      counts["/dashboard/request-os"] = osRequests;
    } else if (session.user.role === "SM") {
      counts["/dashboard/request-os"] = await prisma.candidate.count({
        where: {
          status: "KANDIDAT",
          osRequest: { requesterId: session.user.id },
        },
      });
    } else if (session.user.role === "GM" || session.user.role === "COO") {
      counts["/dashboard/approval"] = await prisma.approval.count({
        where: { level: session.user.role, status: "PENDING" },
      });
    }

    return NextResponse.json({ counts });
  } catch (error) {
    console.error("Notifications GET error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
