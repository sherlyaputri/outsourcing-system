import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { expireMissingSkbn } from "@/lib/expire-missing-skbn";

const maxImageBytes = 5 * 1024 * 1024;
const maxTotalImageBytes = 15 * 1024 * 1024;

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isValidImage(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = value.match(/^data:image\/(?:jpeg|png);base64,([A-Za-z0-9+/]+=*)$/);
  return Boolean(match && Buffer.from(match[1], "base64").length <= maxImageBytes);
}

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "VENDOR" || !session.user.vendorId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await expireMissingSkbn();

    const availableOnly = new URL(req.url).searchParams.get("available") === "true";
    const employees = await prisma.vendorEmployee.findMany({
      where: {
        vendorId: session.user.vendorId,
        ...(availableOnly ? {
          status: { in: ["ACTIVE", "INACTIVE"] },
          skck: { not: null },
          candidates: { none: { status: { in: ["KANDIDAT", "TERPILIH"] } } },
        } : {}),
      },
      select: {
        id: true,
        name: true,
        nik: true,
        jenisSim: true,
        noSim: true,
        email: true,
        phone: true,
        alamat: true,
        kelurahan: true,
        kecamatan: true,
        kabKota: true,
        provinsi: true,
        domisiliSesuaiKtp: true,
        domisiliAlamat: true,
        domisiliKelurahan: true,
        domisiliKecamatan: true,
        domisiliKabKota: true,
        domisiliProvinsi: true,
        status: true,
        fotoKtp: true,
        fotoSim: true,
        skck: true,
      },
      orderBy: { name: "asc" },
    });
    return NextResponse.json(employees.map((employee) => ({
      ...employee,
      hasSkck: Boolean(employee.skck),
    })));
  } catch (error) {
    console.error("Vendor employee GET error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "VENDOR" || !session.user.vendorId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const employeeId = typeof body.employeeId === "string" ? body.employeeId.trim() : "";
    if (!employeeId) {
      return NextResponse.json({ error: "Data karyawan tidak valid." }, { status: 400 });
    }
    const employee = await prisma.vendorEmployee.findFirst({
      where: { id: employeeId, vendorId: session.user.vendorId },
      select: { id: true, skck: true, fotoKtp: true, fotoSim: true, nik: true, phone: true, noSim: true },
    });
    if (!employee) {
      return NextResponse.json({ error: "Data karyawan tidak ditemukan." }, { status: 404 });
    }

    const requiredFields = ["name", "nik", "phone", "email", "alamat", "kelurahan", "kecamatan", "kabKota", "provinsi"];
    if (requiredFields.some((field) => !isNonEmptyString(body[field]))) {
      return NextResponse.json({ error: "Semua data karyawan wajib diisi." }, { status: 400 });
    }
    const nikUnchanged = body.nik === employee.nik;
    const phoneUnchanged = body.phone === employee.phone;
    if (!/^\d{16}$/.test(body.nik.trim()) && !nikUnchanged) {
      return NextResponse.json({ error: "NIK KTP harus tepat 16 digit angka." }, { status: 400 });
    }
    const simProvided = Boolean(body.jenisSim || body.noSim || body.fotoSim);
    const simPhoto = body.fotoSim === undefined ? employee.fotoSim : body.fotoSim;
    const noSimUnchanged = body.noSim === employee.noSim;
    if (simProvided && (!isNonEmptyString(body.jenisSim) || !["A", "B1", "B2", "C", "D"].includes(body.jenisSim) || typeof body.noSim !== "string" || !/^\d+$/.test(body.noSim.trim()) || (body.noSim.trim().length > 16 && !noSimUnchanged) || !isValidImage(simPhoto))) {
      return NextResponse.json({ error: "Jika data SIM diisi, jenis, nomor, dan foto SIM wajib dilengkapi." }, { status: 400 });
    }
    if (!/^08\d{8,13}$/.test(body.phone.trim()) && !phoneUnchanged) {
      return NextResponse.json({ error: "No. HP harus berformat 08 dan maksimal 15 digit." }, { status: 400 });
    }
    const normalizedEmail = body.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return NextResponse.json({ error: "Email harus berformat nama@domain.com." }, { status: 400 });
    }
    if (body.fotoKtp !== undefined && !isValidImage(body.fotoKtp)) {
      return NextResponse.json({ error: "Foto KTP harus berupa JPG/PNG maksimal 5 MB." }, { status: 400 });
    }
    if (body.fotoSim !== undefined && body.fotoSim !== null && !isValidImage(body.fotoSim)) {
      return NextResponse.json({ error: "Foto SIM harus berupa JPG/PNG maksimal 5 MB." }, { status: 400 });
    }
    if (body.status !== undefined && !["ACTIVE", "INACTIVE"].includes(body.status)) {
      return NextResponse.json({ error: "Status karyawan tidak valid." }, { status: 400 });
    }
    if (body.skck !== undefined && (
      typeof body.skck !== "string" ||
      !/^data:(application\/pdf|image\/jpeg|image\/png);base64,[A-Za-z0-9+/]+=*$/.test(body.skck) ||
      Buffer.from(body.skck.split(",")[1], "base64").length === 0 ||
      Buffer.from(body.skck.split(",")[1], "base64").length > maxImageBytes
    )) {
      return NextResponse.json({ error: "SKCK harus berupa PDF/JPG/PNG maksimal 5 MB." }, { status: 400 });
    }
    if (!employee.skck && !body.skck) {
      return NextResponse.json({ error: "SKCK wajib diunggah sebelum data karyawan disimpan." }, { status: 400 });
    }
    if (typeof body.domisiliSesuaiKtp !== "boolean") {
      return NextResponse.json({ error: "Pilih apakah alamat domisili sama dengan alamat KTP." }, { status: 400 });
    }
    if (!body.domisiliSesuaiKtp && ![
      body.domisiliAlamat, body.domisiliKelurahan, body.domisiliKecamatan,
      body.domisiliKabKota, body.domisiliProvinsi,
    ].every(isNonEmptyString)) {
      return NextResponse.json({ error: "Alamat domisili yang berbeda dengan KTP wajib dilengkapi." }, { status: 400 });
    }
    const duplicate = await prisma.vendorEmployee.findFirst({
      where: {
        vendorId: session.user.vendorId,
        id: { not: employeeId },
        OR: [{ email: normalizedEmail }, { nik: body.nik.trim() }],
      },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json({ error: "Email atau NIK sudah terdaftar pada data karyawan Vendor ini." }, { status: 409 });
    }

    await prisma.vendorEmployee.update({
      where: { id: employeeId },
      data: {
        name: body.name.trim(),
        nik: nikUnchanged ? employee.nik : body.nik.trim(),
        jenisSim: body.jenisSim ? body.jenisSim.trim() : null,
        noSim: noSimUnchanged ? employee.noSim : body.noSim ? body.noSim.trim() : null,
        phone: phoneUnchanged ? employee.phone : body.phone.trim(),
        email: normalizedEmail,
        alamat: body.alamat.trim(),
        kelurahan: body.kelurahan.trim(),
        kecamatan: body.kecamatan.trim(),
        kabKota: body.kabKota.trim(),
        provinsi: body.provinsi.trim(),
        domisiliSesuaiKtp: body.domisiliSesuaiKtp,
        domisiliAlamat: body.domisiliSesuaiKtp ? null : body.domisiliAlamat.trim(),
        domisiliKelurahan: body.domisiliSesuaiKtp ? null : body.domisiliKelurahan.trim(),
        domisiliKecamatan: body.domisiliSesuaiKtp ? null : body.domisiliKecamatan.trim(),
        domisiliKabKota: body.domisiliSesuaiKtp ? null : body.domisiliKabKota.trim(),
        domisiliProvinsi: body.domisiliSesuaiKtp ? null : body.domisiliProvinsi.trim(),
        ...(body.status ? { status: body.status } : {}),
        ...(body.fotoKtp ? { fotoKtp: body.fotoKtp } : {}),
        ...(body.fotoSim === null || (!simProvided && body.fotoSim === undefined) ? { fotoSim: null } : body.fotoSim ? { fotoSim: body.fotoSim } : {}),
        ...(body.skck ? { skck: body.skck } : {}),
      },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Vendor employee PATCH error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "VENDOR" || !session.user.vendorId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      name, nik, fotoKtp, jenisSim, noSim, fotoSim, phone, email,
      alamat, kelurahan, kecamatan, kabKota, provinsi, skck,
      domisiliSesuaiKtp, domisiliAlamat, domisiliKelurahan, domisiliKecamatan, domisiliKabKota, domisiliProvinsi,
    } = body;

    if (!isNonEmptyString(name)) {
      return NextResponse.json({ error: "Nama karyawan wajib diisi." }, { status: 400 });
    }
    if (typeof nik !== "string" || !/^\d{16}$/.test(nik.trim())) {
      return NextResponse.json({ error: "NIK KTP harus tepat 16 digit angka." }, { status: 400 });
    }
    if (!isValidImage(fotoKtp)) {
      return NextResponse.json({ error: "Foto KTP wajib berupa JPG/PNG maksimal 5 MB." }, { status: 400 });
    }
    if (
      typeof skck !== "string" ||
      !/^data:(application\/pdf|image\/jpeg|image\/png);base64,[A-Za-z0-9+/]+=*$/.test(skck) ||
      Buffer.from(skck.split(",")[1], "base64").length === 0 ||
      Buffer.from(skck.split(",")[1], "base64").length > maxImageBytes
    ) {
      return NextResponse.json({ error: "SKCK wajib berupa PDF/JPG/PNG maksimal 5 MB." }, { status: 400 });
    }
    const simProvided = Boolean(jenisSim || noSim || fotoSim);
    if (simProvided && (!isNonEmptyString(jenisSim) || !["A", "B1", "B2", "C", "D"].includes(jenisSim) || typeof noSim !== "string" || !/^\d+$/.test(noSim.trim()) || noSim.trim().length > 16 || !isValidImage(fotoSim))) {
      return NextResponse.json({ error: "Jika data SIM diisi, jenis, nomor, dan foto SIM wajib dilengkapi." }, { status: 400 });
    }
    if (typeof phone !== "string" || !/^08\d{8,13}$/.test(phone.trim())) {
      return NextResponse.json({ error: "No. HP hanya boleh angka, berformat 08, dan maksimal 15 digit." }, { status: 400 });
    }
    if (!isNonEmptyString(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json({ error: "Email harus berformat nama@domain.com." }, { status: 400 });
    }
    if (![alamat, kelurahan, kecamatan, kabKota, provinsi].every(isNonEmptyString)) {
      return NextResponse.json({ error: "Alamat dan wilayah tempat tinggal wajib diisi." }, { status: 400 });
    }
    if (typeof domisiliSesuaiKtp !== "boolean") {
      return NextResponse.json({ error: "Pilih apakah alamat domisili sama dengan alamat KTP." }, { status: 400 });
    }
    if (!domisiliSesuaiKtp && ![
      domisiliAlamat, domisiliKelurahan, domisiliKecamatan, domisiliKabKota, domisiliProvinsi,
    ].every(isNonEmptyString)) {
      return NextResponse.json({ error: "Alamat domisili yang berbeda dengan KTP wajib dilengkapi." }, { status: 400 });
    }

    const totalImageBytes = [fotoKtp, ...(fotoSim ? [fotoSim] : []), skck].reduce(
      (total, image) => total + Buffer.from(image.split(",")[1], "base64").length,
      0,
    );
    if (totalImageBytes > maxTotalImageBytes) {
      return NextResponse.json({ error: "Total ukuran foto maksimal 15 MB." }, { status: 400 });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingEmployee = await prisma.vendorEmployee.findFirst({
      where: {
        vendorId: session.user.vendorId,
        OR: [{ email: normalizedEmail }, { nik: nik.trim() }],
      },
      select: { id: true },
    });
    if (existingEmployee) {
      return NextResponse.json({ error: "Email atau NIK sudah terdaftar pada data karyawan Vendor ini." }, { status: 409 });
    }

    const employee = await prisma.vendorEmployee.create({
      data: {
        vendorId: session.user.vendorId,
        name: name.trim(),
        nik: nik.trim(),
        fotoKtp,
        jenisSim: jenisSim || null,
        noSim: noSim ? noSim.trim() : null,
        fotoSim: fotoSim || null,
        skck,
        phone: phone.trim(),
        email: normalizedEmail,
        alamat: alamat.trim(),
        kelurahan: kelurahan.trim(),
        kecamatan: kecamatan.trim(),
        kabKota: kabKota.trim(),
        provinsi: provinsi.trim(),
        domisiliSesuaiKtp,
        domisiliAlamat: domisiliSesuaiKtp ? null : domisiliAlamat.trim(),
        domisiliKelurahan: domisiliSesuaiKtp ? null : domisiliKelurahan.trim(),
        domisiliKecamatan: domisiliSesuaiKtp ? null : domisiliKecamatan.trim(),
        domisiliKabKota: domisiliSesuaiKtp ? null : domisiliKabKota.trim(),
        domisiliProvinsi: domisiliSesuaiKtp ? null : domisiliProvinsi.trim(),
      },
    });
    return NextResponse.json(employee, { status: 201 });
  } catch (error) {
    console.error("Vendor employee POST error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
