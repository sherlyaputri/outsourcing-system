import { prisma } from "@/lib/prisma";
import { transferMitraToVendorEmployee } from "@/lib/mitra-roster";

export async function expireMissingSkbn(now = new Date()) {
  const firstTransitionDeadline = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
  await prisma.mitraProfile.updateMany({
    where: {
      skbnDeadlineAt: null,
      user: { is: { role: "MITRA", status: "ACTIVE" } },
      documents: { none: { name: "SKBN" } },
    },
    data: { skbnDeadlineAt: firstTransitionDeadline },
  });

  const overdueMitras = await prisma.mitraProfile.findMany({
    where: {
      status: "ACTIVE",
      skbnDeadlineAt: { lte: now },
      documents: { none: { name: "SKBN" } },
      user: { is: { role: "MITRA", status: "ACTIVE" } },
    },
    select: {
      id: true,
      status: true,
      idMitraOs: true,
      vendorId: true,
      posisi: true,
      penempatan: true,
      waktuKerja: true,
      skbnDeadlineAt: true,
      user: { select: { name: true, status: true } },
    },
  });
  const sm = await prisma.user.findFirst({ where: { role: "SM" }, select: { id: true } });
  let closedAccounts = 0;
  let replacementRequests = 0;

  for (const mitra of overdueMitras) {
    const outcome = await prisma.$transaction(async (tx) => {
      if (mitra.status === "ACTIVE") {
        const deactivated = await tx.mitraProfile.updateMany({
          where: {
            id: mitra.id,
            status: "ACTIVE",
            skbnDeadlineAt: { lte: now },
            documents: { none: { name: "SKBN" } },
          },
          data: { status: "INACTIVE", endDate: now },
        });
        if (!deactivated.count) return { closedAccount: false, replacementCreated: false };
      }

      await transferMitraToVendorEmployee(tx, mitra.id, "INACTIVE", "INACTIVE", "CLOSED");
      if (!sm || !mitra.idMitraOs) {
        return { closedAccount: mitra.user.status === "ACTIVE", replacementCreated: false };
      }

      const existingReplacement = await tx.oSRequest.findFirst({
        where: {
          type: "PERGANTIAN",
          idPergantian: mitra.idMitraOs,
          status: { notIn: ["COMPLETED", "NOT_SELECTED", "REJECTED"] },
        },
        select: { id: true },
      });
      if (existingReplacement) {
        return { closedAccount: mitra.user.status === "ACTIVE", replacementCreated: false };
      }

      await tx.oSRequest.create({
        data: {
          type: "PERGANTIAN",
          status: "VENDOR_SELECTED",
          requesterId: sm.id,
          vendorId: mitra.vendorId,
          vendorNotifiedAt: now,
          jumlah: 1,
          idMitraOs: mitra.idMitraOs,
          mitraTargets: [mitra.id],
          idPergantian: mitra.idMitraOs,
          posisi: mitra.posisi,
          penempatan: mitra.penempatan,
          waktuKerja: mitra.waktuKerja,
          alasan: `Otomatis: akun ${mitra.user.name} dinonaktifkan karena SKBN tidak diunggah sampai batas waktu ${mitra.skbnDeadlineAt?.toLocaleDateString("id-ID") || "yang ditentukan"}.`,
        },
      });
      return { closedAccount: mitra.user.status === "ACTIVE", replacementCreated: true };
    });
    if (outcome.closedAccount) closedAccounts += 1;
    if (outcome.replacementCreated) replacementRequests += 1;
  }

  return { closedAccounts, replacementRequests };
}
