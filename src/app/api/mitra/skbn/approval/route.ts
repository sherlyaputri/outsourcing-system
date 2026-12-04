import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "VM") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const documents = await prisma.mitraDocument.findMany({
    where: { name: "SKBN", reviewStatus: "PENDING" },
    select: { id: true, createdAt: true, viewedAt: true, mitraProfile: { select: { userId: true, idMitraOs: true, vendor: { select: { name: true } }, user: { select: { name: true } } } } },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json(documents.map(({ mitraProfile, ...doc }) => ({ ...doc, mitra: mitraProfile.user, mitraProfile: { userId: mitraProfile.userId, idMitraOs: mitraProfile.idMitraOs }, vendor: mitraProfile.vendor })));
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "VM") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await req.json();
  const documentId = typeof body.documentId === "string" ? body.documentId : "";
  const status = body.status;
  const reviewNote = typeof body.reviewNote === "string" ? body.reviewNote.trim().slice(0, 2000) : "";
  if (!documentId || !["VIEWED", "APPROVED", "REJECTED"].includes(status)) return NextResponse.json({ error: "Keputusan SKBN tidak valid." }, { status: 400 });
  if (status === "VIEWED") {
    await prisma.mitraDocument.updateMany({ where: { id: documentId, name: "SKBN", reviewStatus: "PENDING", viewedAt: null }, data: { viewedAt: new Date() } });
    return NextResponse.json({ success: true });
  }
  const result = await prisma.mitraDocument.updateMany({
    where: { id: documentId, name: "SKBN", reviewStatus: "PENDING", viewedAt: { not: null } },
    data: { reviewStatus: status, reviewNote: reviewNote || null, reviewedAt: new Date() },
  });
  if (!result.count) return NextResponse.json({ error: "Buka file SKBN terlebih dahulu atau dokumen sudah diproses." }, { status: 409 });
  return NextResponse.json({ success: true });
}
