import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function parseDate(ymd: unknown) {
  if (typeof ymd !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [year, month, day] = ymd.split("-").map(Number);
  const calendarDate = new Date(Date.UTC(year, month - 1, day));
  if (calendarDate.getUTCFullYear() !== year || calendarDate.getUTCMonth() !== month - 1 || calendarDate.getUTCDate() !== day) return null;
  return new Date(calendarDate.getTime() - 7 * 60 * 60 * 1000);
}

function isWithinDeadline(date: Date, now = new Date()) {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
  const [year, month, day] = ymd.split("-").map(Number);
  const deadlineExclusive = new Date(Date.UTC(year, month - 1, day + 2) - 7 * 60 * 60 * 1000);
  const todayYmd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return ymd <= todayYmd && now < deadlineExclusive;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || !["VM", "VENDOR"].includes(session.user.role)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const evidenceId = new URL(req.url).searchParams.get("evidenceId");
  if (evidenceId) {
    const appeal = await prisma.attendanceAppeal.findUnique({ where: { id: evidenceId }, select: { evidence: true, vendorId: true } });
    if (!appeal || (session.user.role === "VENDOR" && appeal.vendorId !== session.user.vendorId)) return NextResponse.json({ error: "Bukti banding tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ evidence: appeal.evidence });
  }
  const appeals = await prisma.attendanceAppeal.findMany({
    where: session.user.role === "VM" ? { status: "PENDING" } : { vendorId: session.user.vendorId || "__none__" },
    include: { user: { select: { id: true, name: true } }, vendor: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(appeals.map(({ evidence, ...appeal }) => ({ ...appeal, hasEvidence: Boolean(evidence) })));
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "VENDOR" || !session.user.vendorId) return NextResponse.json({ error: "Hanya Vendor yang dapat mengajukan banding absensi." }, { status: 403 });
  const body = await req.json();
  const { userId, type, reason } = body;
  const date = parseDate(body.date);
  if (typeof userId !== "string" || !date) return NextResponse.json({ error: "Mitra dan tanggal absensi wajib dipilih." }, { status: 400 });
  if (!isWithinDeadline(date)) return NextResponse.json({ error: "Batas pengajuan banding adalah sampai H+1 setelah tanggal absensi." }, { status: 400 });
  if (!(["HADIR", "ALPHA"] as unknown[]).includes(type)) return NextResponse.json({ error: "Status kehadiran tidak valid." }, { status: 400 });
  if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 2000) return NextResponse.json({ error: "Alasan wajib diisi, maksimal 2.000 karakter." }, { status: 400 });
  const evidence = body.evidence;
  if (typeof evidence !== "string") return NextResponse.json({ error: "Foto bukti wajib diunggah." }, { status: 400 });
  const match = evidence.match(/^data:image\/(jpeg|png);base64,([A-Za-z0-9+/]+=*)$/);
  if (!match || Buffer.from(match[2], "base64").length === 0 || Buffer.from(match[2], "base64").length > 5 * 1024 * 1024) return NextResponse.json({ error: "Foto bukti harus JPG/PNG maksimal 5 MB." }, { status: 400 });
  const rangeEnd = new Date(date.getTime() + 24 * 60 * 60 * 1000);
  const mitra = await prisma.user.findFirst({ where: { id: userId, role: "MITRA", vendorId: session.user.vendorId }, select: { id: true } });
  if (!mitra) return NextResponse.json({ error: "Mitra tidak ditemukan di vendor Anda." }, { status: 404 });
  const existing = await prisma.attendance.findFirst({ where: { userId, date: { gte: date, lt: rangeEnd } }, select: { id: true } });
  if (existing) return NextResponse.json({ error: "Absensi untuk tanggal tersebut sudah tercatat." }, { status: 409 });
  const pending = await prisma.attendanceAppeal.findFirst({ where: { userId, date: { gte: date, lt: rangeEnd }, status: "PENDING" }, select: { id: true } });
  if (pending) return NextResponse.json({ error: "Pengajuan banding untuk tanggal tersebut masih menunggu VM." }, { status: 409 });
  const appeal = await prisma.attendanceAppeal.create({ data: { vendorId: session.user.vendorId, userId, date, type, reason: reason.trim(), evidence } });
  return NextResponse.json({ id: appeal.id }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "VM") return NextResponse.json({ error: "Hanya VM yang dapat memproses banding absensi." }, { status: 403 });
  const body = await req.json();
  const appealId = typeof body.appealId === "string" ? body.appealId : "";
  const status = body.status;
  const reviewNote = typeof body.reviewNote === "string" ? body.reviewNote.trim().slice(0, 2000) : "";
  if (!appealId || !["APPROVED", "REJECTED"].includes(status)) return NextResponse.json({ error: "Keputusan banding tidak valid." }, { status: 400 });
  const appeal = await prisma.attendanceAppeal.findUnique({ where: { id: appealId }, include: { user: { select: { id: true, vendorId: true } } } });
  if (!appeal || appeal.status !== "PENDING") return NextResponse.json({ error: "Pengajuan tidak ditemukan atau sudah diproses." }, { status: 409 });
  if (status === "APPROVED") {
    const exists = await prisma.attendance.findFirst({ where: { userId: appeal.userId, date: { gte: appeal.date, lt: new Date(appeal.date.getTime() + 24 * 60 * 60 * 1000) } }, select: { id: true } });
    if (exists) return NextResponse.json({ error: "Absensi tanggal tersebut sudah dicatat. Pengajuan tidak dapat disetujui." }, { status: 409 });
  }
  await prisma.$transaction(async (tx) => {
    if (status === "APPROVED") await tx.attendance.create({ data: { userId: appeal.userId, date: appeal.date, type: appeal.type, fotoCheckIn: appeal.type === "HADIR" ? appeal.evidence : null, note: `[Banding vendor disetujui] ${appeal.reason}` } });
    await tx.attendanceAppeal.update({ where: { id: appeal.id }, data: { status, reviewNote: reviewNote || null, reviewedAt: new Date(), reviewedBy: session.user.id } });
  });
  return NextResponse.json({ success: true });
}
