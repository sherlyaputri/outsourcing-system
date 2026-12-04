import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export async function POST() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || session.user.role !== "VM") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: "Pencatatan manual langsung telah diganti dengan pengajuan banding vendor." }, { status: 410 });
  } catch (error) {
    console.error("Manual attendance POST error:", error);
    return NextResponse.json({ error: "Gagal mencatat absensi manual." }, { status: 500 });
  }
}
