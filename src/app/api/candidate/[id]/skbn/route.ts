import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function getCandidate(id: string) {
  return prisma.candidate.findUnique({ where: { id }, select: { id: true, name: true, skbn: true, accountRequest: { select: { status: true } } } });
}

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "VM") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const candidate = await getCandidate(params.id);
  if (!candidate?.skbn || candidate.accountRequest?.status !== "PENDING") return NextResponse.json({ error: "SKBN tidak ditemukan atau akun tidak menunggu persetujuan." }, { status: 404 });
  await prisma.candidate.update({ where: { id: candidate.id }, data: { skbnViewedAt: new Date() } });
  return NextResponse.json({ success: true });
}

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "VM") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const candidate = await getCandidate(params.id);
  if (!candidate?.skbn || candidate.accountRequest?.status !== "PENDING") return NextResponse.json({ error: "SKBN tidak ditemukan atau akun tidak menunggu persetujuan." }, { status: 404 });
  await prisma.candidate.update({ where: { id: candidate.id }, data: { skbnViewedAt: new Date() } });
  const match = candidate.skbn.match(/^data:(application\/pdf|image\/jpeg|image\/png);base64,([A-Za-z0-9+/]+=*)$/);
  if (!match) return NextResponse.json({ error: "Format SKBN tersimpan tidak valid." }, { status: 500 });
  return new NextResponse(Buffer.from(match[2], "base64"), { headers: { "Content-Type": match[1], "Content-Disposition": `inline; filename="SKBN-${encodeURIComponent(candidate.name)}"`, "Cache-Control": "private, no-store" } });
}
