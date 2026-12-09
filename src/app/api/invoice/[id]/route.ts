import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getFakturPajakDeadline } from "@/lib/invoice";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !["VENDOR", "VM", "FINANCE"].includes(session.user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: params.id },
      select: {
        vendorId: true,
        dokumen: true,
        dokumenNama: true,
        fakturPajak: true,
        fakturPajakNama: true,
        status: true,
        buktiTransfer: true,
        buktiTransferNama: true,
      },
    });

    if (!invoice || (session.user.role === "VENDOR" && invoice.vendorId !== session.user.vendorId)) {
      return NextResponse.json({ error: "Dokumen invoice tidak ditemukan" }, { status: 404 });
    }
    if (session.user.role === "VENDOR" && !["PUBLISHED", "PAID"].includes(invoice.status)) {
      return NextResponse.json({ error: "Invoice tidak ditemukan" }, { status: 404 });
    }
    const documentType = new URL(req.url).searchParams.get("type");
    const document = documentType === "transfer"
      ? invoice.buktiTransfer
      : documentType === "faktur-pajak" ? invoice.fakturPajak : invoice.dokumen;
    const documentName = documentType === "transfer"
      ? invoice.buktiTransferNama
      : documentType === "faktur-pajak" ? invoice.fakturPajakNama : invoice.dokumenNama;
    if (!document || !documentName) {
      return NextResponse.json({ error: "Dokumen invoice tidak tersedia" }, { status: 404 });
    }

    const match = document.match(/^data:(application\/pdf|image\/jpeg|image\/png);base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!match) {
      return NextResponse.json({ error: "Format dokumen tersimpan tidak valid" }, { status: 500 });
    }

    const safeName = documentName.replace(/[\r\n"]/g, "_");
    return new NextResponse(Buffer.from(match[2], "base64"), {
      headers: {
        "Content-Type": match[1],
        "Content-Disposition": `inline; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(documentName)}`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Invoice document GET error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    if (body.action === "UPLOAD_FAKTUR_PAJAK") {
      if (session.user.role !== "VENDOR" || !session.user.vendorId) {
        return NextResponse.json({ error: "Hanya akun vendor yang terkait dapat mengunggah faktur pajak." }, { status: 403 });
      }
      if (typeof body.fakturPajak !== "string" || typeof body.fakturPajakNama !== "string") {
        return NextResponse.json({ error: "Faktur pajak wajib diunggah." }, { status: 400 });
      }
      const fileMatch = body.fakturPajak.match(
        /^data:(application\/pdf|image\/jpeg|image\/png);base64,([A-Za-z0-9+/]+={0,2})$/,
      );
      if (!fileMatch) {
        return NextResponse.json({ error: "Faktur pajak harus berupa PDF, JPG, atau PNG." }, { status: 400 });
      }
      const fileSize = Buffer.from(fileMatch[2], "base64").length;
      if (fileSize === 0 || fileSize > 5 * 1024 * 1024) {
        return NextResponse.json({ error: "Ukuran faktur pajak maksimal 5 MB." }, { status: 400 });
      }

      const invoice = await prisma.invoice.findFirst({
        where: {
          id: params.id,
          vendorId: session.user.vendorId,
        },
        select: { id: true, status: true, statusPembayaran: true, publishedAt: true },
      });
      if (!invoice) {
        return NextResponse.json({ error: "Invoice tidak ditemukan." }, { status: 404 });
      }
      if (invoice.status !== "PUBLISHED" || invoice.statusPembayaran === "PAID") {
        return NextResponse.json({ error: "Faktur pajak tidak dapat diunggah atau diganti setelah pembayaran dikonfirmasi." }, { status: 409 });
      }
      const deadline = getFakturPajakDeadline(invoice.publishedAt);
      if (!deadline) {
        return NextResponse.json({ error: "Waktu publikasi invoice tidak tersedia." }, { status: 409 });
      }

      const uploadedAt = new Date();
      const updated = await prisma.invoice.update({
        where: { id: invoice.id },
        data: {
          fakturPajak: body.fakturPajak,
          fakturPajakNama: body.fakturPajakNama.replace(/[\r\n]/g, "_").slice(0, 255),
          fakturPajakUploadedAt: uploadedAt,
        },
        select: { id: true, fakturPajakNama: true, fakturPajakUploadedAt: true },
      });
      return NextResponse.json({
        ...updated,
        fakturPajakDeadlineAt: deadline,
        terlambat: uploadedAt > deadline,
      });
    }

    if (session.user.role !== "FINANCE") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (typeof body.buktiTransfer !== "string" || typeof body.buktiTransferNama !== "string" || !Number.isFinite(body.nominalPembayaran) || body.nominalPembayaran <= 0 || typeof body.tanggalPembayaran !== "string" || Number.isNaN(new Date(body.tanggalPembayaran).getTime())) {
      return NextResponse.json({ error: "Nominal, tanggal pembayaran, dan bukti transfer wajib diisi." }, { status: 400 });
    }
    const fileMatch = body.buktiTransfer.match(
      /^data:(application\/pdf|image\/jpeg|image\/png);base64,([A-Za-z0-9+/]+={0,2})$/,
    );
    if (!fileMatch) {
      return NextResponse.json({ error: "Bukti transfer harus berupa PDF, JPG, atau PNG." }, { status: 400 });
    }
    const fileSize = Buffer.from(fileMatch[2], "base64").length;
    if (fileSize === 0 || fileSize > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Ukuran bukti transfer maksimal 5 MB." }, { status: 400 });
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: params.id },
      select: { id: true, status: true, statusPembayaran: true, totalTagihan: true, fakturPajakNama: true },
    });
    if (!invoice) {
      return NextResponse.json({ error: "Invoice tidak ditemukan." }, { status: 404 });
    }
    if (invoice.status !== "PUBLISHED" || invoice.statusPembayaran === "PAID") {
      return NextResponse.json({ error: "Invoice harus berstatus Published sebelum pembayaran dikonfirmasi." }, { status: 409 });
    }
    if (!invoice.fakturPajakNama) {
      return NextResponse.json({ error: "Vendor harus mengunggah faktur pajak sebelum pembayaran dikonfirmasi." }, { status: 409 });
    }
    if (body.nominalPembayaran !== invoice.totalTagihan) {
      return NextResponse.json({ error: "Nominal pembayaran harus sama dengan total tagihan invoice." }, { status: 400 });
    }
    const updated = await prisma.invoice.update({
      where: { id: invoice.id },
      data: {
        buktiTransfer: body.buktiTransfer,
        buktiTransferNama: body.buktiTransferNama.replace(/[\r\n]/g, "_").slice(0, 255),
        nominalPembayaran: body.nominalPembayaran,
        tanggalPembayaran: new Date(body.tanggalPembayaran),
        catatanPembayaran: typeof body.catatanPembayaran === "string" ? body.catatanPembayaran.slice(0, 2000) : null,
        statusPembayaran: "PAID",
      },
      select: { id: true, status: true, statusPembayaran: true, buktiTransferNama: true },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error("Invoice PATCH error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "FINANCE") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const invoice = await prisma.invoice.findUnique({ where: { id: params.id }, select: { id: true, status: true } });
    if (!invoice) return NextResponse.json({ error: "Invoice tidak ditemukan." }, { status: 404 });
    if (invoice.status !== "DRAFT") return NextResponse.json({ error: "Hanya invoice Draft yang dapat dihapus." }, { status: 409 });
    await prisma.$transaction([
      prisma.claim.deleteMany({ where: { invoiceId: invoice.id } }),
      prisma.invoice.delete({ where: { id: invoice.id } }),
    ]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Invoice draft DELETE error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
