import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { broadcastOSRequestToEligibleVendors } from "@/lib/os-request-broadcast";

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { action } = body;

    const osRequest = await prisma.oSRequest.findUnique({
      where: { id: params.id },
      include: { approvals: true },
    });

    if (!osRequest) {
      return NextResponse.json({ error: "Request tidak ditemukan" }, { status: 404 });
    }

    if (action === "DECLINE_VENDOR") {
      if (session.user.role !== "VENDOR" || !session.user.vendorId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }

      const vendorId = session.user.vendorId;
      if (!["VENDOR_SELECTED", "WAITING_SELECTION"].includes(osRequest.status)) {
        return NextResponse.json({ error: "Request ini sudah tidak dapat diproses." }, { status: 409 });
      }

      const declined = await prisma.$transaction(async (tx) => {
        const openAssignment = await tx.oSRequestVendor.updateMany({
          where: {
            osRequestId: params.id,
            vendorId,
            status: "OPEN",
          },
          data: { status: "DECLINED" },
        });
        if (openAssignment.count === 1) return true;

        const directAssignment = await tx.oSRequest.findFirst({
          where: {
            id: params.id,
            vendorId,
            status: "VENDOR_SELECTED",
            vendorAssignments: { none: { vendorId } },
          },
          select: { id: true },
        });
        if (!directAssignment) return false;

        const createdAssignment = await tx.oSRequestVendor.createMany({
          data: {
            osRequestId: params.id,
            vendorId,
            status: "DECLINED",
          },
          skipDuplicates: true,
        });
        return createdAssignment.count === 1;
      });

      if (!declined) {
        return NextResponse.json({ error: "Request sudah diproses atau tidak dapat ditolak." }, { status: 409 });
      }
      return NextResponse.json({ success: true });
    }

    // Fallback for VM to broadcast if no eligible vendor existed when COO approved
    if (action === "BROADCAST_VENDORS" && session.user.role === "VM" && osRequest.type === "PENAMBAHAN") {
      if (osRequest.status !== "APPROVED_COO") {
        return NextResponse.json({ error: "Request ini sudah dikirim ke vendor atau belum disetujui COO." }, { status: 400 });
      }

      const broadcastResult = await prisma.$transaction((tx) =>
        broadcastOSRequestToEligibleVendors(tx, params.id),
      );
      if (broadcastResult.vendorCount === 0) {
        return NextResponse.json({
          error: "Belum ada vendor aktif yang menyediakan jabatan pada request ini. Atur jabatan vendor di menu Data Vendor terlebih dahulu.",
        }, { status: 409 });
      }

      const updated = await prisma.oSRequest.findUnique({
        where: { id: params.id },
        include: {
          vendorAssignments: {
            include: { vendor: { select: { id: true, name: true } } },
          },
        },
      });
      return NextResponse.json(updated);
    }

    return NextResponse.json({ error: "Aksi tidak valid" }, { status: 400 });
  } catch (error) {
    console.error("OS Request PATCH error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
