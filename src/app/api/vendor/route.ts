import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { encryptInitialPassword, generateInitialPassword, tryDecryptInitialPassword } from "@/lib/initial-password";
import { parseVendorPositionCodes, parseVendorServicePricing, VENDOR_LOCATIONS, VENDOR_POSITIONS } from "@/lib/vendor-service-pricing";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const where = session.user.role === "VENDOR"
      ? session.user.vendorId ? { id: session.user.vendorId } : { id: "__missing_vendor__" }
      : {};

    if (session.user.role === "VM") {
      const vendors = await prisma.vendor.findMany({
        where,
        include: {
          _count: {
            select: { users: { where: { role: "MITRA" } } },
          },
          users: {
            where: { role: "VENDOR" },
            select: { email: true, initialPasswordEncrypted: true },
            take: 1,
          },
        },
        orderBy: { name: "asc" },
      });

      return NextResponse.json(vendors.map(({ users, ...vendor }) => {
        const vendorUser = users[0] ?? null;
        return {
          ...vendor,
          availablePositionCodes: parseVendorPositionCodes(vendor.availablePositionCodes),
          servicePricing: parseVendorServicePricing(vendor.servicePricing),
          initialUsername: vendorUser?.email || vendor.email || null,
          initialPassword: tryDecryptInitialPassword(vendorUser?.initialPasswordEncrypted),
        };
      }));
    }

    const vendors = await prisma.vendor.findMany({
      where,
      include: {
        _count: {
          select: { users: { where: { role: "MITRA" } } },
        },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json(vendors.map((vendor) => ({
      ...vendor,
      availablePositionCodes: parseVendorPositionCodes(vendor.availablePositionCodes),
      servicePricing: parseVendorServicePricing(vendor.servicePricing),
    })));
  } catch (error) {
    console.error("Vendor GET error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "VM") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const paymentTermsDays = Number(body.paymentTermsDays ?? 30);
    const availablePositionCodes: unknown = body.availablePositionCodes ?? [];
    const validPositionCodes = new Set<string>(VENDOR_POSITIONS.map((position) => position.code));
    if (!name || !email || !phone) return NextResponse.json({ error: "Nama vendor, email, dan nomor telepon wajib diisi." }, { status: 400 });
    if (!Number.isInteger(paymentTermsDays) || paymentTermsDays < 0 || paymentTermsDays > 365) return NextResponse.json({ error: "TOP harus berupa 0–365 hari." }, { status: 400 });
    if (name.length > 200 || phone.length > 30 || !/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json({ error: "Data vendor tidak valid." }, { status: 400 });
    }
    if (
      !Array.isArray(availablePositionCodes)
      || availablePositionCodes.some((code) => typeof code !== "string" || !validPositionCodes.has(code))
      || new Set(availablePositionCodes).size !== availablePositionCodes.length
    ) {
      return NextResponse.json({ error: "Daftar jabatan yang boleh disediakan vendor tidak valid." }, { status: 400 });
    }
    const [existingUser, existingVendor] = await Promise.all([
      prisma.user.findUnique({ where: { email }, select: { id: true } }),
      prisma.vendor.findFirst({ where: { email }, select: { id: true } }),
    ]);
    if (existingUser || existingVendor) return NextResponse.json({ error: "Email sudah digunakan." }, { status: 409 });
    const vendor = await prisma.vendor.create({
      data: {
        name,
        email,
        phone,
        paymentTermsDays,
        availablePositionCodes: JSON.stringify(availablePositionCodes),
        status: "PENDING",
      },
    });
    return NextResponse.json(vendor, { status: 201 });
  } catch (error) {
    console.error("Vendor POST error:", error);
    return NextResponse.json({ error: "Vendor gagal ditambahkan." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const body = await req.json();
    const action = typeof body.action === "string" ? body.action : "REMOVE";
    const vendorId = typeof body.vendorId === "string" ? body.vendorId.trim() : "";

    if (session?.user.role === "VENDOR" && action === "UPDATE_PROFILE") {
      if (!session.user.vendorId) return NextResponse.json({ error: "Akun vendor tidak terhubung ke data perusahaan." }, { status: 403 });
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const address = typeof body.address === "string" ? body.address.trim() : "";
      const npwp = typeof body.npwp === "string" ? body.npwp.trim() : "";
      const picName = typeof body.picName === "string" ? body.picName.trim() : "";
      const picPhone = typeof body.picPhone === "string" ? body.picPhone.trim() : "";
      const bankAccountName = typeof body.bankAccountName === "string" ? body.bankAccountName.trim() : "";
      const bankAccountNumber = typeof body.bankAccountNumber === "string" ? body.bankAccountNumber.trim() : "";
      const companyTaxStatus = typeof body.companyTaxStatus === "string" ? body.companyTaxStatus.trim() : "";
      if (!name || !address || !npwp || !picName || !picPhone || !bankAccountName || !bankAccountNumber || !companyTaxStatus) {
        return NextResponse.json({ error: "Lengkapi semua data perusahaan dan PIC." }, { status: 400 });
      }
      if (!["PKP", "NON_PKP"].includes(companyTaxStatus)) return NextResponse.json({ error: "Status perpajakan perusahaan tidak valid." }, { status: 400 });
      if (name.length > 200 || npwp.length > 40 || picName.length > 200 || companyTaxStatus.length > 100) {
        return NextResponse.json({ error: "Ada data yang melebihi batas panjang." }, { status: 400 });
      }
      const vendor = await prisma.$transaction(async (tx) => {
        const updatedVendor = await tx.vendor.update({
          where: { id: session.user.vendorId! },
          data: { name, address, phone: picPhone, npwp, picName, picPhone, bankAccountName, bankAccountNumber, companyTaxStatus },
        });
        await tx.user.updateMany({
          where: { vendorId: session.user.vendorId!, role: "VENDOR" },
          data: { name: picName, phone: picPhone },
        });
        return updatedVendor;
      });
      return NextResponse.json(vendor);
    }

    if (!session || session.user.role !== "VM") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    if (action === "GENERATE_CREDENTIALS") {
      if (!vendorId) return NextResponse.json({ error: "Pilih vendor yang akan diaktifkan." }, { status: 400 });
      const vendor = await prisma.vendor.findUnique({ where: { id: vendorId } });
      if (!vendor) return NextResponse.json({ error: "Vendor tidak ditemukan." }, { status: 404 });
      if (vendor.status !== "PENDING") return NextResponse.json({ error: "Kredensial hanya dapat dibuat untuk vendor berstatus menunggu." }, { status: 409 });
      if (!vendor.email) return NextResponse.json({ error: "Email akun vendor belum tersedia." }, { status: 409 });

      const existingUser = await prisma.user.findUnique({ where: { email: vendor.email } });
      if (existingUser && (existingUser.role !== "VENDOR" || (existingUser.vendorId && existingUser.vendorId !== vendor.id))) {
        return NextResponse.json({ error: "Email vendor sudah digunakan oleh akun lain." }, { status: 409 });
      }
      if (existingUser?.status === "ACTIVE") return NextResponse.json({ error: "Email sudah terhubung ke akun aktif." }, { status: 409 });
      const initialPassword = generateInitialPassword();
      const hashedPassword = await bcrypt.hash(initialPassword, 10);
      const initialPasswordEncrypted = encryptInitialPassword(initialPassword);
      const result = await prisma.$transaction(async (tx) => {
        if (existingUser) {
          await tx.user.update({
            where: { id: existingUser.id },
            data: { name: existingUser.name || vendor.name, password: hashedPassword, initialPasswordEncrypted, role: "VENDOR", status: "ACTIVE", phone: vendor.phone, vendorId: vendor.id },
          });
        } else {
          await tx.user.create({
            data: { name: vendor.name, email: vendor.email!, password: hashedPassword, initialPasswordEncrypted, role: "VENDOR", status: "ACTIVE", phone: vendor.phone, vendorId: vendor.id },
          });
        }
        const updatedVendor = await tx.vendor.update({ where: { id: vendor.id }, data: { status: "ACTIVE" } });
        return { vendor: updatedVendor, initialPassword };
      });
      return NextResponse.json(result);
    }

    if (action === "UPDATE_MANAGEMENT_FEE") {
      const rate = Number(body.managementFeeRate);
      if (!vendorId || !Number.isFinite(rate) || rate < 0.035 || rate > 0.04) {
        return NextResponse.json({ error: "Management fee harus antara 3,5% dan 4%." }, { status: 400 });
      }
      const vendor = await prisma.vendor.findUnique({ where: { id: vendorId }, select: { id: true } });
      if (!vendor) return NextResponse.json({ error: "Vendor tidak ditemukan." }, { status: 404 });
      return NextResponse.json(await prisma.vendor.update({ where: { id: vendorId }, data: { managementFeeRate: rate } }));
    }

    if (action === "UPDATE_PAYMENT_TERMS") {
      const paymentTermsDays = Number(body.paymentTermsDays);
      if (!vendorId || !Number.isInteger(paymentTermsDays) || paymentTermsDays < 0 || paymentTermsDays > 365) {
        return NextResponse.json({ error: "TOP harus berupa 0–365 hari." }, { status: 400 });
      }
      const exists = await prisma.vendor.findUnique({ where: { id: vendorId }, select: { id: true } });
      if (!exists) return NextResponse.json({ error: "Vendor tidak ditemukan." }, { status: 404 });
      return NextResponse.json(await prisma.vendor.update({ where: { id: vendorId }, data: { paymentTermsDays } }));
    }

    if (action === "SAVE_SERVICE_SETTINGS") {
      const availablePositionCodes: unknown = body.availablePositionCodes;
      const servicePricing: unknown = body.servicePricing;
      const paymentTermsDays = Number(body.paymentTermsDays);
      const validPositionCodes = new Set<string>(VENDOR_POSITIONS.map((position) => position.code));
      const validLocations = new Set<string>(VENDOR_LOCATIONS);
      if (!vendorId || !Array.isArray(availablePositionCodes) || !Array.isArray(servicePricing)
        || !Number.isInteger(paymentTermsDays) || paymentTermsDays < 0 || paymentTermsDays > 365) {
        return NextResponse.json({ error: "Data jabatan dan tarif vendor tidak valid." }, { status: 400 });
      }
      if (
        availablePositionCodes.some((code) => typeof code !== "string" || !validPositionCodes.has(code))
        || new Set(availablePositionCodes).size !== availablePositionCodes.length
      ) {
        return NextResponse.json({ error: "Daftar kode jabatan tidak valid." }, { status: 400 });
      }
      const normalizedPricing: { positionCode: string; locationCode: string; dailyRate: number; managementFeeRate: number }[] = [];
      const pricingKeys = new Set<string>();
      for (const item of servicePricing) {
        if (!item || typeof item !== "object") return NextResponse.json({ error: "Data tarif vendor tidak valid." }, { status: 400 });
        const price = item as Record<string, unknown>;
        if (
          typeof price.positionCode !== "string" || !validPositionCodes.has(price.positionCode)
          || typeof price.locationCode !== "string" || !validLocations.has(price.locationCode)
          || typeof price.dailyRate !== "number" || !Number.isFinite(price.dailyRate) || price.dailyRate < 0 || price.dailyRate > 1_000_000_000
          || typeof price.managementFeeRate !== "number" || !Number.isFinite(price.managementFeeRate) || price.managementFeeRate < 0 || price.managementFeeRate > 1
        ) return NextResponse.json({ error: "Tarif harus Rp0–Rp1.000.000.000 dan management fee 0–100%." }, { status: 400 });
        const key = `${price.positionCode}:${price.locationCode}`;
        if (pricingKeys.has(key)) return NextResponse.json({ error: "Jabatan dan lokasi tarif tidak boleh duplikat." }, { status: 400 });
        pricingKeys.add(key);
        normalizedPricing.push({
          positionCode: price.positionCode,
          locationCode: price.locationCode,
          dailyRate: price.dailyRate,
          managementFeeRate: price.managementFeeRate,
        });
      }
      const exists = await prisma.vendor.findUnique({ where: { id: vendorId }, select: { id: true } });
      if (!exists) return NextResponse.json({ error: "Vendor tidak ditemukan." }, { status: 404 });
      const updated = await prisma.vendor.update({
        where: { id: vendorId },
        data: {
          availablePositionCodes: JSON.stringify(availablePositionCodes),
          servicePricing: JSON.stringify(normalizedPricing),
          paymentTermsDays,
        },
      });
      return NextResponse.json({
        ...updated,
        availablePositionCodes: parseVendorPositionCodes(updated.availablePositionCodes),
        servicePricing: parseVendorServicePricing(updated.servicePricing),
      });
    }

    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (!vendorId || !reason) {
      return NextResponse.json({ error: "Pilih Vendor dan isi alasan remove." }, { status: 400 });
    }
    if (reason.length > 2000) {
      return NextResponse.json({ error: "Alasan maksimal 2.000 karakter." }, { status: 400 });
    }

    const vendor = await prisma.vendor.findUnique({
      where: { id: vendorId },
      select: { id: true, status: true },
    });
    if (!vendor) {
      return NextResponse.json({ error: "Vendor tidak ditemukan." }, { status: 404 });
    }
    if (vendor.status !== "ACTIVE") {
      return NextResponse.json({ error: "Vendor ini sudah tidak aktif." }, { status: 409 });
    }

    const activeRequests = await prisma.oSRequest.count({
      where: {
        vendorId,
        status: { notIn: ["COMPLETED", "NOT_SELECTED", "REJECTED"] },
      },
    });
    if (activeRequests > 0) {
      return NextResponse.json({
        error: "Vendor masih memiliki Request OS yang berjalan. Selesaikan proses tersebut sebelum melakukan remove.",
      }, { status: 409 });
    }

    const removedAt = new Date();
    const result = await prisma.$transaction(async (tx) => {
      const updatedVendor = await tx.vendor.update({
        where: { id: vendorId },
        data: { status: "INACTIVE", removalReason: reason, removedAt },
      });
      await tx.mitraProfile.updateMany({
        where: { vendorId, status: "ACTIVE" },
        data: { status: "INACTIVE", endDate: removedAt },
      });
      await tx.user.updateMany({
        where: { vendorId, status: "ACTIVE" },
        data: { status: "INACTIVE" },
      });
      return updatedVendor;
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("Vendor removal PATCH error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
