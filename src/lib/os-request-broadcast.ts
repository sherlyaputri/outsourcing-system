import { Prisma } from "@prisma/client";
import { getPositionCode, parseVendorPositionCodes } from "@/lib/vendor-service-pricing";

export async function broadcastOSRequestToEligibleVendors(
  tx: Prisma.TransactionClient,
  osRequestId: string,
) {
  const osRequest = await tx.oSRequest.findUnique({
    where: { id: osRequestId },
    select: { id: true, type: true, posisi: true, status: true },
  });

  if (!osRequest || osRequest.type !== "PENAMBAHAN") {
    return { vendorCount: 0, status: osRequest?.status || null };
  }

  const positionCode = getPositionCode(osRequest.posisi);
  const activeVendors = await tx.vendor.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, availablePositionCodes: true },
  });

  const eligibleVendors = activeVendors.filter((vendor) =>
    positionCode
      ? parseVendorPositionCodes(vendor.availablePositionCodes).includes(positionCode)
      : false,
  );

  if (eligibleVendors.length === 0) {
    await tx.oSRequest.update({
      where: { id: osRequestId },
      data: { status: "APPROVED_COO" },
    });
    return { vendorCount: 0, status: "APPROVED_COO" };
  }

  const now = new Date();
  await tx.oSRequestVendor.createMany({
    data: eligibleVendors.map((vendor) => ({
      osRequestId,
      vendorId: vendor.id,
      status: "OPEN",
      notifiedAt: now,
    })),
    skipDuplicates: true,
  });

  await tx.oSRequest.update({
    where: { id: osRequestId },
    data: {
      vendorId: null,
      status: "VENDOR_SELECTED",
      vendorNotifiedAt: now,
      vendorSubmittedAt: null,
    },
  });

  return { vendorCount: eligibleVendors.length, status: "VENDOR_SELECTED" };
}
