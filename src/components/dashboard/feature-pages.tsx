"use client";

import { Children, FormEvent, isValidElement, ReactNode, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DEFAULT_PAGE_SIZE, TablePagination } from "@/components/ui/table-pagination";
import { FileText, User, Mail, Phone, MapPin, Briefcase, CreditCard, Shield, ExternalLink, Calendar, Edit, Eye, Check, Upload, Search, RotateCcw, Copy, KeyRound } from "lucide-react";
import { cn, formatCurrency, formatDate, getStatusLabel } from "@/lib/utils";
import { InvoiceManagementPage } from "@/components/dashboard/invoice-management";
import { getPositionCode, VENDOR_LOCATIONS, VENDOR_POSITIONS, type VendorServicePrice } from "@/lib/vendor-service-pricing";

interface ApiState<T> {
  data: T;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

interface Vendor {
  id: string;
  name: string;
  status: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  npwp?: string | null;
  picName?: string | null;
  picPhone?: string | null;
  bankAccountName?: string | null;
  bankAccountNumber?: string | null;
  companyTaxStatus?: string | null;
  managementFeeRate: number;
  paymentTermsDays?: number;
  availablePositionCodes?: string[];
  servicePricing?: VendorServicePrice[];
  initialUsername?: string | null;
  initialPassword?: string | null;
  removalReason?: string | null;
  removedAt?: string | null;
  _count?: { users: number };
}

interface Mitra {
  id: string;
  name: string;
  email: string;
  status: string;
  avatar?: string | null;
  initialPassword?: string | null;
  phone?: string | null;
  vendor?: { name: string } | null;
  mitraProfile?: {
    idMitraOs?: string | null;
    vendorId?: string;
    waktuKerja?: string | null;
    skbnDeadlineAt?: string | null;
    posisi?: string | null;
    penempatan?: string | null;
    fotoSelfie?: string | null;
    alamat?: string | null;
    kelurahan?: string | null;
    kecamatan?: string | null;
    kabKota?: string | null;
    provinsi?: string | null;
    domisiliSesuaiKtp?: boolean;
    domisiliAlamat?: string | null;
    domisiliKelurahan?: string | null;
    domisiliKecamatan?: string | null;
    domisiliKabKota?: string | null;
    domisiliProvinsi?: string | null;
    fotoKtp?: string | null;
    jenisSim?: string | null;
    noSim?: string | null;
    fotoSim?: string | null;
    skck?: string | null;
    namaBank?: string | null;
    noRekening?: string | null;
    nik?: string | null;
    id?: string;
    tempatLahir?: string | null;
    tanggalLahir?: string | null;
    noBpjs?: string | null;
    documents?: { id: string; name: string; mimeType: string; createdAt: string; reviewStatus?: string }[];
  } | null;
}

interface OSCandidate {
  id: string;
  vendorId?: string | null;
  vendor?: { id: string; name: string } | null;
  name: string;
  email?: string | null;
  phone?: string | null;
  nik?: string | null;
  fotoKtp?: string | null;
  fotoSeluruhBadan?: string | null;
  formInterview?: string | null;
  hasilTesMengemudi?: string | null;
  jenisSim?: string | null;
  noSim?: string | null;
  fotoSim?: string | null;
  skck?: string | null;
  skbn?: string | null;
  alamat?: string | null;
  kelurahan?: string | null;
  kecamatan?: string | null;
  kabKota?: string | null;
  provinsi?: string | null;
  domisiliSesuaiKtp?: boolean;
  domisiliAlamat?: string | null;
  domisiliKelurahan?: string | null;
  domisiliKecamatan?: string | null;
  domisiliKabKota?: string | null;
  domisiliProvinsi?: string | null;
  status: string;
  replacementMitraProfileId?: string | null;
  alasanKeputusan?: string | null;
  accountRequest?: { status: string; vendorId?: string | null } | null;
}

function getMissingCandidateFields(candidate: OSCandidate, position?: string | null): string[] {
  // Document contents are intentionally loaded only when opened. The API validates the stored files on decision.
  const requiredFields: [string, string | null | undefined][] = [
    ["Nama Mitra", candidate.name],
    ["NIK", candidate.nik],
    ...(needsSim(position) ? [["Jenis SIM", candidate.jenisSim], ["Nomor SIM", candidate.noSim]] as [string, string | null | undefined][] : []),
    ["No. HP", candidate.phone],
    ["Email", candidate.email],
    ["Alamat", candidate.alamat],
    ["Kelurahan/Desa", candidate.kelurahan],
    ["Kecamatan", candidate.kecamatan],
    ["Kabupaten/Kota", candidate.kabKota],
    ["Provinsi", candidate.provinsi],
  ];
  return requiredFields.filter(([, value]) => !value?.trim()).map(([label]) => label);
}

interface AccountRequest {
  id: string;
  type: string;
  name: string;
  email: string;
  phone?: string | null;
  status: string;
  createdAt?: string;
  vendorName?: string | null;
  catatan?: string | null;
  requester?: { name: string; role: string };
  handler?: { name: string; role: string } | null;
  candidate?: {
    id: string;
    hasSkbn?: boolean;
    skbnViewedAt?: string | null;
    nik?: string | null;
    fotoKtp?: string | null;
    fotoSeluruhBadan?: string | null;
    formInterview?: string | null;
    hasilTesMengemudi?: string | null;
    jenisSim?: string | null;
    noSim?: string | null;
    fotoSim?: string | null;
    skck?: string | null;
    alamat?: string | null;
    kelurahan?: string | null;
    kecamatan?: string | null;
    kabKota?: string | null;
    provinsi?: string | null;
    domisiliSesuaiKtp?: boolean | null;
    domisiliAlamat?: string | null;
    domisiliKelurahan?: string | null;
    domisiliKecamatan?: string | null;
    domisiliKabKota?: string | null;
    domisiliProvinsi?: string | null;
    alasanKeputusan?: string | null;
    osRequest: { id: string; type: string; jumlah: number; posisi?: string | null; penempatan?: string | null; waktuKerja?: string | null };
  } | null;
}

interface CandidateDraft {
  name: string;
  nik: string;
  fotoKtp: File | null;
  fotoSeluruhBadan: File | null;
  jenisSim: string;
  noSim: string;
  fotoSim: File | null;
  skck: File | null;
  skbn: File | null;
  phone: string;
  email: string;
  alamat: string;
  kelurahan: string;
  kecamatan: string;
  kabKota: string;
  provinsi: string;
  domisiliSesuaiKtp: string;
  domisiliAlamat: string;
  domisiliKelurahan: string;
  domisiliKecamatan: string;
  domisiliKabKota: string;
  domisiliProvinsi: string;
}

interface VendorEmployee {
  id: string;
  status: string;
  name: string;
  nik: string;
  jenisSim?: string | null;
  noSim?: string | null;
  email: string;
  phone: string;
  alamat: string;
  kelurahan: string;
  kecamatan: string;
  kabKota: string;
  provinsi: string;
  domisiliSesuaiKtp: boolean;
  domisiliAlamat?: string | null;
  domisiliKelurahan?: string | null;
  domisiliKecamatan?: string | null;
  domisiliKabKota?: string | null;
  domisiliProvinsi?: string | null;
  hasSkck: boolean;
  fotoKtp?: string | null;
  fotoSim?: string | null;
  skck?: string | null;
}

interface CandidateSubmissionDraft extends CandidateDraft {
  source: "NEW" | "EMPLOYEE";
  employeeId: string;
}

interface Region {
  id: string;
  name: string;
}

interface Claim {
  id: string;
  vendorId?: string;
  createdAt?: string;
  bulan: string;
  jenisClaim: string;
  jumlahMitra: number;
  nominal: number;
  status: string;
  catatan?: string | null;
  hasDokumen: boolean;
  dokumenNama?: string | null;
  vendor?: { name: string };
}

interface Invoice {
  id: string;
  createdAt?: string;
  nomorInvoice: string;
  bulan: string;
  totalAmount: number;
  totalPotonganKlaim?: number;
  totalBersih?: number;
  claims?: Array<{ id: string; jenisClaim: string; nominal: number; catatan?: string | null }>;
  status: string;
  hasDokumen: boolean;
  dokumenNama?: string | null;
  hasBuktiTransfer: boolean;
  buktiTransferNama?: string | null;
  tanggalJatuhTempo?: string | null;
  catatan?: string | null;
  vendor?: { id?: string; name: string };
}

interface OSRequestApproval {
  id: string;
  level: string;
  status: string;
  catatan?: string | null;
  updatedAt?: string;
  approver?: { name: string; role: string };
}

interface OSRequestVendorAssignment {
  id: string;
  vendorId: string;
  status: string;
  notifiedAt?: string;
  submittedAt?: string | null;
  vendor?: { id: string; name: string };
}

interface OSRequest {
  id: string;
  type: string;
  status: string;
  jumlah: number;
  tanggalMulaiKerja?: string | null;
  idPergantian?: string | null;
  idMitraOs?: string | null;
  mitraTargets?: string[] | null;
  posisi?: string | null;
  penempatan?: string | null;
  waktuKerja?: string | null;
  alasan?: string | null;
  catatan?: string | null;
  vendorId?: string | null;
  vendorNotifiedAt?: string | null;
  vendorSubmittedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  requester?: { name: string; role: string };
  vendor?: { name: string } | null;
  vendorAssignments?: OSRequestVendorAssignment[];
  myVendorAssignment?: { id: string; status: string; notifiedAt?: string; submittedAt?: string | null } | null;
  approvals?: OSRequestApproval[];
  candidates?: OSCandidate[];
}

function needsSim(position?: string | null) {
  if (!position) return true;
  return /^(OS002|OS003|OS004|OS005)\b/.test(position || "");
}

function isDriverPosition(position?: string | null) {
  return /^(OS002|OS005)\b/.test(position || "");
}

function simTypesForPosition(position?: string | null) {
  if (!position) return ["A", "B1", "B2", "C", "D"];
  if (/^OS002\b/.test(position || "")) return ["A"];
  if (/^OS003\b|^OS004\b/.test(position || "")) return ["C"];
  if (/^OS005\b/.test(position || "")) return ["B1", "B2"];
  return [];
}

function getOSRequestStatus(status: string) {
  const statuses: Record<string, string> = {
    PENDING: "OS_WAITING_GM",
    APPROVED_GM: "OS_WAITING_COO",
    APPROVED_COO: "OS_WAITING_VM_VENDOR",
    VENDOR_SELECTED: "OS_WAITING_VENDOR_DATA",
    IN_PROGRESS: "OS_WAITING_SELECTION",
    WAITING_SELECTION: "OS_WAITING_SELECTION",
    WAITING_VENDOR_REQUEST: "OS_WAITING_VENDOR_REQUEST",
    WAITING_ACTIVATION: "OS_WAITING_ACTIVATION",
    NOT_SELECTED: "OS_NOT_SELECTED",
  };
  return statuses[status] || status;
}

interface Approval {
  id: string;
  createdAt?: string;
  status: string;
  level: string;
  catatan?: string | null;
  osRequest: OSRequest;
}

function useApiData<T>(url: string, initialData: T): ApiState<T> {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetch(url)
      .then(async (response) => {
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(result.error || `Permintaan gagal (${response.status})`);
        }
        return response.json() as Promise<T>;
      })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((fetchError: unknown) => {
        if (active) {
          setError(fetchError instanceof Error ? fetchError.message : "Gagal memuat data");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [revision, url]);

  return { data, loading, error, reload: () => setRevision((value) => value + 1) };
}

async function sendJson(url: string, method: string, body: unknown) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.error || `Permintaan gagal (${response.status})`);
  }
  window.dispatchEvent(new Event("dashboard:notifications-refresh"));
  return result;
}

function FeaturePage({
  title,
  description,
  roles,
  children,
}: {
  title: string;
  description: string;
  roles: string[];
  children: ReactNode;
}) {
  return (
    <DashboardLayout allowedRoles={roles}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="text-muted-foreground">{description}</p>
        </div>
        {children}
      </div>
    </DashboardLayout>
  );
}

function DataTable({
  headers,
  children,
  pageSize,
}: {
  headers: string[];
  children: ReactNode;
  pageSize?: number;
}) {
  const [sort, setSort] = useState<{ column: number; direction: "asc" | "desc" } | null>(null);
  const [page, setPage] = useState(1);
  const rows = Children.toArray(children);

  useEffect(() => {
    setPage(1);
  }, [rows.length, sort]);

  const sortedRows = sort
    ? [...rows].sort((left, right) => {
      const getCellText = (row: ReactNode, column: number) => {
        if (!isValidElement<{ children?: ReactNode }>(row)) return "";
        const cells = Children.toArray(row.props.children);
        const cell = cells[column];
        return isValidElement<{ children?: ReactNode }>(cell)
          ? getSortableText(cell.props.children)
          : getSortableText(cell);
      };
      const comparison = getCellText(left, sort.column).localeCompare(
        getCellText(right, sort.column),
        "id",
        { numeric: true, sensitivity: "base" },
      );
      return sort.direction === "asc" ? comparison : -comparison;
    })
    : rows;

  const hasPagination = Boolean(pageSize && pageSize > 0);
  const totalPages = hasPagination ? Math.max(1, Math.ceil(sortedRows.length / pageSize!)) : 1;
  const safePage = Math.min(page, totalPages);
  const displayedRows = hasPagination
    ? sortedRows.slice((safePage - 1) * pageSize!, safePage * pageSize!)
    : sortedRows;

  return (
    <div>
      <Table>
        <TableHeader>
          <TableRow>
            {headers.map((header, column) => (
              <TableHead key={header} aria-sort={
                sort?.column === column
                  ? sort.direction === "asc" ? "ascending" : "descending"
                  : "none"
              }>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-left"
                  onClick={() => setSort((current) => ({
                    column,
                    direction: current?.column === column && current.direction === "asc" ? "desc" : "asc",
                  }))}
                >
                  {header}
                  <span className="text-xs text-muted-foreground">
                    {sort?.column === column ? (sort.direction === "asc" ? "A-Z" : "Z-A") : "↕"}
                  </span>
                </button>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>{displayedRows}</TableBody>
      </Table>
      {hasPagination && (
        <TablePagination
          totalItems={sortedRows.length}
          currentPage={safePage}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}

function getSortableText(value: ReactNode): string {
  if (value == null || typeof value === "boolean") return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(getSortableText).join(" ");
  if (isValidElement<{ children?: ReactNode; status?: string; "aria-label"?: string }>(value)) {
    return getSortableText(
      value.props.children ?? value.props["aria-label"] ?? value.props.status ?? "",
    );
  }
  return "";
}

function LoadingError({
  loading,
  error,
  empty,
}: {
  loading: boolean;
  error: string | null;
  empty: boolean;
}) {
  if (loading) return <p className="p-6 text-muted-foreground">Memuat data...</p>;
  if (error) return <p role="alert" className="p-6 text-red-600">{error}</p>;
  if (empty) return <p className="p-6 text-muted-foreground">Belum ada data.</p>;
  return null;
}

function FormError({ error }: { error: string | null }) {
  return error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null;
}

function RequiredMark() {
  return <span aria-label="wajib diisi" className="font-bold text-red-600"> *</span>;
}

function OptionalMark() {
  return <span className="text-xs text-muted-foreground"> (Opsional)</span>;
}

const fieldClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

export function MitraManagementPage() {
  const { data: session } = useSession();
  const mitras = useApiData<Mitra[]>("/api/mitra", []);
  const [editingMitra, setEditingMitra] = useState<Mitra | null>(null);
  const [detailMitra, setDetailMitra] = useState<Mitra | null>(null);
  const [credentialMitra, setCredentialMitra] = useState<Mitra | null>(null);
  const [shiftMitra, setShiftMitra] = useState<Mitra | null>(null);
  return (
    <FeaturePage title="Data Mitra OS" description="Daftar mitra OS dan ID yang digunakan untuk request pergantian atau pengurangan." roles={["VENDOR", "VM", "SM"]}>
      <Card><CardContent className="p-0">
        <LoadingError loading={mitras.loading} error={mitras.error} empty={!mitras.data.length} />
        {!mitras.loading && !mitras.error && mitras.data.length > 0 && (
          <DataTable
            pageSize={DEFAULT_PAGE_SIZE}
            headers={[
              "ID Mitra OS", "Nama", "Email", "Vendor", "Posisi", "Penempatan", "Shift",
              ...(session?.user.role === "VENDOR" ? ["Kredensial Awal"] : []),
              ...(session?.user.role === "VENDOR" || session?.user.role === "VM" ? ["Batas Waktu Dokumen Tambahan"] : []),
              "Detail Data", "Status",
            ]}
          >
            {mitras.data.map((mitra) => (
              <TableRow key={mitra.id}>
                <TableCell>
                  {mitra.mitraProfile?.idMitraOs || "-"}
                </TableCell>
                <TableCell>{mitra.name}</TableCell><TableCell>{mitra.email}</TableCell>
                <TableCell>{mitra.vendor?.name || "-"}</TableCell>
                <TableCell>{mitra.mitraProfile?.posisi || "-"}</TableCell>
                <TableCell>{mitra.mitraProfile?.penempatan || "-"}</TableCell>
                <TableCell>{mitra.mitraProfile?.waktuKerja || "Belum diatur"}</TableCell>
                {session?.user.role === "VENDOR" && (
                  <TableCell>
                    {mitra.initialPassword ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-primary hover:text-primary hover:bg-primary/10 flex items-center gap-1.5 text-xs h-7 px-2.5 font-medium"
                        onClick={() => setCredentialMitra(mitra)}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Lihat
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">Tidak tersedia</span>
                    )}
                  </TableCell>
                )}
                {(session?.user.role === "VENDOR" || session?.user.role === "VM") && (
                  <TableCell>
                    <div className="min-w-32 text-xs">
                      {mitra.mitraProfile && mitra.status === "ACTIVE"
                        ? mitra.mitraProfile.documents?.some((document) => document.name === "SKBN")
                          ? <p>SKBN sudah diunggah</p>
                          : <>
                            <p className="font-medium text-amber-700">SKBN belum diunggah</p>
                            {mitra.mitraProfile.skbnDeadlineAt && <p className="text-muted-foreground">Batas waktu: {new Date(mitra.mitraProfile.skbnDeadlineAt).toLocaleDateString("id-ID")}</p>}
                          </>
                        : <p className="text-muted-foreground">-</p>}
                    </div>
                  </TableCell>
                )}
                <TableCell>
                  <div className="flex flex-col gap-1.5 items-start">
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-primary hover:text-primary hover:bg-primary/10 flex items-center gap-1.5 text-xs h-7 px-2.5 font-medium"
                      onClick={() => setDetailMitra(mitra)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Lihat
                    </Button>
                    {session?.user.role === "VENDOR" && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-xs h-6 px-2 text-muted-foreground hover:text-foreground flex items-center gap-1"
                        onClick={() => setEditingMitra(mitra)}
                      >
                        <Edit className="h-3 w-3" />
                        Edit data
                      </Button>
                    )}
                    {(session?.user.role === "VM" || session?.user.role === "SM") && (
                      <Button size="sm" variant="ghost" className="text-xs h-6 px-2" onClick={() => setShiftMitra(mitra)}>
                        <Edit className="mr-1 h-3 w-3" />Ubah shift
                      </Button>
                    )}
                  </div>
                </TableCell>
                <TableCell><StatusBadge status={mitra.status} /></TableCell>
              </TableRow>
            ))}
          </DataTable>
        )}
      </CardContent></Card>
      {editingMitra && (
        <MitraEditDialog
          mitra={editingMitra}
          onClose={() => setEditingMitra(null)}
          onSaved={() => {
            setEditingMitra(null);
            mitras.reload();
          }}
        />
      )}
      {shiftMitra && <MitraShiftDialog mitra={shiftMitra} onClose={() => setShiftMitra(null)} onSaved={() => { setShiftMitra(null); mitras.reload(); }} />}
      {detailMitra && (
        <MitraDetailDialog
          mitra={detailMitra}
          onClose={() => setDetailMitra(null)}
          onEdit={() => {
            const target = detailMitra;
            setDetailMitra(null);
            setEditingMitra(target);
          }}
          canEdit={session?.user.role === "VENDOR"}
        />
      )}
      {credentialMitra && credentialMitra.initialPassword && (
        <CredentialDialog
          title="Kredensial Awal Mitra OS"
          name={credentialMitra.name}
          subtitle={`${credentialMitra.mitraProfile?.idMitraOs ? `ID: ${credentialMitra.mitraProfile.idMitraOs}` : "ID Belum diatur"}${credentialMitra.vendor?.name ? ` · ${credentialMitra.vendor.name}` : ""}`}
          status={credentialMitra.status}
          username={credentialMitra.email}
          password={credentialMitra.initialPassword}
          helperText="Sampaikan kredensial awal ini kepada Mitra OS untuk login pertama kali. Kredensial akan otomatis disembunyikan setelah pengguna mengubah password."
          onClose={() => setCredentialMitra(null)}
        />
      )}
    </FeaturePage>
  );
}

function MitraShiftDialog({ mitra, onClose, onSaved }: { mitra: Mitra; onClose: () => void; onSaved: () => void }) {
  const [shift, setShift] = useState(mitra.mitraProfile?.waktuKerja || "08:00-17:00");
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await sendJson("/api/mitra", "PUT", { userId: mitra.id, waktuKerja: shift });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Jadwal shift gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
    <DialogContent>
      <DialogHeader><DialogTitle>Ubah Shift Mitra</DialogTitle></DialogHeader>
      <form className="space-y-4" onSubmit={submit}>
        <p className="text-sm text-muted-foreground">{mitra.name}</p>
        <select className={fieldClass} value={shift} onChange={(event) => setShift(event.target.value)}>
          <option value="08:00-17:00">08:00–17:00</option>
          <option value="20:00-05:00">20:00–05:00</option>
        </select>
        <FormError error={error} />
        <DialogFooter>
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Batal</Button>
          <Button type="submit" disabled={saving}>{saving ? "Menyimpan..." : "Simpan shift"}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

export function MitraProfilePage() {
  const mitras = useApiData<Mitra[]>("/api/mitra", []);
  const [editing, setEditing] = useState(false);
  const mitra = mitras.data[0];
  return (
    <FeaturePage title="Profil Saya" description="Perbarui data pribadi dan dokumen Anda." roles={["MITRA"]}>
      <Card><CardContent className="space-y-4 p-6">
        <LoadingError loading={mitras.loading} error={mitras.error} empty={!mitra} />
        {mitra && <>
          <div><h2 className="text-lg font-semibold">{mitra.name}</h2><p className="text-sm text-muted-foreground">{mitra.email}</p></div>
          <p className="text-sm">Shift: {mitra.mitraProfile?.waktuKerja || "Belum diatur"}</p>
          <Button onClick={() => setEditing(true)}><Edit className="mr-2 h-4 w-4" />Edit data saya</Button>
        </>}
      </CardContent></Card>
      {editing && mitra && <MitraEditDialog mitra={mitra} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); mitras.reload(); }} />}
    </FeaturePage>
  );
}

function CredentialDialog({
  title,
  name,
  subtitle,
  status,
  username,
  password,
  helperText,
  onClose,
}: {
  title: string;
  name: string;
  subtitle?: string;
  status: string;
  username: string;
  password: string;
  helperText: string;
  onClose: () => void;
}) {
  const [copiedField, setCopiedField] = useState<"email" | "password" | "both" | null>(null);

  async function copyText(field: "email" | "password" | "both", text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((current) => (current === field ? null : current));
      }, 2000);
    } catch {
      // Fallback ignored if clipboard permission unavailable
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} className="max-w-lg">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-lg font-bold">
          <KeyRound className="h-5 w-5 text-primary" />
          {title}
        </DialogTitle>
      </DialogHeader>
      <DialogContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-muted/30 p-4">
          <div>
            <p className="font-semibold text-foreground">{name}</p>
            {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
          </div>
          <StatusBadge status={status} />
        </div>

        <div className="space-y-3 rounded-xl border bg-card p-4 shadow-xs">
          <div className="space-y-1">
            <span className="text-[11px] font-medium text-muted-foreground block">Username / Email</span>
            <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2">
              <code className="text-sm font-medium text-foreground break-all">{username}</code>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 shrink-0 gap-1 px-2 text-xs"
                onClick={() => copyText("email", username)}
              >
                {copiedField === "email" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedField === "email" ? "Tersalin" : "Salin"}
              </Button>
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-medium text-muted-foreground block">Password Awal</span>
            <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2">
              <code className="text-sm font-semibold tracking-wide text-foreground break-all">{password}</code>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 shrink-0 gap-1 px-2 text-xs"
                onClick={() => copyText("password", password)}
              >
                {copiedField === "password" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedField === "password" ? "Tersalin" : "Salin"}
              </Button>
            </div>
          </div>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">{helperText}</p>
      </DialogContent>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          className="gap-1.5"
          onClick={() => copyText("both", `Username: ${username}\nPassword awal: ${password}`)}
        >
          {copiedField === "both" ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
          {copiedField === "both" ? "Semua Tersalin" : "Salin Semua"}
        </Button>
        <Button type="button" onClick={onClose}>
          Tutup
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function MitraDetailDialog({
  mitra,
  onClose,
  onEdit,
  canEdit,
}: {
  mitra: Mitra;
  onClose: () => void;
  onEdit?: () => void;
  canEdit?: boolean;
}) {
  const profile = mitra.mitraProfile;
  const profilePhotoDoc = profile?.documents?.find(
    (d) =>
      (d.name === "Foto Profil" ||
        d.name === "Pas Foto" ||
        d.name.toLowerCase().includes("profil")) &&
      d.mimeType?.startsWith("image/")
  );
  const photo =
    mitra.avatar ||
    profile?.fotoSelfie ||
    (profilePhotoDoc ? `/api/mitra/${mitra.id}/documents/${profilePhotoDoc.id}` : null);
  const initials = (mitra.name || "M")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl font-bold">
          <User className="h-5 w-5 text-primary" />
          Detail Data Mitra OS
        </DialogTitle>
      </DialogHeader>
      <DialogContent className="p-0 max-h-[85vh] overflow-y-auto">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-6">
          {/* SISI KIRI: FOTO PROFIL & RINGKASAN (~35%) */}
          <div className="md:col-span-4 flex flex-col items-center text-center p-5 bg-muted/30 rounded-xl border space-y-3.5 h-fit">
            {/* Foto Profil */}
            <div className="mt-1">
              {photo ? (
                <img
                  src={photo}
                  alt={mitra.name}
                  className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl object-cover shadow-md border-2 border-primary/20"
                />
              ) : (
                <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl bg-primary/10 border-2 border-dashed border-primary/30 flex flex-col items-center justify-center text-primary shadow-xs">
                  <span className="text-3xl font-bold tracking-wider">{initials}</span>
                  <span className="text-[11px] text-muted-foreground mt-1">Belum ada foto</span>
                </div>
              )}
            </div>

            {/* Status Badge terpisah dengan jarak proporsional dan tidak menimpa foto */}
            <div>
              <StatusBadge status={mitra.status} className="px-3 py-1 text-xs font-semibold shadow-xs" />
            </div>

            {/* Nama & ID */}
            <div className="w-full space-y-1.5">
              <h3 className="font-bold text-lg text-foreground leading-tight">{mitra.name}</h3>
              <p className="text-xs font-mono font-medium text-primary bg-primary/10 py-0.5 px-2.5 rounded-full inline-block">
                {profile?.idMitraOs ? `ID: ${profile.idMitraOs}` : "ID Belum diatur"}
              </p>
            </div>

            <div className="w-full text-left text-xs space-y-2.5 pt-3 border-t">
              <div className="flex items-start gap-2 text-muted-foreground">
                <Briefcase className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">{profile?.posisi || "-"}</p>
                  <p className="text-[11px] text-muted-foreground">{mitra.vendor?.name || "-"}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="h-4 w-4 shrink-0 text-primary" />
                <span className="text-foreground">{profile?.penempatan || "-"}</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-4 w-4 shrink-0 text-primary" />
                <span className="text-foreground">{profile?.waktuKerja || "Shift belum diatur"}</span>
              </div>
            </div>

            {canEdit && onEdit && (
              <Button
                variant="default"
                size="sm"
                className="w-full mt-2 gap-1.5 text-xs"
                onClick={onEdit}
              >
                <Edit className="h-3.5 w-3.5" />
                Edit Data Mitra
              </Button>
            )}
          </div>

          {/* SISI KANAN: DATA LENGKAP (~65%) */}
          <div className="md:col-span-8 space-y-4">
            {/* 1. DATA PRIBADI & KONTAK */}
            <div className="bg-card rounded-xl border p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 pb-2 border-b text-sm font-semibold text-foreground">
                <User className="h-4 w-4 text-primary" />
                Data Pribadi & Kontak
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                <div>
                  <span className="text-muted-foreground block text-[11px]">NIK</span>
                  <span className="font-medium text-foreground">{profile?.nik || "-"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Tempat, Tanggal Lahir</span>
                  <span className="font-medium text-foreground">
                    {[profile?.tempatLahir, profile?.tanggalLahir ? new Date(profile.tanggalLahir).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : null].filter(Boolean).join(", ") || "-"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Email</span>
                  <span className="font-medium text-foreground">{mitra.email}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Nomor Handphone</span>
                  <span className="font-medium text-foreground">{mitra.phone || "-"}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted-foreground block text-[11px]">Alamat KTP</span>
                  <span className="font-medium text-foreground leading-relaxed">
                    {[profile?.provinsi, profile?.kabKota, profile?.kecamatan, profile?.kelurahan, profile?.alamat].filter(Boolean).join(", ") || "-"}
                  </span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted-foreground block text-[11px]">Alamat Domisili</span>
                  <span className="font-medium text-foreground leading-relaxed">
                    {profile?.domisiliSesuaiKtp === false
                      ? [profile?.domisiliProvinsi, profile?.domisiliKabKota, profile?.domisiliKecamatan, profile?.domisiliKelurahan, profile?.domisiliAlamat].filter(Boolean).join(", ") || "-"
                      : "Sesuai dengan alamat KTP"}
                  </span>
                </div>
              </div>
            </div>

            {/* 2. LEGALITAS & FINANSIAL */}
            <div className="bg-card rounded-xl border p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 pb-2 border-b text-sm font-semibold text-foreground">
                <CreditCard className="h-4 w-4 text-primary" />
                Legalitas & Finansial
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                <div>
                  <span className="text-muted-foreground block text-[11px]">No. BPJS Ketenagakerjaan</span>
                  <span className="font-medium text-foreground">{profile?.noBpjs || "-"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Surat Izin Mengemudi (SIM)</span>
                  <span className="font-medium text-foreground">
                    {needsSim(profile?.posisi) ? ([profile?.jenisSim, profile?.noSim].filter(Boolean).join(" · ") || "-") : "Tidak diperlukan untuk posisi ini"}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Bank Penerima</span>
                  <span className="font-medium text-foreground">{profile?.namaBank || "-"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Nomor Rekening</span>
                  <span className="font-medium text-foreground">{profile?.noRekening || "-"}</span>
                </div>
              </div>
            </div>

            {/* 3. LAMPIRAN DOKUMEN */}
            <div className="bg-card rounded-xl border p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 pb-2 border-b text-sm font-semibold text-foreground">
                <FileText className="h-4 w-4 text-primary" />
                Lampiran Dokumen & Identitas
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {photo && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-muted-foreground block">Foto Profil / Pas Foto</span>
                    <a href={photo} target="_blank" rel="noreferrer" className="block group overflow-hidden rounded-lg border bg-muted/20">
                      <img src={photo} alt="Foto Profil" className="h-24 w-full object-contain group-hover:scale-105 transition-transform" />
                    </a>
                  </div>
                )}
                {profile?.fotoKtp && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-muted-foreground block">Foto KTP</span>
                    <a href={profile.fotoKtp} target="_blank" rel="noreferrer" className="block group overflow-hidden rounded-lg border bg-muted/20">
                      <img src={profile.fotoKtp} alt="KTP" className="h-24 w-full object-contain group-hover:scale-105 transition-transform" />
                    </a>
                  </div>
                )}
                {needsSim(profile?.posisi) && profile?.fotoSim && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-muted-foreground block">Foto SIM</span>
                    <a href={profile.fotoSim} target="_blank" rel="noreferrer" className="block group overflow-hidden rounded-lg border bg-muted/20">
                      <img src={profile.fotoSim} alt="SIM" className="h-24 w-full object-contain group-hover:scale-105 transition-transform" />
                    </a>
                  </div>
                )}
                {profile?.skck && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-medium text-muted-foreground block">SKCK</span>
                    {profile.skck.startsWith("data:image/") ? (
                      <a href={profile.skck} target="_blank" rel="noreferrer" className="block group overflow-hidden rounded-lg border bg-muted/20">
                        <img src={profile.skck} alt="SKCK" className="h-24 w-full object-contain group-hover:scale-105 transition-transform" />
                      </a>
                    ) : (
                      <a href={profile.skck} target="_blank" rel="noreferrer" className="flex items-center justify-center h-24 rounded-lg border bg-muted/20 text-xs text-primary underline p-2 text-center">
                        Lihat SKCK
                      </a>
                    )}
                  </div>
                )}
              </div>

              {/* Dokumen Tambahan */}
              {profile?.documents && profile.documents.length > 0 && (
                <div className="pt-2 border-t space-y-1.5">
                  <span className="text-[11px] font-medium text-muted-foreground block">Dokumen Tambahan:</span>
                  <div className="flex flex-wrap gap-2">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {profile.documents.map((doc) => {
                        const documentUrl = `/api/mitra/${mitra.id}/documents/${doc.id}`;
                        return (
                          <a key={doc.id} href={documentUrl} target="_blank" rel="noreferrer" className="space-y-1 rounded-lg border bg-muted/20 p-2 hover:bg-muted/50">
                            <span className="block text-[11px] font-medium text-foreground">{doc.name}</span>
                            {doc.mimeType.startsWith("image/") ? (
                              <img src={documentUrl} alt={doc.name} className="h-24 w-full rounded object-contain" />
                            ) : (
                              <span className="flex h-24 items-center justify-center gap-1 text-xs text-primary underline"><FileText className="h-4 w-4" />Lihat dokumen</span>
                            )}
                          </a>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {!profile?.fotoKtp && !profile?.fotoSim && !profile?.skck && (!profile?.documents || profile.documents.length === 0) && (
                <p className="text-xs text-muted-foreground italic py-1">Belum ada lampiran dokumen yang diunggah.</p>
              )}
            </div>
          </div>
        </div>
        <DialogFooter className="border-t p-4 px-6 flex justify-between sm:justify-between items-center bg-muted/20">
          <span className="text-xs text-muted-foreground">Tekan tombol Esc atau klik Tutup untuk kembali</span>
          <Button variant="outline" size="sm" onClick={onClose}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DocumentFileInput({
  name,
  label,
  accept = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png",
  required = false,
  existingFileName,
  existingUrl,
  helpText,
  multiple = false,
  onFileChange,
}: {
  name: string;
  label: string;
  accept?: string;
  required?: boolean;
  existingFileName?: string | null;
  existingUrl?: string | null;
  helpText?: string;
  multiple?: boolean;
  onFileChange?: (file: File | null) => void;
}) {
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const hasExisting = Boolean(existingFileName);

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-medium text-foreground cursor-pointer" onClick={() => inputRef.current?.click()}>
        {label}
        {required ? <RequiredMark /> : <OptionalMark />}
      </label>

      <div
        onClick={() => inputRef.current?.click()}
        className={cn(
          "flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors shadow-xs",
          selectedFile
            ? "border-blue-400 bg-blue-50/40 text-blue-900"
            : hasExisting
              ? "border-green-300 bg-green-50/30 text-green-900"
              : "border-input bg-background hover:bg-muted/40 text-muted-foreground"
        )}
      >
        <div className="flex items-center gap-2 truncate">
          <FileText className={cn("h-4 w-4 shrink-0", selectedFile ? "text-blue-600" : hasExisting ? "text-green-600" : "text-muted-foreground")} />
          <span className="truncate">
            {selectedFile ? (
              <span className="text-foreground font-medium">{selectedFile} (Siap diunggah)</span>
            ) : hasExisting ? (
              <span className="text-foreground font-semibold">{existingFileName}</span>
            ) : (
              <span className="text-muted-foreground italic">Belum ada file dipilih...</span>
            )}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasExisting && existingUrl && !selectedFile && (
            <a
              href={existingUrl}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => {
                e.stopPropagation();
                if (existingUrl.startsWith("data:")) {
                  e.preventDefault();
                  const win = window.open("");
                  if (win) {
                    if (existingUrl.startsWith("data:application/pdf")) {
                      win.document.write(`<title>${existingFileName || "Dokumen"}</title><body style="margin:0;"><iframe src="${existingUrl}" style="border:none;width:100vw;height:100vh;"></iframe></body>`);
                    } else {
                      win.document.write(`<title>${existingFileName || "Foto"}</title><body style="margin:0;background:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;"><img src="${existingUrl}" style="max-width:95vw;max-height:95vh;object-fit:contain;border-radius:8px;box-shadow:0 10px 25px rgba(0,0,0,0.5);" /></body>`);
                    }
                  }
                }
              }}
              className="text-primary hover:underline px-2 py-1 text-[11px] font-medium rounded hover:bg-primary/10 transition-colors"
            >
              Lihat
            </a>
          )}
          <span className="px-2.5 py-1 rounded bg-muted font-medium text-foreground text-[11px] hover:bg-muted/80 border">
            {hasExisting || selectedFile ? "Ganti File" : "Pilih File"}
          </span>
        </div>

        <input
          ref={inputRef}
          type="file"
          name={name}
          accept={accept}
          required={required && !hasExisting && !selectedFile}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            const files = e.target.files;
            onFileChange?.(files?.[0] || null);
            if (files && files.length > 0) {
              if (multiple && files.length > 1) {
                setSelectedFile(`${files.length} file dipilih`);
              } else {
                setSelectedFile(files[0].name);
              }
            } else {
              setSelectedFile(null);
            }
          }}
        />
      </div>

      {hasExisting && existingUrl && accept.startsWith("image/") && (
        <a href={existingUrl} target="_blank" rel="noreferrer" className="block w-fit overflow-hidden rounded-md border bg-muted/20" onClick={(event) => event.stopPropagation()}>
          <img src={existingUrl} alt={existingFileName || label} className="h-24 max-w-40 object-contain" />
        </a>
      )}

      {helpText && <p className="text-[11px] text-muted-foreground leading-relaxed">{helpText}</p>}
    </div>
  );
}

function MitraEditDialog({
  mitra,
  onClose,
  onSaved,
}: {
  mitra: Mitra;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [address, setAddress] = useState({
    provinsi: mitra.mitraProfile?.provinsi || "",
    kabKota: mitra.mitraProfile?.kabKota || "",
    kecamatan: mitra.mitraProfile?.kecamatan || "",
    kelurahan: mitra.mitraProfile?.kelurahan || "",
  });
  const [domicileSameAsKtp, setDomicileSameAsKtp] = useState(mitra.mitraProfile?.domisiliSesuaiKtp !== false);
  const [domicileAddress, setDomicileAddress] = useState({
    provinsi: mitra.mitraProfile?.domisiliProvinsi || "",
    kabKota: mitra.mitraProfile?.domisiliKabKota || "",
    kecamatan: mitra.mitraProfile?.domisiliKecamatan || "",
    kelurahan: mitra.mitraProfile?.domisiliKelurahan || "",
  });

  const profile = mitra.mitraProfile;
  const existingSelfieUrl = mitra.avatar || profile?.fotoSelfie || null;
  const existingSelfieName = existingSelfieUrl ? "Pas Foto Profil Mitra (Tersimpan)" : null;

  const existingKtpUrl = profile?.fotoKtp || null;
  const existingKtpName = existingKtpUrl ? "Foto KTP Mitra (Tersimpan)" : null;

  const existingSimUrl = profile?.fotoSim || null;
  const existingSimName = existingSimUrl ? "Foto SIM Mitra (Tersimpan)" : null;

  const existingSkckUrl = profile?.skck || null;
  const existingSkckName = existingSkckUrl ? "Dokumen SKCK (Tersimpan)" : null;
  const skbnDocument = profile?.documents?.find((document) => document.name === "SKBN");
  const existingSkbnName = skbnDocument ? "Dokumen SKBN (Tersimpan)" : null;
  const existingSkbnUrl = skbnDocument ? `/api/mitra/${mitra.id}/documents/${skbnDocument.id}` : null;
  const skbnDeadlineHelp = skbnDocument?.reviewStatus === "PENDING"
    ? "SKBN menunggu VM membuka dan meninjau dokumen."
    : skbnDocument?.reviewStatus === "REJECTED"
      ? "SKBN ditolak. Unggah ulang dokumen yang sesuai untuk diajukan kembali."
      : profile?.skbnDeadlineAt
    ? `Unggah maksimal 14 hari setelah aktivasi. Batas waktu: ${new Date(profile.skbnDeadlineAt).toLocaleDateString("id-ID")}.`
    : "Unggah maksimal 14 hari setelah akun Mitra aktif.";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    const form = new FormData(event.currentTarget);
    try {
      const fotoKtp = form.get("fotoKtp");
      const fotoSim = form.get("fotoSim");
      const fotoSelfie = form.get("fotoProfil");
      const skck = form.get("skck");
      const skbn = form.get("skbn");
      if (skck instanceof File && skck.size > 5 * 1024 * 1024) {
        throw new Error("Ukuran SKCK maksimal 5 MB.");
      }
      if (skck instanceof File && skck.size > 0 && !["application/pdf", "image/jpeg", "image/png"].includes(skck.type)) {
        throw new Error("SKCK harus berupa PDF, JPG, atau PNG.");
      }
      if (skbn instanceof File && skbn.size > 5 * 1024 * 1024) {
        throw new Error("Ukuran SKBN maksimal 5 MB.");
      }
      if (skbn instanceof File && skbn.size > 0 && !["application/pdf", "image/jpeg", "image/png"].includes(skbn.type)) {
        throw new Error("SKBN harus berupa PDF, JPG, atau PNG.");
      }
      if (fotoSelfie instanceof File && fotoSelfie.size > 5 * 1024 * 1024) {
        throw new Error("Ukuran Foto Profil maksimal 5 MB.");
      }
      if (fotoSelfie instanceof File && fotoSelfie.size > 0 && !["image/jpeg", "image/png"].includes(fotoSelfie.type)) {
        throw new Error("Foto Profil harus berupa JPG atau PNG.");
      }

      let selfiePayload: string | undefined;
      if (fotoSelfie instanceof File && fotoSelfie.size > 0) {
        selfiePayload = await readImage(fotoSelfie);
      }

      await sendJson("/api/mitra", "PUT", {
        userId: mitra.id,
        name: form.get("name"),
        email: form.get("email"),
        phone: form.get("phone"),
        ...(mitra.mitraProfile?.waktuKerja ? { waktuKerja: mitra.mitraProfile.waktuKerja } : {}),
        tempatLahir: form.get("tempatLahir"),
        tanggalLahir: form.get("tanggalLahir"),
        alamat: form.get("alamat"),
        ...address,
        domisiliSesuaiKtp: domicileSameAsKtp,
        domisiliAlamat: domicileSameAsKtp ? "" : form.get("domisiliAlamat"),
        domisiliKelurahan: domicileSameAsKtp ? "" : domicileAddress.kelurahan,
        domisiliKecamatan: domicileSameAsKtp ? "" : domicileAddress.kecamatan,
        domisiliKabKota: domicileSameAsKtp ? "" : domicileAddress.kabKota,
        domisiliProvinsi: domicileSameAsKtp ? "" : domicileAddress.provinsi,
        noBpjs: form.get("noBpjs"),
        noRekening: form.get("noRekening"),
        namaBank: form.get("namaBank"),
        jenisSim: form.get("jenisSim"),
        noSim: form.get("noSim"),
        ...(selfiePayload ? { fotoProfil: selfiePayload } : {}),
        ...(skck instanceof File && skck.size > 0 ? { skck: await readImage(skck) } : {}),
        ...(fotoKtp instanceof File && fotoKtp.size > 0 ? { fotoKtp: await readImage(fotoKtp) } : {}),
        ...(fotoSim instanceof File && fotoSim.size > 0 ? { fotoSim: await readImage(fotoSim) } : {}),
      });
      if (skbn instanceof File && skbn.size > 0) {
        await sendJson("/api/mitra/skbn", "PUT", { userId: mitra.id, skbn: await readImage(skbn) });
      }
      onSaved();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Gagal menyimpan data Mitra.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogHeader>
        <DialogTitle>Edit data Mitra OS — {mitra.name}</DialogTitle>
      </DialogHeader>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <div className="rounded-md bg-muted p-3 text-sm">
            <p>ID Mitra OS: <strong>{mitra.mitraProfile?.idMitraOs || "-"}</strong> (otomatis, tidak dapat diubah)</p>
            <p>NIK: <strong>{mitra.mitraProfile?.nik || "-"}</strong> (identitas tetap; koreksi perlu dokumen resmi)</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm">Nama Mitra<RequiredMark />
              <input className={fieldClass} name="name" defaultValue={mitra.name} required />
            </label>
            <label className="space-y-1 text-sm">Email akun<RequiredMark />
              <input className={fieldClass} type="email" name="email" defaultValue={mitra.email} required />
            </label>
            <label className="space-y-1 text-sm">No. HP<OptionalMark />
              <input className={fieldClass} name="phone" defaultValue={mitra.phone || ""} />
            </label>
            <label className="space-y-1 text-sm">Tempat lahir<OptionalMark />
              <input className={fieldClass} name="tempatLahir" defaultValue={mitra.mitraProfile?.tempatLahir || ""} />
            </label>
            <label className="space-y-1 text-sm">Tanggal lahir<OptionalMark />
              <input className={fieldClass} type="date" name="tanggalLahir" defaultValue={mitra.mitraProfile?.tanggalLahir?.slice(0, 10) || ""} />
            </label>
            <label className="space-y-1 text-sm">No. BPJS<OptionalMark />
              <input className={fieldClass} name="noBpjs" defaultValue={mitra.mitraProfile?.noBpjs || ""} />
            </label>
            <label className="space-y-1 text-sm">Nama bank<OptionalMark />
              <input className={fieldClass} name="namaBank" defaultValue={mitra.mitraProfile?.namaBank || ""} />
            </label>
            <label className="space-y-1 text-sm">No. rekening<OptionalMark />
              <input className={fieldClass} name="noRekening" defaultValue={mitra.mitraProfile?.noRekening || ""} />
            </label>
            <label className="space-y-1 text-sm">Posisi (tidak dapat diubah)
              <input className={`${fieldClass} cursor-not-allowed bg-muted`} value={mitra.mitraProfile?.posisi || "-"} readOnly />
            </label>
            <label className="space-y-1 text-sm">Penempatan (tidak dapat diubah)
              <input className={`${fieldClass} cursor-not-allowed bg-muted`} value={mitra.mitraProfile?.penempatan || "-"} readOnly />
            </label>
            <label className="space-y-1 text-sm">Jadwal shift<RequiredMark />
              <select className={fieldClass} name="waktuKerja" defaultValue={mitra.mitraProfile?.waktuKerja || "08:00-17:00"} disabled>
                <option value="08:00-17:00">08.00–17.00</option>
                <option value="20:00-05:00">20.00–05.00</option>
              </select>
              <p className="text-xs text-muted-foreground">Perubahan shift dilakukan oleh VM atau SM.</p>
            </label>
            {needsSim(profile?.posisi) && <label className="space-y-1 text-sm">Jenis SIM<OptionalMark />
              <select className={fieldClass} name="jenisSim" defaultValue={mitra.mitraProfile?.jenisSim || ""}>
                <option value="">Pilih jenis SIM</option>
                {simTypesForPosition(profile?.posisi).map((kind) => <option key={kind} value={kind}>SIM {kind}</option>)}
              </select>
            </label>}
            {needsSim(profile?.posisi) && <label className="space-y-1 text-sm">Nomor SIM<OptionalMark />
              <input className={fieldClass} name="noSim" defaultValue={mitra.mitraProfile?.noSim || ""} />
            </label>}
            <p className="text-sm font-medium md:col-span-2">Alamat sesuai KTP</p>
            <RegionPicker value={address} required={false} onChange={(field, value) => {
              if (field === "provinsi" || field === "kabKota" || field === "kecamatan" || field === "kelurahan") {
                setAddress((current) => ({ ...current, [field]: value }));
              }
            }} />
            <label className="space-y-1 text-sm md:col-span-2">Alamat sesuai KTP<OptionalMark />
              <textarea className={fieldClass} name="alamat" rows={2} defaultValue={mitra.mitraProfile?.alamat || ""} />
            </label>
            <label className="space-y-1 text-sm md:col-span-2">Alamat domisili
              <select className={fieldClass} value={domicileSameAsKtp ? "SAMA" : "BERBEDA"} onChange={(event) => setDomicileSameAsKtp(event.target.value === "SAMA")}>
                <option value="SAMA">Sesuai dengan KTP</option>
                <option value="BERBEDA">Berbeda dengan KTP</option>
              </select>
            </label>
            {!domicileSameAsKtp && (
              <>
                <RegionPicker value={domicileAddress} onChange={(field, value) => {
                  if (field === "provinsi" || field === "kabKota" || field === "kecamatan" || field === "kelurahan") {
                    setDomicileAddress((current) => ({ ...current, [field]: value }));
                  }
                }} />
                <label className="space-y-1 text-sm md:col-span-2">Alamat domisili<RequiredMark />
                  <textarea className={fieldClass} name="domisiliAlamat" rows={2} defaultValue={mitra.mitraProfile?.domisiliAlamat || ""} required />
                </label>
              </>
            )}
            {/* GRUP TUNGGAL: FOTO & DOKUMEN PERSYARATAN MITRA OS */}
            <div className="space-y-4 rounded-xl border p-4 bg-muted/20 md:col-span-2 shadow-xs">
              <div className="flex items-center gap-2.5 border-b pb-2.5">
                <FileText className="h-4 w-4 text-primary" />
                <div>
                  <h4 className="font-semibold text-sm text-foreground">Foto & Dokumen Persyaratan Mitra OS</h4>
                  <p className="text-xs text-muted-foreground">Perbarui foto profil dan dokumen identitas Mitra OS.</p>
                </div>
              </div>
              <div className="grid gap-3.5 md:grid-cols-2 pt-1">
                {/* FOTO DIRI */}
                <DocumentFileInput
                  name="fotoProfil"
                  label="Foto Profil / Pas Foto Mitra (Wajah / Setengah Badan)"
                  accept="image/jpeg,image/png"
                  existingFileName={existingSelfieName}
                  existingUrl={existingSelfieUrl}
                  helpText="Pas foto formal wajah/setengah badan latar polos untuk avatar profil akun & absensi."
                />

                {/* IDENTITAS RESMI */}
                <DocumentFileInput
                  name="fotoKtp"
                  label="Foto KTP (JPG/PNG, maks. 5 MB)"
                  accept="image/jpeg,image/png"
                  existingFileName={existingKtpName}
                  existingUrl={existingKtpUrl}
                  helpText="Unggah foto e-KTP asli yang jelas dan tidak buram."
                />
                {needsSim(profile?.posisi) && <DocumentFileInput
                  name="fotoSim"
                  label="Foto SIM (JPG/PNG, maks. 5 MB)"
                  accept="image/jpeg,image/png"
                  existingFileName={existingSimName}
                  existingUrl={existingSimUrl}
                  helpText="Unggah foto SIM sesuai persyaratan posisi."
                />}

                {/* SURAT KETERANGAN RESMI */}
                <DocumentFileInput
                  name="skck"
                  label="SKCK (PDF/JPG/PNG, maks. 5 MB)"
                  required={!profile?.skck}
                  existingFileName={existingSkckName}
                  existingUrl={existingSkckUrl}
                  helpText="Surat Keterangan Catatan Kepolisian yang masih berlaku."
                />
                {profile && ["ACTIVE", "CLOSED"].includes(mitra.status) && <DocumentFileInput
                  name="skbn"
                  label="SKBN (PDF/JPG/PNG, maks. 5 MB)"
                  existingFileName={existingSkbnName}
                  existingUrl={existingSkbnUrl}
                  helpText={skbnDeadlineHelp}
                />}
              </div>
            </div>
          </div>
          <FormError error={error} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Batal</Button>
            <Button type="submit" disabled={saving}>{saving ? "Menyimpan..." : "Simpan data"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function emptyCandidate(): CandidateDraft {
  return {
    name: "",
    nik: "",
    fotoKtp: null,
    fotoSeluruhBadan: null,
    jenisSim: "",
    noSim: "",
    fotoSim: null,
    skck: null,
    skbn: null,
    phone: "",
    email: "",
    alamat: "",
    kelurahan: "",
    kecamatan: "",
    kabKota: "",
    provinsi: "",
    domisiliSesuaiKtp: "SAMA",
    domisiliAlamat: "",
    domisiliKelurahan: "",
    domisiliKecamatan: "",
    domisiliKabKota: "",
    domisiliProvinsi: "",
  };
}

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Foto gagal dibaca."));
    };
    reader.onerror = () => reject(new Error("Foto gagal dibaca."));
    reader.readAsDataURL(file);
  });
}

function RegionPicker({
  value,
  onChange,
  required = true,
}: {
  value: Pick<CandidateDraft, "provinsi" | "kabKota" | "kecamatan" | "kelurahan">;
  onChange: (field: keyof CandidateDraft, regionName: string) => void;
  required?: boolean;
}) {
  const [provinces, setProvinces] = useState<Region[]>([]);
  const [regencies, setRegencies] = useState<Region[]>([]);
  const [districts, setDistricts] = useState<Region[]>([]);
  const [villages, setVillages] = useState<Region[]>([]);
  const [provinceId, setProvinceId] = useState("");
  const [regencyId, setRegencyId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch("/api/region?level=provinces")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Data provinsi gagal dimuat.");
        return result as Region[];
      })
      .then((result) => { if (active) setProvinces(result); })
      .catch((loadError) => { if (active) setError(loadError instanceof Error ? loadError.message : "Data wilayah gagal dimuat."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!provinceId && provinces.length > 0 && value.provinsi) {
      setProvinceId(provinces.find((region) => region.name === value.provinsi)?.id || "");
    }
  }, [provinceId, provinces, value.provinsi]);

  useEffect(() => {
    if (!provinceId) {
      setRegencies([]);
      return;
    }
    let active = true;
    setLoading(true);
    fetch(`/api/region?level=regencies&parentId=${provinceId}`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Data kabupaten/kota gagal dimuat.");
        return result as Region[];
      })
      .then((result) => { if (active) { setRegencies(result); setError(null); } })
      .catch((loadError) => { if (active) setError(loadError instanceof Error ? loadError.message : "Data wilayah gagal dimuat."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [provinceId]);

  useEffect(() => {
    if (!regencyId && regencies.length > 0 && value.kabKota) {
      setRegencyId(regencies.find((region) => region.name === value.kabKota)?.id || "");
    }
  }, [regencyId, regencies, value.kabKota]);

  useEffect(() => {
    if (!regencyId) {
      setDistricts([]);
      return;
    }
    let active = true;
    setLoading(true);
    fetch(`/api/region?level=districts&parentId=${regencyId}`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Data kecamatan gagal dimuat.");
        return result as Region[];
      })
      .then((result) => { if (active) { setDistricts(result); setError(null); } })
      .catch((loadError) => { if (active) setError(loadError instanceof Error ? loadError.message : "Data wilayah gagal dimuat."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [regencyId]);

  useEffect(() => {
    if (!districtId && districts.length > 0 && value.kecamatan) {
      setDistrictId(districts.find((region) => region.name === value.kecamatan)?.id || "");
    }
  }, [districtId, districts, value.kecamatan]);

  useEffect(() => {
    if (!districtId) {
      setVillages([]);
      return;
    }
    let active = true;
    setLoading(true);
    fetch(`/api/region?level=villages&parentId=${districtId}`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Data kelurahan/desa gagal dimuat.");
        return result as Region[];
      })
      .then((result) => { if (active) { setVillages(result); setError(null); } })
      .catch((loadError) => { if (active) setError(loadError instanceof Error ? loadError.message : "Data wilayah gagal dimuat."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [districtId]);

  return (
    <div className="space-y-4 md:col-span-2">
      <label className="block space-y-1 text-sm">Provinsi{required ? <RequiredMark /> : <OptionalMark />}
        <select
          className={fieldClass}
          required={required}
          disabled={loading && provinces.length === 0}
          value={provinceId}
          onChange={(event) => {
            const selected = provinces.find((region) => region.id === event.target.value);
            setProvinceId(event.target.value);
            setRegencyId("");
            setDistrictId("");
            onChange("provinsi", selected?.name || "");
            onChange("kabKota", "");
            onChange("kecamatan", "");
            onChange("kelurahan", "");
          }}
        >
          <option value="">Pilih provinsi</option>
          {provinces.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)}
        </select>
      </label>
      <label className="block space-y-1 text-sm">Kabupaten/Kota{required ? <RequiredMark /> : <OptionalMark />}
        <select
          className={fieldClass}
          value={regencyId}
          required={required}
          disabled={!provinceId || loading}
          onChange={(event) => {
            const selected = regencies.find((region) => region.id === event.target.value);
            setRegencyId(event.target.value);
            setDistrictId("");
            onChange("kabKota", selected?.name || "");
            onChange("kecamatan", "");
            onChange("kelurahan", "");
          }}
        >
          <option value="">Pilih kabupaten/kota</option>
          {regencies.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)}
        </select>
      </label>
      <label className="block space-y-1 text-sm">Kecamatan{required ? <RequiredMark /> : <OptionalMark />}
        <select
          className={fieldClass}
          value={districtId}
          required={required}
          disabled={!regencyId || loading}
          onChange={(event) => {
            const selected = districts.find((region) => region.id === event.target.value);
            setDistrictId(event.target.value);
            onChange("kecamatan", selected?.name || "");
            onChange("kelurahan", "");
          }}
        >
          <option value="">Pilih kecamatan</option>
          {districts.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)}
        </select>
      </label>
      <label className="block space-y-1 text-sm">Kelurahan/Desa{required ? <RequiredMark /> : <OptionalMark />}
        <select
          className={fieldClass}
          required={required}
          disabled={!districtId || loading}
          value={villages.find((region) => region.name === value.kelurahan)?.id || ""}
          onChange={(event) => {
            const selected = villages.find((region) => region.id === event.target.value);
            onChange("kelurahan", selected?.name || "");
          }}
        >
          <option value="">Pilih kelurahan/desa</option>
          {villages.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)}
        </select>
      </label>
      <p className="text-xs text-muted-foreground">Pilih wilayah berurutan dari provinsi hingga kelurahan/desa.</p>
      <FormError error={error} />
    </div>
  );
}

function CandidateFields({
  candidate,
  index,
  update,
  position,
  includeBodyPhoto = false,
}: {
  candidate: CandidateDraft;
  index: number;
  update: (index: number, field: keyof CandidateDraft, value: string | File | null) => void;
  position?: string | null;
  includeBodyPhoto?: boolean;
}) {
  const showSimFields = !position || needsSim(position);
  const simRequired = Boolean(position) && needsSim(position);
  if (!includeBodyPhoto) {
    return (
      <fieldset className="grid gap-4 rounded-md border p-4 md:grid-cols-2">
        <legend className="px-1 text-sm font-medium">Data kandidat {index + 1}</legend>
        <label className="space-y-1 text-sm">Nama Mitra<RequiredMark />
          <input className={fieldClass} value={candidate.name} onChange={(event) => update(index, "name", event.target.value)} required />
        </label>
        <div aria-hidden="true" />
        <label className="space-y-1 text-sm">No. HP (maks. 15 digit)<RequiredMark />
          <input className={fieldClass} type="text" inputMode="numeric" pattern="08[0-9]{8,13}" maxLength={15} placeholder="08xxxxxxxxxxxx" value={candidate.phone} onChange={(event) => update(index, "phone", event.target.value.replace(/\D/g, "").slice(0, 15))} required />
        </label>
        <label className="space-y-1 text-sm">Email (format: nama@domain.com)<RequiredMark />
          <input className={fieldClass} type="email" placeholder="nama@domain.com" value={candidate.email} onChange={(event) => update(index, "email", event.target.value)} required />
        </label>
        <label className="space-y-1 text-sm">NIK KTP (16 digit angka)<RequiredMark />
          <input className={fieldClass} type="text" inputMode="numeric" pattern="[0-9]{16}" maxLength={16} value={candidate.nik} onChange={(event) => update(index, "nik", event.target.value.replace(/\D/g, "").slice(0, 16))} required />
        </label>
        <DocumentFileInput name={`fotoKtp-${index}`} label="Upload KTP (JPG/PNG, maks. 5 MB)" accept="image/jpeg,image/png" required onFileChange={(file) => update(index, "fotoKtp", file)} />
        {showSimFields && <>
          <label className="space-y-1 text-sm">Jenis SIM<OptionalMark />
            <select className={fieldClass} value={candidate.jenisSim} onChange={(event) => update(index, "jenisSim", event.target.value)}>
              <option value="">Pilih jenis SIM</option>
              {simTypesForPosition(position).map((kind) => <option key={kind} value={kind}>SIM {kind}</option>)}
            </select>
          </label>
          <DocumentFileInput name={`fotoSim-${index}`} label="Upload SIM (JPG/PNG, maks. 5 MB)" accept="image/jpeg,image/png" onFileChange={(file) => update(index, "fotoSim", file)} />
          <label className="space-y-1 text-sm">No. SIM (maks. 16 digit)<OptionalMark />
            <input className={fieldClass} type="text" inputMode="numeric" maxLength={16} value={candidate.noSim} onChange={(event) => update(index, "noSim", event.target.value.replace(/\D/g, "").slice(0, 16))} />
          </label>
          <div aria-hidden="true" />
        </>}
        <div className="md:col-span-2">
          <DocumentFileInput name={`skck-${index}`} label="SKCK (PDF/JPG/PNG, maks. 5 MB)" required onFileChange={(file) => update(index, "skck", file)} />
        </div>
        <div className="md:col-span-2">
          <DocumentFileInput name={`skbn-${index}`} label="SKBN (PDF/JPG/PNG, maks. 5 MB)" onFileChange={(file) => update(index, "skbn", file)} />
        </div>
        <p className="text-sm font-medium md:col-span-2">Alamat sesuai KTP</p>
        <RegionPicker
          value={{ provinsi: candidate.provinsi, kabKota: candidate.kabKota, kecamatan: candidate.kecamatan, kelurahan: candidate.kelurahan }}
          onChange={(field, value) => update(index, field, value)}
        />
        <label className="space-y-1 text-sm md:col-span-2">Alamat sesuai KTP<RequiredMark />
          <input className={fieldClass} value={candidate.alamat} onChange={(event) => update(index, "alamat", event.target.value)} required />
        </label>
        <fieldset className="space-y-3 md:col-span-2">
          <legend className="text-sm font-medium">Alamat domisili</legend>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name={`domisili-${index}`} value="SAMA" checked={candidate.domisiliSesuaiKtp === "SAMA"} onChange={() => update(index, "domisiliSesuaiKtp", "SAMA")} />Sesuai dengan KTP</label>
            <label className="flex items-center gap-2"><input type="radio" name={`domisili-${index}`} value="BERBEDA" checked={candidate.domisiliSesuaiKtp === "BERBEDA"} onChange={() => update(index, "domisiliSesuaiKtp", "BERBEDA")} />Berbeda dengan KTP</label>
          </div>
          {candidate.domisiliSesuaiKtp === "BERBEDA" && <>
            <RegionPicker
              value={{ provinsi: candidate.domisiliProvinsi, kabKota: candidate.domisiliKabKota, kecamatan: candidate.domisiliKecamatan, kelurahan: candidate.domisiliKelurahan }}
              onChange={(field, value) => update(index, `domisili${field[0].toUpperCase()}${field.slice(1)}` as keyof CandidateDraft, value)}
            />
            <label className="block space-y-1 text-sm">Alamat domisili<RequiredMark />
              <input className={fieldClass} value={candidate.domisiliAlamat} onChange={(event) => update(index, "domisiliAlamat", event.target.value)} required />
            </label>
          </>}
        </fieldset>
      </fieldset>
    );
  }
  return (
    <fieldset className="grid gap-4 rounded-md border p-4 md:grid-cols-2">
      <legend className="px-1 text-sm font-medium">Data kandidat {index + 1}</legend>
      <label className="space-y-1 text-sm">Nama Mitra<RequiredMark />
        <input className={fieldClass} value={candidate.name} onChange={(event) => update(index, "name", event.target.value)} required />
      </label>
      {includeBodyPhoto && <label className="space-y-1 text-sm">Foto Seluruh Badan (JPG/PNG, maks. 5 MB)<RequiredMark />
        <input className={fieldClass} type="file" accept="image/jpeg,image/png" onChange={(event) => update(index, "fotoSeluruhBadan", event.target.files?.[0] || null)} required />
      </label>}
      {!includeBodyPhoto && <label className="space-y-1 text-sm">NIK KTP (16 digit angka)<RequiredMark />
        <input className={fieldClass} type="text" inputMode="numeric" pattern="[0-9]{16}" maxLength={16} value={candidate.nik} onChange={(event) => update(index, "nik", event.target.value.replace(/\D/g, "").slice(0, 16))} required />
      </label>}
      <label className="space-y-1 text-sm">Upload KTP (JPG/PNG, maks. 5 MB)<RequiredMark />
        <input className={fieldClass} type="file" accept="image/jpeg,image/png" onChange={(event) => update(index, "fotoKtp", event.target.files?.[0] || null)} required />
      </label>
      {includeBodyPhoto && <label className="space-y-1 text-sm">NIK KTP (16 digit angka)<RequiredMark />
        <input className={fieldClass} type="text" inputMode="numeric" pattern="[0-9]{16}" maxLength={16} value={candidate.nik} onChange={(event) => update(index, "nik", event.target.value.replace(/\D/g, "").slice(0, 16))} required />
      </label>}
      {showSimFields && <>
        {includeBodyPhoto && <label className="space-y-1 text-sm">Upload SIM (JPG/PNG, maks. 5 MB){simRequired ? <RequiredMark /> : <OptionalMark />}
          <input className={fieldClass} type="file" accept="image/jpeg,image/png" onChange={(event) => update(index, "fotoSim", event.target.files?.[0] || null)} required={simRequired} />
        </label>}
        <div className="space-y-2">
          <label className="block space-y-1 text-sm">Jenis SIM{simRequired ? <RequiredMark /> : <OptionalMark />}
            <select className={fieldClass} value={candidate.jenisSim} onChange={(event) => update(index, "jenisSim", event.target.value)} required={simRequired}>
              <option value="">Pilih jenis SIM</option>
              {simTypesForPosition(position).map((kind) => <option key={kind} value={kind}>SIM {kind}</option>)}
            </select>
          </label>
          <label className="block space-y-1 text-sm">No. SIM (maks. 16 digit){simRequired ? <RequiredMark /> : <OptionalMark />}
            <input className={fieldClass} type="text" inputMode="numeric" maxLength={16} value={candidate.noSim} onChange={(event) => update(index, "noSim", event.target.value.replace(/\D/g, "").slice(0, 16))} required={simRequired} />
          </label>
        </div>
      </>}
      {!includeBodyPhoto && showSimFields && <>
        <label className="space-y-1 text-sm">Foto SIM (JPG/PNG, maks. 5 MB){simRequired ? <RequiredMark /> : <OptionalMark />}
          <input className={fieldClass} type="file" accept="image/jpeg,image/png" onChange={(event) => update(index, "fotoSim", event.target.files?.[0] || null)} required={simRequired} />
        </label>
      </>}
      <label className="space-y-1 text-sm md:col-span-2">SKCK (PDF/JPG/PNG, maks. 5 MB)<RequiredMark />
        <input className={fieldClass} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => update(index, "skck", event.target.files?.[0] || null)} required />
      </label>
      <label className="space-y-1 text-sm md:col-span-2">SKBN (PDF/JPG/PNG, maks. 5 MB)<OptionalMark />
        <input className={fieldClass} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => update(index, "skbn", event.target.files?.[0] || null)} />
      </label>
      <label className="space-y-1 text-sm">No. HP (maks. 15 digit)<RequiredMark />
        <input className={fieldClass} type="text" inputMode="numeric" pattern="08[0-9]{8,13}" maxLength={15} placeholder="08xxxxxxxxxxxx" value={candidate.phone} onChange={(event) => update(index, "phone", event.target.value.replace(/\D/g, "").slice(0, 15))} required />
      </label>
      <label className="space-y-1 text-sm">Email (format: nama@domain.com)<RequiredMark />
        <input className={fieldClass} type="email" placeholder="nama@domain.com" value={candidate.email} onChange={(event) => update(index, "email", event.target.value)} required />
      </label>
      <p className="text-sm font-medium md:col-span-2">Alamat sesuai KTP</p>
      <RegionPicker
        value={{
          provinsi: candidate.provinsi,
          kabKota: candidate.kabKota,
          kecamatan: candidate.kecamatan,
          kelurahan: candidate.kelurahan,
        }}
        onChange={(field, value) => update(index, field, value)}
      />
      <label className="space-y-1 text-sm md:col-span-2">Alamat sesuai KTP<RequiredMark />
        <input className={fieldClass} value={candidate.alamat} onChange={(event) => update(index, "alamat", event.target.value)} required />
      </label>
      <fieldset className="space-y-3 md:col-span-2">
        <legend className="text-sm font-medium">Alamat domisili</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="flex items-center gap-2">
            <input type="radio" name={`domisili-${index}`} value="SAMA" checked={candidate.domisiliSesuaiKtp === "SAMA"} onChange={() => update(index, "domisiliSesuaiKtp", "SAMA")} />
            Sesuai dengan KTP
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name={`domisili-${index}`} value="BERBEDA" checked={candidate.domisiliSesuaiKtp === "BERBEDA"} onChange={() => update(index, "domisiliSesuaiKtp", "BERBEDA")} />
            Berbeda dengan KTP
          </label>
        </div>
        {candidate.domisiliSesuaiKtp === "BERBEDA" && (
          <>
            <RegionPicker
              value={{
                provinsi: candidate.domisiliProvinsi,
                kabKota: candidate.domisiliKabKota,
                kecamatan: candidate.domisiliKecamatan,
                kelurahan: candidate.domisiliKelurahan,
              }}
              onChange={(field, value) => {
                if (field === "provinsi") update(index, "domisiliProvinsi", value);
                if (field === "kabKota") update(index, "domisiliKabKota", value);
                if (field === "kecamatan") update(index, "domisiliKecamatan", value);
                if (field === "kelurahan") update(index, "domisiliKelurahan", value);
              }}
            />
            <label className="block space-y-1 text-sm">Alamat domisili<RequiredMark />
              <input className={fieldClass} value={candidate.domisiliAlamat} onChange={(event) => update(index, "domisiliAlamat", event.target.value)} required />
            </label>
          </>
        )}
      </fieldset>
    </fieldset>
  );
}

function VendorEmployeeDetailDialog({
  employee,
  onClose,
  onEdit,
}: {
  employee: VendorEmployee;
  onClose: () => void;
  onEdit?: () => void;
}) {
  const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string } | null>(null);

  const initials = (employee.name || "K")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <>
      <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} className="max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl font-bold">
            <User className="h-5 w-5 text-primary" />
            Detail Data Karyawan
          </DialogTitle>
        </DialogHeader>
        <DialogContent className="p-0">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-6">
            {/* SISI KIRI: RINGKASAN (~35%) */}
            <div className="md:col-span-4 flex flex-col items-center text-center p-5 bg-muted/30 rounded-xl border space-y-3.5 h-fit">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-primary/10 border-2 border-primary/20 flex flex-col items-center justify-center text-primary shadow-xs">
                <span className="text-3xl font-bold tracking-wider">{initials}</span>
              </div>

              <div>
                <StatusBadge status={employee.status === "ACTIVE" ? "EMPLOYEE_ACTIVE" : employee.status} className="px-3 py-1 text-xs font-semibold shadow-xs" />
              </div>

              <div className="w-full space-y-1">
                <h3 className="font-bold text-lg text-foreground leading-tight">{employee.name}</h3>
                <p className="text-xs font-mono font-medium text-primary bg-primary/10 py-0.5 px-2.5 rounded-full inline-block">
                  NIK: {employee.nik}
                </p>
              </div>

              <div className="w-full text-left text-xs space-y-2.5 pt-3 border-t">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <CreditCard className="h-4 w-4 shrink-0 text-primary" />
                  <span className="text-foreground">SIM {employee.jenisSim} · {employee.noSim}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Mail className="h-4 w-4 shrink-0 text-primary" />
                  <span className="text-foreground truncate">{employee.email}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Phone className="h-4 w-4 shrink-0 text-primary" />
                  <span className="text-foreground">{employee.phone}</span>
                </div>
              </div>

              {onEdit && (
                <Button
                  variant="default"
                  size="sm"
                  className="w-full mt-2 gap-1.5 text-xs"
                  onClick={onEdit}
                >
                  <Edit className="h-3.5 w-3.5" />
                  Edit Data Karyawan
                </Button>
              )}
            </div>

            {/* SISI KANAN: DATA LENGKAP & DOKUMEN (~65%) */}
            <div className="md:col-span-8 space-y-4">
              {/* 1. DATA PRIBADI & KONTAK */}
              <div className="bg-card rounded-xl border p-4 space-y-3 shadow-xs">
                <div className="flex items-center gap-2 pb-2 border-b text-sm font-semibold text-foreground">
                  <User className="h-4 w-4 text-primary" />
                  Data Pribadi & Kontak
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Nama Lengkap</span>
                    <span className="font-medium text-foreground">{employee.name}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">NIK KTP (16 digit)</span>
                    <span className="font-medium font-mono text-foreground">{employee.nik}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Email</span>
                    <span className="font-medium text-foreground">{employee.email}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Nomor Handphone</span>
                    <span className="font-medium text-foreground">{employee.phone}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Surat Izin Mengemudi</span>
                    <span className="font-medium text-foreground">SIM {employee.jenisSim} ({employee.noSim})</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground block text-[11px]">Status Karyawan</span>
                    <span className="font-medium text-foreground">{employee.status === "ACTIVE" ? "Siap diajukan" : "Tidak Aktif"}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-muted-foreground block text-[11px]">Alamat Sesuai KTP</span>
                    <span className="font-medium text-foreground leading-relaxed">
                      {[employee.provinsi, employee.kabKota, employee.kecamatan, employee.kelurahan, employee.alamat].filter(Boolean).join(", ") || "-"}
                    </span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-muted-foreground block text-[11px]">Alamat Domisili</span>
                    <span className="font-medium text-foreground leading-relaxed">
                      {employee.domisiliSesuaiKtp === false
                        ? [employee.domisiliProvinsi, employee.domisiliKabKota, employee.domisiliKecamatan, employee.domisiliKelurahan, employee.domisiliAlamat].filter(Boolean).join(", ") || "-"
                        : "Sesuai dengan alamat KTP"}
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. LAMPIRAN DOKUMEN & FOTO */}
              <div className="bg-card rounded-xl border p-4 space-y-3 shadow-xs">
                <div className="flex items-center gap-2 pb-2 border-b text-sm font-semibold text-foreground">
                  <FileText className="h-4 w-4 text-primary" />
                  Lampiran Dokumen & Foto Karyawan
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Foto KTP */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-medium text-muted-foreground block">Foto KTP</span>
                    {employee.fotoKtp ? (
                      <div
                        onClick={() => setPreviewDoc({ title: `Foto KTP - ${employee.name}`, url: employee.fotoKtp! })}
                        className="group relative cursor-pointer overflow-hidden rounded-lg border bg-muted/20 hover:border-primary/50 transition-all shadow-2xs"
                      >
                        <img
                          src={employee.fotoKtp}
                          alt="Foto KTP"
                          className="h-28 w-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-medium gap-1">
                          <Eye className="h-4 w-4" />
                          Lihat
                        </div>
                      </div>
                    ) : (
                      <div className="h-28 rounded-lg border border-dashed flex flex-col items-center justify-center text-muted-foreground text-xs p-2 text-center bg-muted/10">
                        <span>Belum dilampirkan</span>
                      </div>
                    )}
                  </div>

                  {/* Foto SIM */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-medium text-muted-foreground block">Foto SIM {employee.jenisSim}</span>
                    {employee.fotoSim ? (
                      <div
                        onClick={() => setPreviewDoc({ title: `Foto SIM - ${employee.name}`, url: employee.fotoSim! })}
                        className="group relative cursor-pointer overflow-hidden rounded-lg border bg-muted/20 hover:border-primary/50 transition-all shadow-2xs"
                      >
                        <img
                          src={employee.fotoSim}
                          alt="Foto SIM"
                          className="h-28 w-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-medium gap-1">
                          <Eye className="h-4 w-4" />
                          Lihat
                        </div>
                      </div>
                    ) : (
                      <div className="h-28 rounded-lg border border-dashed flex flex-col items-center justify-center text-muted-foreground text-xs p-2 text-center bg-muted/10">
                        <span>Belum dilampirkan</span>
                      </div>
                    )}
                  </div>

                  {/* Dokumen SKCK */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-medium text-muted-foreground block">Dokumen SKCK</span>
                    {employee.skck ? (
                      employee.skck.startsWith("data:image/") ? (
                        <div
                          onClick={() => setPreviewDoc({ title: `Dokumen SKCK - ${employee.name}`, url: employee.skck! })}
                          className="group relative cursor-pointer overflow-hidden rounded-lg border bg-muted/20 hover:border-primary/50 transition-all shadow-2xs"
                        >
                          <img
                            src={employee.skck}
                            alt="SKCK"
                            className="h-28 w-full object-cover group-hover:scale-105 transition-transform"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-medium gap-1">
                            <Eye className="h-4 w-4" />
                            Lihat
                          </div>
                        </div>
                      ) : (
                        <div
                          onClick={() => setPreviewDoc({ title: `Dokumen SKCK - ${employee.name}`, url: employee.skck! })}
                          className="h-28 rounded-lg border bg-muted/20 hover:bg-muted/40 cursor-pointer flex flex-col items-center justify-center p-3 text-center transition-colors group"
                        >
                          <FileText className="h-8 w-8 text-primary mb-1 group-hover:scale-110 transition-transform" />
                          <span className="text-xs font-medium text-foreground">Dokumen PDF</span>
                          <span className="text-[11px] text-primary underline mt-0.5">Klik untuk melihat</span>
                        </div>
                      )
                    ) : (
                      <div className="h-28 rounded-lg border border-dashed flex flex-col items-center justify-center text-muted-foreground text-xs p-2 text-center bg-muted/10">
                        <span>Belum dilampirkan</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Preview Lampiran Fullscreen / Lightbox */}
      {previewDoc && (
        <Dialog open onOpenChange={() => setPreviewDoc(null)} className="max-w-4xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm sm:text-base">
              <FileText className="h-4 w-4 text-primary" />
              {previewDoc.title}
            </DialogTitle>
          </DialogHeader>
          <DialogContent className="p-4 flex flex-col items-center">
            {previewDoc.url.startsWith("data:application/pdf") ? (
              <iframe
                src={previewDoc.url}
                className="w-full h-[70vh] rounded-lg border shadow-xs"
                title={previewDoc.title}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center overflow-auto max-h-[70vh] p-2 bg-muted/20 rounded-lg">
                <img
                  src={previewDoc.url}
                  alt={previewDoc.title}
                  className="max-h-[68vh] w-auto max-w-full object-contain rounded shadow-md"
                />
              </div>
            )}
            <DialogFooter className="w-full flex justify-end pt-2 border-t">
              <Button size="sm" variant="outline" onClick={() => setPreviewDoc(null)}>Tutup</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

export function VendorEmployeesPage() {
  const employees = useApiData<VendorEmployee[]>("/api/vendor-employee", []);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState<CandidateDraft>(emptyCandidate());
  const [detailEmployee, setDetailEmployee] = useState<VendorEmployee | null>(null);
  const [editingEmployee, setEditingEmployee] = useState<VendorEmployee | null>(null);
  const [employeeAddress, setEmployeeAddress] = useState({ provinsi: "", kabKota: "", kecamatan: "", kelurahan: "" });
  const [employeeDomicileAddress, setEmployeeDomicileAddress] = useState({ provinsi: "", kabKota: "", kecamatan: "", kelurahan: "" });
  const [employeeDomicileSameAsKtp, setEmployeeDomicileSameAsKtp] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function handleOpenEdit(employee: VendorEmployee) {
    setError(null);
    setEditingEmployee(employee);
    setEmployeeAddress({ provinsi: employee.provinsi, kabKota: employee.kabKota, kecamatan: employee.kecamatan, kelurahan: employee.kelurahan });
    setEmployeeDomicileAddress({
      provinsi: employee.domisiliProvinsi || "",
      kabKota: employee.domisiliKabKota || "",
      kecamatan: employee.domisiliKecamatan || "",
      kelurahan: employee.domisiliKelurahan || "",
    });
    setEmployeeDomicileSameAsKtp(employee.domisiliSesuaiKtp);
  }

  function updateDraft(_index: number, field: keyof CandidateDraft, value: string | File | null) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!draft.fotoKtp || !draft.skck) {
      setError("Foto KTP dan SKCK wajib diunggah untuk data karyawan.");
      return;
    }
    const hasSimData = Boolean(draft.jenisSim || draft.noSim || draft.fotoSim);
    if (hasSimData && (!draft.jenisSim || !draft.noSim || !draft.fotoSim)) {
      setError("Jika mengisi data SIM, jenis SIM, nomor, dan foto SIM harus dilengkapi.");
      return;
    }
    const requiredFiles = [draft.fotoKtp, draft.skck, ...(draft.fotoSim ? [draft.fotoSim] : [])];
    if (requiredFiles.some((file) => file.size > 5 * 1024 * 1024)) {
      setError("Ukuran setiap foto/dokumen maksimal 5 MB.");
      return;
    }
    if (!["application/pdf", "image/jpeg", "image/png"].includes(draft.skck.type)) {
      setError("SKCK harus berupa PDF, JPG, atau PNG.");
      return;
    }

    setSaving(true);
    try {
      await sendJson("/api/vendor-employee", "POST", {
        ...draft,
        domisiliSesuaiKtp: draft.domisiliSesuaiKtp === "SAMA",
        fotoKtp: await readImage(draft.fotoKtp),
        fotoSim: draft.fotoSim ? await readImage(draft.fotoSim) : null,
        jenisSim: draft.jenisSim || null,
        noSim: draft.noSim || null,
        skck: await readImage(draft.skck),
      });
      setDraft(emptyCandidate());
      setDialogOpen(false);
      employees.reload();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Gagal menyimpan data karyawan.");
    } finally {
      setSaving(false);
    }
  }

  async function editEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingEmployee) return;
    setError(null);
    setSaving(true);
    const form = new FormData(event.currentTarget);
    try {
      const fotoKtp = form.get("fotoKtp");
      const fotoSim = form.get("fotoSim");
      const skck = form.get("skck");

      if (fotoKtp instanceof File && fotoKtp.size > 5 * 1024 * 1024) {
        throw new Error("Ukuran Foto KTP maksimal 5 MB.");
      }
      if (fotoSim instanceof File && fotoSim.size > 5 * 1024 * 1024) {
        throw new Error("Ukuran Foto SIM maksimal 5 MB.");
      }
      if (skck instanceof File && skck.size > 5 * 1024 * 1024) {
        throw new Error("Ukuran SKCK maksimal 5 MB.");
      }
      if (skck instanceof File && skck.size > 0 && !["application/pdf", "image/jpeg", "image/png"].includes(skck.type)) {
        throw new Error("SKCK harus berupa PDF, JPG, atau PNG.");
      }

      const payload: Record<string, unknown> = {
        employeeId: editingEmployee.id,
        name: form.get("name"),
        nik: form.get("nik"),
        jenisSim: form.get("jenisSim"),
        noSim: form.get("noSim"),
        phone: form.get("phone"),
        email: form.get("email"),
        alamat: form.get("alamat"),
        ...employeeAddress,
        domisiliSesuaiKtp: employeeDomicileSameAsKtp,
        domisiliAlamat: form.get("domisiliAlamat"),
        domisiliKelurahan: employeeDomicileAddress.kelurahan,
        domisiliKecamatan: employeeDomicileAddress.kecamatan,
        domisiliKabKota: employeeDomicileAddress.kabKota,
        domisiliProvinsi: employeeDomicileAddress.provinsi,
      };

      if (fotoKtp instanceof File && fotoKtp.size > 0) {
        payload.fotoKtp = await readImage(fotoKtp);
      }
      if (fotoSim instanceof File && fotoSim.size > 0) {
        payload.fotoSim = await readImage(fotoSim);
      } else if (!String(form.get("jenisSim") || "").trim() && !String(form.get("noSim") || "").trim()) {
        payload.fotoSim = null;
      }
      if (skck instanceof File && skck.size > 0) {
        payload.skck = await readImage(skck);
      }

      await sendJson("/api/vendor-employee", "PATCH", payload);
      setEditingEmployee(null);
      employees.reload();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Gagal menyimpan data karyawan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <FeaturePage
      title="Data Karyawan"
      description="Kelola data karyawan Vendor yang dapat diajukan sebagai kandidat untuk Request OS."
      roles={["VENDOR"]}
    >
      <div className="flex justify-end">
        <Button onClick={() => { setError(null); setDialogOpen(true); }}>Tambah Karyawan</Button>
      </div>
      <FormError error={error} />
      <Card><CardContent className="overflow-x-auto p-0">
        <LoadingError loading={employees.loading} error={employees.error} empty={!employees.data.length} />
        {!employees.loading && !employees.error && employees.data.length > 0 && (
          <DataTable headers={["Karyawan", "Kontak", "SIM", "Alamat Domisili", "Aksi", "Status"]}>
            {employees.data.map((employee) => {
              const initials = (employee.name || "K")
                .split(" ")
                .filter(Boolean)
                .map((n) => n[0])
                .slice(0, 2)
                .join("")
                .toUpperCase();

              const domicileCity = employee.domisiliSesuaiKtp
                ? [employee.kabKota, employee.provinsi].filter(Boolean).join(", ")
                : [employee.domisiliKabKota, employee.domisiliProvinsi].filter(Boolean).join(", ");

              const domicileAddress = employee.domisiliSesuaiKtp
                ? employee.alamat
                : employee.domisiliAlamat || employee.alamat;

              return (
                <TableRow key={employee.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0">
                        {initials}
                      </div>
                      <div>
                        <p className="font-semibold text-foreground text-sm leading-tight">{employee.name}</p>
                        <p className="text-xs text-muted-foreground font-mono mt-0.5">NIK: {employee.nik}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="space-y-0.5 text-xs">
                      <p className="font-medium text-foreground">{employee.email}</p>
                      <p className="text-muted-foreground">{employee.phone}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-muted text-foreground border">
                        SIM {employee.jenisSim}
                      </span>
                      <p className="text-[11px] text-muted-foreground font-mono mt-0.5">{employee.noSim}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="max-w-xs space-y-0.5 text-xs">
                      <p className="font-medium text-foreground">{domicileCity || "-"}</p>
                      <p className="text-muted-foreground truncate" title={domicileAddress}>
                        {domicileAddress || "-"}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col sm:flex-row gap-1.5 items-start">
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-primary hover:text-primary hover:bg-primary/10 flex items-center gap-1 text-xs h-7 px-2.5 font-medium"
                        onClick={() => setDetailEmployee(employee)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Lihat
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-xs h-7 px-2 text-muted-foreground hover:text-foreground flex items-center gap-1"
                        onClick={() => handleOpenEdit(employee)}
                      >
                        <Edit className="h-3 w-3" />
                        Edit
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell><StatusBadge status={employee.status === "ACTIVE" ? "EMPLOYEE_ACTIVE" : employee.status} /></TableCell>
                </TableRow>
              );
            })}
          </DataTable>
        )}
      </CardContent></Card>
      {dialogOpen && (
        <Dialog open onOpenChange={(open) => { if (!open && !saving) setDialogOpen(false); }} className="max-w-2xl">
          <DialogHeader><DialogTitle>Tambah Data Karyawan</DialogTitle></DialogHeader>
          <DialogContent>
            <form onSubmit={submit} className="space-y-4">
              <CandidateFields candidate={draft} index={0} update={updateDraft} />
              <p className="text-xs text-muted-foreground">
                Data ini tersimpan sebagai roster Vendor, bukan akun Mitra OS. Akun Mitra dibuat setelah kandidat lolos seleksi dan diaktivasi VM.
              </p>
              <FormError error={error} />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" disabled={saving} onClick={() => setDialogOpen(false)}>Batal</Button>
                <Button type="submit" disabled={saving}>{saving ? "Menyimpan..." : "Simpan Karyawan"}</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
      {detailEmployee && (
        <VendorEmployeeDetailDialog
          employee={detailEmployee}
          onClose={() => setDetailEmployee(null)}
          onEdit={() => {
            const target = detailEmployee;
            setDetailEmployee(null);
            handleOpenEdit(target);
          }}
        />
      )}
      {editingEmployee && (
        <Dialog open onOpenChange={(open) => { if (!open && !saving) setEditingEmployee(null); }} className="max-w-2xl">
          <DialogHeader><DialogTitle>Edit Data Karyawan — {editingEmployee.name}</DialogTitle></DialogHeader>
          <DialogContent>
            <form onSubmit={editEmployee} className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1 text-sm">Nama karyawan<RequiredMark /><input className={fieldClass} name="name" defaultValue={editingEmployee.name} required /></label>
              <label className="space-y-1 text-sm">NIK KTP (16 digit)<RequiredMark /><input className={fieldClass} name="nik" inputMode="numeric" pattern={editingEmployee.nik.length > 16 ? undefined : "[0-9]{16}"} maxLength={Math.max(16, editingEmployee.nik.length)} defaultValue={editingEmployee.nik} required /></label>
              <label className="space-y-1 text-sm">Email<RequiredMark /><input className={fieldClass} name="email" type="email" defaultValue={editingEmployee.email} required /></label>
              <label className="space-y-1 text-sm">No. HP<RequiredMark /><input className={fieldClass} name="phone" inputMode="numeric" pattern={editingEmployee.phone.length > 15 ? undefined : "08[0-9]{8,13}"} maxLength={Math.max(15, editingEmployee.phone.length)} defaultValue={editingEmployee.phone} required /></label>
              <label className="space-y-1 text-sm">Jenis SIM<OptionalMark />
                <select className={fieldClass} name="jenisSim" defaultValue={editingEmployee.jenisSim || ""}>
                  <option value="">Tidak ada</option>
                  {["A", "B1", "B2", "C", "D"].map((kind) => <option key={kind} value={kind}>SIM {kind}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-sm">Nomor SIM (maks. 16 digit)<OptionalMark /><input className={fieldClass} name="noSim" inputMode="numeric" maxLength={Math.max(16, editingEmployee.noSim?.length || 0)} defaultValue={editingEmployee.noSim || ""} /></label>
              <p className="text-sm font-medium md:col-span-2">Alamat sesuai KTP</p>
              <RegionPicker value={employeeAddress} onChange={(field, value) => {
                if (field === "provinsi" || field === "kabKota" || field === "kecamatan" || field === "kelurahan") {
                  setEmployeeAddress((current) => ({ ...current, [field]: value }));
                }
              }} />
              <label className="space-y-1 text-sm md:col-span-2">Alamat sesuai KTP<RequiredMark /><textarea className={fieldClass} name="alamat" rows={2} defaultValue={editingEmployee.alamat} required /></label>
              <label className="space-y-1 text-sm md:col-span-2">Alamat domisili
                <select className={fieldClass} value={employeeDomicileSameAsKtp ? "SAMA" : "BERBEDA"} onChange={(event) => setEmployeeDomicileSameAsKtp(event.target.value === "SAMA")}>
                  <option value="SAMA">Sesuai dengan KTP</option><option value="BERBEDA">Berbeda dengan KTP</option>
                </select>
              </label>
              {!employeeDomicileSameAsKtp && (
                <>
                  <RegionPicker value={employeeDomicileAddress} onChange={(field, value) => {
                    if (field === "provinsi" || field === "kabKota" || field === "kecamatan" || field === "kelurahan") {
                      setEmployeeDomicileAddress((current) => ({ ...current, [field]: value }));
                    }
                  }} />
                  <label className="space-y-1 text-sm md:col-span-2">Alamat domisili<RequiredMark /><textarea className={fieldClass} name="domisiliAlamat" rows={2} defaultValue={editingEmployee.domisiliAlamat || ""} required /></label>
                </>
              )}

              {/* DOKUMEN & LAMPIRAN FOTO */}
              <div className="md:col-span-2 pt-3 border-t space-y-3">
                <div>
                  <h4 className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                    <FileText className="h-4 w-4 text-primary" />
                    Dokumen & Lampiran Foto Karyawan
                  </h4>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Lihat file yang sudah tersimpan atau pilih file baru jika ingin memperbarui.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3">
                  <DocumentFileInput
                    name="fotoKtp"
                    label="Foto KTP (JPG/PNG, maks. 5 MB)"
                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                    existingFileName={editingEmployee.fotoKtp ? "Foto KTP (Tersimpan)" : null}
                    existingUrl={editingEmployee.fotoKtp || undefined}
                    helpText="Unggah foto e-KTP asli yang jelas dan tidak buram."
                  />
                  <DocumentFileInput
                    name="fotoSim"
                    label="Foto SIM (JPG/PNG, maks. 5 MB)"
                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                    existingFileName={editingEmployee.fotoSim ? "Foto SIM (Tersimpan)" : null}
                    existingUrl={editingEmployee.fotoSim || undefined}
                    helpText="Unggah foto SIM yang masih berlaku."
                  />
                  <DocumentFileInput
                    name="skck"
                    label="Dokumen SKCK (PDF/JPG/PNG, maks. 5 MB)"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    existingFileName={editingEmployee.skck ? "Dokumen SKCK (Tersimpan)" : null}
                    existingUrl={editingEmployee.skck || undefined}
                    helpText="Surat Keterangan Catatan Kepolisian yang masih berlaku."
                  />
                </div>
              </div>

              <FormError error={error} />
              <div className="flex justify-end gap-2 md:col-span-2 pt-2 border-t">
                <Button type="button" variant="outline" disabled={saving} onClick={() => setEditingEmployee(null)}>Batal</Button>
                <Button type="submit" disabled={saving}>{saving ? "Menyimpan..." : "Simpan Perubahan"}</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </FeaturePage>
  );
}

export function VendorManagementPage() {
  const vendors = useApiData<Vendor[]>("/api/vendor", []);
  const [selectedVendor, setSelectedVendor] = useState<Vendor | null>(null);
  const [detailVendor, setDetailVendor] = useState<Vendor | null>(null);
  const [showCreateVendor, setShowCreateVendor] = useState(false);
  const [vendorForm, setVendorForm] = useState({ name: "", email: "", phone: "", paymentTermsDays: 30 });
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [serviceSettings, setServiceSettings] = useState<{ vendorId: string; availablePositionCodes: string[]; servicePricing: VendorServicePrice[] } | null>(null);
  const [selectedPricingOffice, setSelectedPricingOffice] = useState("");

  function openVendorDetails(vendor: Vendor) {
    const savedPricing = vendor.servicePricing || [];
    setDetailVendor(vendor);
    setError(null);
    setSelectedPricingOffice("");
    setServiceSettings({
      vendorId: vendor.id,
      availablePositionCodes: vendor.availablePositionCodes || [],
      servicePricing: VENDOR_POSITIONS.flatMap((position) => VENDOR_LOCATIONS.map((location) =>
        savedPricing.find((rate) => rate.positionCode === position.code && rate.locationCode === location)
        || { positionCode: position.code, locationCode: location, dailyRate: 100_000, managementFeeRate: vendor.managementFeeRate ?? 0.035 },
      )),
    });
  }

  function updateVendorPricing(positionCode: string, locationCode: string, field: "dailyRate" | "managementFeeRate", value: number) {
    setServiceSettings((current) => current ? {
      ...current,
      servicePricing: current.servicePricing.map((rate) => rate.positionCode === positionCode && rate.locationCode === locationCode
        ? { ...rate, [field]: value }
        : rate),
    } : current);
  }

  async function saveVendorServiceSettings() {
    if (!serviceSettings) return;
    setError(null);
    setSaving(true);
    try {
      const updated = await sendJson("/api/vendor", "PATCH", {
        action: "SAVE_SERVICE_SETTINGS",
        vendorId: serviceSettings.vendorId,
        availablePositionCodes: serviceSettings.availablePositionCodes,
        servicePricing: serviceSettings.servicePricing,
        paymentTermsDays: Number(detailVendor?.paymentTermsDays ?? 30),
      });
      setDetailVendor((current) => current?.id === serviceSettings.vendorId ? { ...current, ...updated } : current);
      setServiceSettings({ ...serviceSettings, availablePositionCodes: updated.availablePositionCodes, servicePricing: updated.servicePricing });
      vendors.reload();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Gagal menyimpan pengaturan role dan tarif.");
    } finally { setSaving(false); }
  }

  async function createVendor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await sendJson("/api/vendor", "POST", vendorForm);
      setVendorForm({ name: "", email: "", phone: "", paymentTermsDays: 30 });
      setShowCreateVendor(false);
      vendors.reload();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Gagal menambahkan Vendor OS.");
    } finally {
      setSaving(false);
    }
  }

  async function generateVendorCredentials(vendor: Vendor) {
    setError(null);
    setSaving(true);
    try {
      const result = await sendJson("/api/vendor", "PATCH", { action: "GENERATE_CREDENTIALS", vendorId: vendor.id });
      const updatedVendor: Vendor = {
        ...vendor,
        ...(result.vendor || {}),
        initialUsername: vendor.email,
        initialPassword: result.initialPassword,
        status: "ACTIVE",
      };
      setDetailVendor(updatedVendor);
      vendors.reload();
    } catch (generateError) {
      setError(generateError instanceof Error ? generateError.message : "Gagal membuat kredensial Vendor.");
    } finally {
      setSaving(false);
    }
  }

  async function removeVendor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedVendor || !reason.trim()) {
      setError("Alasan remove wajib diisi.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await sendJson("/api/vendor", "PATCH", {
        vendorId: selectedVendor.id,
        reason: reason.trim(),
      });
      setSelectedVendor(null);
      setReason("");
      vendors.reload();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : "Gagal melakukan remove Vendor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <FeaturePage
      title="Data Vendor"
      description="Daftar vendor OS dan status kerja sama."
      roles={["VM"]}
    >
      <div className="flex justify-end">
        <Button onClick={() => { setError(null); setShowCreateVendor(true); }}>+ Tambah Vendor OS</Button>
      </div>
      <Card><CardContent className="overflow-x-auto p-0">
        <FormError error={error} />
        <LoadingError loading={vendors.loading} error={vendors.error} empty={!vendors.data.length} />
        {!vendors.loading && !vendors.error && vendors.data.length > 0 && (
          <div className="hidden md:block">
          <DataTable headers={["Nama Vendor", "Email", "Telepon", "Jumlah Mitra OS", "Status", "Aksi"]}>
            {vendors.data.map((vendor) => (
              <TableRow key={vendor.id}>
                <TableCell className="font-medium">{vendor.name}</TableCell>
                <TableCell>{vendor.email || "-"}</TableCell>
                <TableCell>{vendor.phone || "-"}</TableCell>
                <TableCell>{vendor._count?.users || 0}</TableCell>
                <TableCell><StatusBadge status={vendor.status} /></TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => openVendorDetails(vendor)}>Detail</Button>
                    {vendor.status === "PENDING" && <Button size="sm" className="bg-blue-600 hover:bg-blue-700" disabled={saving} onClick={() => generateVendorCredentials(vendor)}>Generate Kredensial</Button>}
                    {vendor.status === "ACTIVE" ? (
                    <Button size="sm" variant="outline" onClick={() => {
                      setError(null);
                      setSelectedVendor(vendor);
                    }}>
                      Tandai Tidak Digunakan
                    </Button>
                  ) : vendor.removedAt ? new Date(vendor.removedAt).toLocaleDateString("id-ID") : "-"}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </DataTable>
          </div>
        )}
        <div className="space-y-3 p-3 md:hidden">
          {vendors.data.map((vendor) => <div key={vendor.id} className="rounded-lg border p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="truncate font-semibold">{vendor.name}</p><p className="break-all text-sm text-muted-foreground">{vendor.email || "-"}</p><p className="text-sm text-muted-foreground">{vendor.phone || "-"}</p></div>
              <StatusBadge status={vendor.status} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Mitra OS: {vendor._count?.users || 0}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => openVendorDetails(vendor)}>Detail Vendor</Button>
              {vendor.status === "PENDING" && <Button size="sm" className="bg-blue-600 hover:bg-blue-700" disabled={saving} onClick={() => generateVendorCredentials(vendor)}>Generate Kredensial</Button>}
              {vendor.status === "ACTIVE" && <Button size="sm" variant="outline" onClick={() => setSelectedVendor(vendor)}>Tandai Tidak Digunakan</Button>}
            </div>
          </div>)}
        </div>
      </CardContent></Card>
      {showCreateVendor && <Dialog open onOpenChange={(open) => { if (!open && !saving) setShowCreateVendor(false); }}>
        <DialogHeader><DialogTitle>Tambah Vendor OS</DialogTitle></DialogHeader>
        <DialogContent><form onSubmit={createVendor} className="space-y-4">
          <label className="block space-y-1 text-sm">Nama Vendor<RequiredMark /><input className={fieldClass} value={vendorForm.name} onChange={(event) => setVendorForm({ ...vendorForm, name: event.target.value })} required maxLength={200} /></label>
          <label className="block space-y-1 text-sm">Email<RequiredMark /><input className={fieldClass} type="email" value={vendorForm.email} onChange={(event) => setVendorForm({ ...vendorForm, email: event.target.value })} required /></label>
          <label className="block space-y-1 text-sm">No. Telepon<RequiredMark /><input className={fieldClass} type="tel" value={vendorForm.phone} onChange={(event) => setVendorForm({ ...vendorForm, phone: event.target.value })} required maxLength={30} /></label>
          <label className="block space-y-1 text-sm">TOP (hari)<RequiredMark /><input className={fieldClass} type="number" min="0" max="365" step="1" value={vendorForm.paymentTermsDays} onChange={(event) => setVendorForm({ ...vendorForm, paymentTermsDays: Number(event.target.value) })} required /></label>
          <FormError error={error} />
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={saving} onClick={() => setShowCreateVendor(false)}>Batal</Button><Button type="submit" disabled={saving}>{saving ? "Menyimpan..." : "Submit"}</Button></div>
        </form></DialogContent>
      </Dialog>}
      {detailVendor && <Dialog open onOpenChange={(open) => { if (!open) { setDetailVendor(null); setServiceSettings(null); } }}>
        <DialogHeader><DialogTitle>Detail Data Vendor</DialogTitle></DialogHeader>
        <DialogContent><div className="grid gap-3 text-sm sm:grid-cols-2">
          <p>Nama Vendor: <strong>{detailVendor.name}</strong></p><p>Status: <StatusBadge status={detailVendor.status} /></p>
          <p>Email: <strong>{detailVendor.email || "-"}</strong></p><p>No. Telepon: <strong>{detailVendor.phone || "-"}</strong></p>
          <p>Jumlah Mitra OS: <strong>{detailVendor._count?.users || 0}</strong></p>
          <p>Alamat: <strong>{detailVendor.address || "-"}</strong></p><p>NPWP: <strong>{detailVendor.npwp || "-"}</strong></p>
          <p>Nama PIC: <strong>{detailVendor.picName || "-"}</strong></p><p>No. HP PIC: <strong>{detailVendor.picPhone || "-"}</strong></p>
          <p>Status pajak: <strong>{detailVendor.companyTaxStatus === "NON_PKP" ? "Non-PKP" : detailVendor.companyTaxStatus || "-"}</strong></p>
          <p>Nama rekening: <strong>{detailVendor.bankAccountName || "-"}</strong></p><p>No. rekening: <strong>{detailVendor.bankAccountNumber || "-"}</strong></p>
          <label className="space-y-1">TOP (hari)<input className={fieldClass} type="number" min="0" max="365" step="1" value={detailVendor.paymentTermsDays ?? 30} disabled={saving} onChange={(event) => setDetailVendor({ ...detailVendor, paymentTermsDays: Number(event.target.value) })} /></label>
          {detailVendor.removalReason && <p className="sm:col-span-2">Alasan tidak digunakan: <strong>{detailVendor.removalReason}</strong></p>}
          {detailVendor.initialPassword && <div className="rounded-md border border-blue-200 bg-blue-50 p-4 sm:col-span-2"><h3 className="mb-2 font-semibold">Kredensial Vendor OS</h3><p>Username: <strong>{detailVendor.initialUsername || detailVendor.email}</strong></p><p>Password awal: <code className="break-all">{detailVendor.initialPassword}</code></p><p className="mt-2 text-xs text-muted-foreground">Kredensial tersedia sampai Vendor mengganti password pertamanya.</p></div>}
          {serviceSettings && <section className="space-y-4 border-t pt-4 sm:col-span-2">
            <div>
              <h3 className="font-semibold">Jabatan yang boleh disediakan vendor</h3>
              <p className="text-xs text-muted-foreground">VM menentukan pilihan jabatan yang tersedia untuk vendor ini.</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {VENDOR_POSITIONS.map((position) => <label key={position.code} className="flex items-center gap-2 rounded-md border p-2">
                  <input type="checkbox" checked={serviceSettings.availablePositionCodes.includes(position.code)} disabled={saving} onChange={(event) => setServiceSettings((current) => current ? {
                    ...current,
                    availablePositionCodes: event.target.checked
                      ? [...current.availablePositionCodes, position.code]
                      : current.availablePositionCodes.filter((code) => code !== position.code),
                  } : current)} />
                  <span>{position.code}: {position.label}</span>
                </label>)}
              </div>
            </div>
            <div>
              <h3 className="font-semibold">Tarif Mitra OS dan management fee</h3>
              <p className="text-xs text-muted-foreground">Tarif dihitung per hari hadir. Management fee diterapkan pada total biaya per orang menurut jabatan dan kantor.</p>
              <label className="mt-3 block max-w-xs space-y-1 text-sm">Kantor
                <select className={fieldClass} value={selectedPricingOffice} disabled={saving} onChange={(event) => setSelectedPricingOffice(event.target.value)}>
                  <option value="">Pilih kantor</option><option value="ALL">Semua kantor</option>
                  {VENDOR_LOCATIONS.map((location) => <option key={location} value={location}>{location}</option>)}
                </select>
              </label>
              {selectedPricingOffice && <div className="mt-2 max-h-80 overflow-auto rounded-md border">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="sticky top-0 bg-muted"><tr><th className="p-2">Jabatan</th>{selectedPricingOffice === "ALL" && <th className="p-2">Kantor</th>}<th className="p-2">Tarif per hari (Rp)</th><th className="p-2">Management fee (%)</th></tr></thead>
                  <tbody>{VENDOR_POSITIONS.flatMap((position) => VENDOR_LOCATIONS.filter((location) => selectedPricingOffice === "ALL" || location === selectedPricingOffice).map((location) => {
                    const rate = serviceSettings.servicePricing.find((item) => item.positionCode === position.code && item.locationCode === location)!;
                    const enabled = serviceSettings.availablePositionCodes.includes(position.code);
                    return <tr className="border-t" key={`${position.code}-${location}`}>
                      <td className="p-2">{position.code}: {position.label}</td>{selectedPricingOffice === "ALL" && <td className="p-2">{location}</td>}
                      <td className="p-2"><input aria-label={`Tarif ${position.code} ${location}`} className={`${fieldClass} w-36`} type="number" min="0" step="1000" value={rate.dailyRate} disabled={!enabled || saving} onChange={(event) => updateVendorPricing(position.code, location, "dailyRate", Number(event.target.value))} /></td>
                      <td className="p-2"><div className="flex items-center gap-1"><input aria-label={`Management fee ${position.code} ${location}`} className={`${fieldClass} w-24`} type="number" min="0" max="100" step="0.01" value={Number((rate.managementFeeRate * 100).toFixed(2)).toString()} disabled={!enabled || saving} onChange={(event) => updateVendorPricing(position.code, location, "managementFeeRate", Number(event.target.value) / 100)} /><span>%</span></div></td>
                    </tr>;
                  }) )}</tbody>
                </table>
              </div>}
            </div>
            <FormError error={error} />
            <div className="flex justify-end"><Button type="button" disabled={saving} onClick={() => void saveVendorServiceSettings()}>{saving ? "Menyimpan..." : "Simpan Pengaturan Vendor"}</Button></div>
          </section>}
        </div></DialogContent>
      </Dialog>}
      {selectedVendor && (
        <Dialog open onOpenChange={(open) => {
          if (!open && !saving) {
            setSelectedVendor(null);
            setReason("");
          }
        }}>
          <DialogHeader><DialogTitle>Nonaktifkan Vendor — {selectedVendor.name}</DialogTitle></DialogHeader>
          <DialogContent>
            <form onSubmit={removeVendor} className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Ini hanya menandai Vendor tidak digunakan: data Vendor, invoice, dan riwayat tidak dihapus.
                Akun Vendor dan Mitra di bawahnya dinonaktifkan. Vendor dengan Request OS yang masih berjalan
                belum dapat dinonaktifkan.
              </p>
              <label className="block space-y-1 text-sm">
                Alasan remove<RequiredMark />
                <textarea
                  className={fieldClass}
                  rows={4}
                  maxLength={2000}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  required
                />
              </label>
              <FormError error={error} />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" disabled={saving} onClick={() => {
                  setSelectedVendor(null);
                  setReason("");
                  setError(null);
                }}>Batal</Button>
                <Button type="submit" disabled={saving}>{saving ? "Memproses..." : "Nonaktifkan Vendor"}</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </FeaturePage>
  );
}

function VendorCandidateForm({
  request,
  onSubmitted,
  onClose,
}: {
  request: OSRequest;
  onSubmitted: () => void;
  onClose: () => void;
}) {
  const employees = useApiData<VendorEmployee[]>("/api/vendor-employee?available=true", []);
  const targetMitras = useApiData<Mitra[]>("/api/mitra", []);
  const filledReplacementTargets = new Set((request.candidates || [])
    .filter((candidate) => ["TERPILIH", "ACTIVATED"].includes(candidate.status) && candidate.replacementMitraProfileId)
    .map((candidate) => candidate.replacementMitraProfileId!));
  const availableReplacementTargets = (request.mitraTargets || []).filter((id) => !filledReplacementTargets.has(id));
  const initialCandidateCount = request.type === "PERGANTIAN" ? availableReplacementTargets.length : 1;
  const [candidates, setCandidates] = useState<CandidateSubmissionDraft[]>(
    Array.from({ length: initialCandidateCount }, () => ({
      ...emptyCandidate(),
      source: "NEW",
      employeeId: "",
    })),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function updateCandidate(index: number, field: keyof CandidateDraft, value: string | File | null) {
    setCandidates((current) => current.map((candidate, candidateIndex) => (
      candidateIndex === index ? { ...candidate, [field]: value } : candidate
    )));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (candidates.length < 1 || candidates.length > 10) {
      setError("Vendor dapat mengirim 1 sampai 10 kandidat untuk setiap request.");
      return;
    }
    if (request.type === "PERGANTIAN" && candidates.length !== availableReplacementTargets.length) {
      setError("Jumlah kandidat harus sama dengan jumlah Mitra OS yang masih perlu diganti.");
      return;
    }
    if (candidates.some((candidate) => candidate.source === "EMPLOYEE" && !candidate.employeeId)) {
      setError("Pilih data karyawan untuk setiap kandidat yang menggunakan roster.");
      return;
    }
    const selectedEmployeeIds = candidates
      .filter((candidate) => candidate.source === "EMPLOYEE")
      .map((candidate) => candidate.employeeId);
    if (new Set(selectedEmployeeIds).size !== selectedEmployeeIds.length) {
      setError("Data karyawan yang sama tidak dapat dipilih untuk lebih dari satu kandidat.");
      return;
    }
    const candidateIdentities = candidates.map((candidate) => {
      if (candidate.source === "EMPLOYEE") {
        const employee = employees.data.find((item) => item.id === candidate.employeeId);
        return {
          nik: (employee?.nik || "").trim(),
          email: (employee?.email || "").trim().toLowerCase(),
        };
      }
      return {
        nik: candidate.nik.trim(),
        email: candidate.email.trim().toLowerCase(),
      };
    });
    const niks = candidateIdentities.map((item) => item.nik).filter(Boolean);
    if (new Set(niks).size !== niks.length) {
      setError("NIK setiap kandidat harus berbeda dalam satu pengajuan.");
      return;
    }
    const emails = candidateIdentities.map((item) => item.email).filter(Boolean);
    if (new Set(emails).size !== emails.length) {
      setError("Email setiap kandidat harus berbeda dalam satu pengajuan.");
      return;
    }
    if (!window.confirm(`Anda akan submit ${candidates.length} kandidat. Lanjutkan?`)) return;
    setSaving(true);
    try {
      for (const candidate of candidates) {
        if (!candidate.fotoSeluruhBadan || (candidate.source === "NEW" && (!candidate.fotoKtp || !candidate.skck)) || (candidate.source === "NEW" && needsSim(request.posisi) && (!candidate.fotoSim || !candidate.jenisSim || !candidate.noSim))) {
          throw new Error("Lengkapi Foto Seluruh Badan dan dokumen wajib sesuai posisi untuk setiap kandidat.");
        }
        const requiredFiles = [candidate.fotoSeluruhBadan, ...(candidate.source === "NEW" ? [candidate.fotoKtp, candidate.skck, ...(needsSim(request.posisi) ? [candidate.fotoSim] : [])] : [])].filter((file): file is File => Boolean(file));
        if (candidate.skbn) requiredFiles.push(candidate.skbn);
        if (requiredFiles.some((file) => file.size > 5 * 1024 * 1024)) {
          throw new Error("Ukuran setiap foto/dokumen maksimal 5 MB.");
        }
        if (candidate.fotoSeluruhBadan.type !== "image/jpeg" && candidate.fotoSeluruhBadan.type !== "image/png") {
          throw new Error("Foto Seluruh Badan harus berupa JPG atau PNG.");
        }
        if (candidate.source === "NEW" && !["application/pdf", "image/jpeg", "image/png"].includes(candidate.skck!.type)) {
          throw new Error("SKCK harus berupa PDF, JPG, atau PNG.");
        }
        if (candidate.skbn && !["application/pdf", "image/jpeg", "image/png"].includes(candidate.skbn.type)) throw new Error("SKBN harus berupa PDF, JPG, atau PNG.");
      }

      const payload = await Promise.all(candidates.map(async (candidate) => {
        const fotoSeluruhBadan = await readImage(candidate.fotoSeluruhBadan!);
        if (candidate.source === "EMPLOYEE") return { employeeId: candidate.employeeId, fotoSeluruhBadan, skbn: candidate.skbn ? await readImage(candidate.skbn) : null };
        return {
          fotoSeluruhBadan,
          name: candidate.name,
          nik: candidate.nik,
          fotoKtp: await readImage(candidate.fotoKtp!),
          ...(needsSim(request.posisi) ? {
            jenisSim: candidate.jenisSim,
            noSim: candidate.noSim,
            fotoSim: await readImage(candidate.fotoSim!),
          } : {}),
          skck: await readImage(candidate.skck!),
          skbn: candidate.skbn ? await readImage(candidate.skbn) : null,
          phone: candidate.phone,
          email: candidate.email,
          alamat: candidate.alamat,
          kelurahan: candidate.kelurahan,
          kecamatan: candidate.kecamatan,
          kabKota: candidate.kabKota,
          provinsi: candidate.provinsi,
          domisiliSesuaiKtp: candidate.domisiliSesuaiKtp === "SAMA",
          domisiliAlamat: candidate.domisiliAlamat,
          domisiliKelurahan: candidate.domisiliKelurahan,
          domisiliKecamatan: candidate.domisiliKecamatan,
          domisiliKabKota: candidate.domisiliKabKota,
          domisiliProvinsi: candidate.domisiliProvinsi,
        };
      }));
      await sendJson("/api/candidate", "POST", { osRequestId: request.id, candidates: payload });
      onSubmitted();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Gagal mengirim data kandidat.");
    } finally {
      setSaving(false);
    }
  }

  const canSubmitCandidates = request.myVendorAssignment
    ? request.myVendorAssignment.status === "OPEN" && ["VENDOR_SELECTED", "WAITING_SELECTION"].includes(request.status)
    : request.status === "VENDOR_SELECTED";
  if (!canSubmitCandidates) return null;

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogHeader>
        <DialogTitle>Isi data Mitra OS</DialogTitle>
      </DialogHeader>
      <DialogContent>
        <div className="mb-5 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <p>Jenis Permintaan: <strong>{request.type}</strong></p>
          {request.type === "PERGANTIAN" && (
            <p className="sm:col-span-2">
              ID Mitra yang diganti: <strong>{request.mitraTargets?.map((profileId) => (
                targetMitras.data.find((mitra) => mitra.mitraProfile?.id === profileId)?.mitraProfile?.idMitraOs || "-"
              )).join(", ") || request.idMitraOs || request.idPergantian || "-"}</strong>
            </p>
          )}
          <p>Posisi Kebutuhan: <strong>{request.posisi || "-"}</strong></p>
          <p>Wilayah Operasional: <strong>{request.penempatan || "-"}</strong></p>
          <p>Waktu Kerja: <strong>{request.waktuKerja || "-"}</strong></p>
          <p>Kandidat diajukan: <strong>{candidates.length}</strong></p>
        </div>
        <form onSubmit={submit} className="space-y-6">
          {candidates.map((candidate, index) => (
            <div key={index} className="space-y-2">
              <fieldset className="rounded-md border p-4">
                <legend className="px-1 text-sm font-medium">
                  Kandidat {index + 1}
                  {request.type === "PERGANTIAN" && (() => {
                    const targetId = availableReplacementTargets[index];
                    const target = targetMitras.data.find((mitra) => mitra.mitraProfile?.id === targetId);
                    return target ? ` · Mengganti ${target.mitraProfile?.idMitraOs || target.name}` : "";
                  })()}
                </legend>
                {request.type === "PERGANTIAN" && targetMitras.data.find(
                  (mitra) => mitra.mitraProfile?.id === availableReplacementTargets[index],
                ) && (() => {
                  const target = targetMitras.data.find(
                    (mitra) => mitra.mitraProfile?.id === availableReplacementTargets[index],
                  );
                  return (
                    <div className="mb-3 rounded-md bg-muted p-3 text-sm">
                      <p>Nama: {target?.name || "-"}</p>
                      <p>Posisi: {target?.mitraProfile?.posisi || "-"}</p>
                      <p>Wilayah: {target?.mitraProfile?.penempatan || "-"}</p>
                      <p>Waktu kerja: {target?.mitraProfile?.waktuKerja || "-"}</p>
                    </div>
                  );
                })()}
                <div className="mb-4 grid grid-cols-2 gap-3">
                  <label className="flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm">
                    <input
                      type="radio"
                      name={`candidate-source-${index}`}
                      checked={candidate.source === "EMPLOYEE"}
                      onChange={() => setCandidates((current) => current.map((item, itemIndex) => (
                        itemIndex === index ? { ...item, source: "EMPLOYEE", employeeId: "" } : item
                      )))}
                    />
                    Pilih dari data karyawan
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm">
                    <input
                      type="radio"
                      name={`candidate-source-${index}`}
                      checked={candidate.source === "NEW"}
                      onChange={() => setCandidates((current) => current.map((item, itemIndex) => (
                        itemIndex === index ? { ...item, source: "NEW", employeeId: "" } : item
                      )))}
                    />
                    Isi data baru
                  </label>
                </div>
                {candidate.source === "EMPLOYEE" ? (() => {
                  const availableEmployees = employees.data.filter((employee) => (
                    !candidates.some((item, itemIndex) => (
                      itemIndex !== index
                      && item.source === "EMPLOYEE"
                      && item.employeeId === employee.id
                    ))
                  ));
                  return (
                    <div className="space-y-3">
                      <label className="block space-y-1 text-sm">
                        Pilih karyawan<RequiredMark />
                        <select
                          className={fieldClass}
                          value={candidate.employeeId}
                          disabled={employees.loading || availableEmployees.length === 0}
                          onChange={(event) => {
                            const nextEmployeeId = event.target.value;
                            setCandidates((current) => {
                              const alreadyUsed = current.some((item, itemIndex) => (
                                itemIndex !== index
                                && item.source === "EMPLOYEE"
                                && item.employeeId === nextEmployeeId
                              ));
                              if (nextEmployeeId && alreadyUsed) return current;
                              return current.map((item, itemIndex) => (
                                itemIndex === index ? { ...item, employeeId: nextEmployeeId } : item
                              ));
                            });
                          }}
                          required
                        >
                          <option value="">
                            {employees.loading
                              ? "Memuat data karyawan..."
                              : employees.data.length === 0
                                ? "Belum ada data karyawan tersedia"
                                : availableEmployees.length === 0
                                  ? "Semua karyawan sudah dipilih di kandidat lain"
                                  : "Pilih karyawan"}
                          </option>
                          {availableEmployees.map((employee) => (
                            <option key={employee.id} value={employee.id}>
                              {employee.name} — {employee.nik}
                            </option>
                          ))}
                        </select>
                      </label>
                      {employees.error && <FormError error={`Data karyawan gagal dimuat: ${employees.error}`} />}
                      {!employees.loading && employees.data.length === 0 && !employees.error && (
                        <p className="text-sm text-muted-foreground">
                          Belum ada data karyawan yang tersedia. Tambahkan melalui menu Data Karyawan.
                        </p>
                      )}
                      {!employees.loading && employees.data.length > 0 && availableEmployees.length === 0 && !candidate.employeeId && !employees.error && (
                        <p className="text-sm text-amber-700">
                          Semua data karyawan yang tersedia sudah dipilih pada kandidat lain. Gunakan &ldquo;Isi data baru&rdquo; atau tambahkan karyawan baru di menu Data Karyawan.
                        </p>
                      )}
                      {candidate.employeeId && (() => {
                        const employee = employees.data.find((item) => item.id === candidate.employeeId);
                        return employee ? (
                          <div className="rounded-md bg-muted p-3 text-sm">
                            <p>{employee.email} · {employee.phone}</p>
                            <p>{[employee.provinsi, employee.kabKota, employee.kecamatan, employee.kelurahan, employee.alamat].filter(Boolean).join(", ")}</p>
                          </div>
                        ) : null;
                      })()}
                      <label className="block space-y-1 text-sm">
                        Foto Seluruh Badan (JPG/PNG, maks. 5 MB)<RequiredMark />
                        <input className={fieldClass} type="file" accept="image/jpeg,image/png" onChange={(event) => updateCandidate(index, "fotoSeluruhBadan", event.target.files?.[0] || null)} required />
                      </label>
                      <label className="block space-y-1 text-sm">SKBN (PDF/JPG/PNG, maks. 5 MB)<OptionalMark />
                        <input className={fieldClass} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => updateCandidate(index, "skbn", event.target.files?.[0] || null)} />
                      </label>
                    </div>
                  );
                })() : (
                  <CandidateFields candidate={candidate} index={index} update={updateCandidate} position={request.posisi} includeBodyPhoto />
                )}
              </fieldset>
              {candidates.length > 1 && request.type !== "PERGANTIAN" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={saving}
                  onClick={() => setCandidates((current) => current.filter((_, candidateIndex) => candidateIndex !== index))}
                >
                  Hapus kandidat {index + 1}
                </Button>
              )}
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            Tanda <span className="font-bold text-red-600">*</span> berarti wajib diisi. Foto maks. 5 MB per berkas dan 15 MB total.
          </p>
          <FormError error={error} />
          <div className="flex flex-wrap justify-between gap-2">
            <div className="flex gap-2">
              {request.type !== "PERGANTIAN" && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={saving || candidates.length >= 10}
                  onClick={() => setCandidates((current) => [...current, { ...emptyCandidate(), source: "NEW", employeeId: "" }])}
                >
                  + Tambah Kandidat
                </Button>
              )}
              <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Tutup</Button>
            </div>
            <Button type="submit" disabled={saving || candidates.length < 1 || candidates.length > 10}>
              {saving ? "Mengirim..." : "Submit"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AccountApprovalPage() {
  const requests = useApiData<AccountRequest[]>("/api/account-request", []);
  const [skbnReviews, setSkbnReviews] = useState<{ id: string; createdAt: string; viewedAt: string | null; mitra: { name: string }; mitraProfile: { userId: string; idMitraOs?: string | null }; vendor: { name: string } }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewedSkbnIds, setViewedSkbnIds] = useState<Set<string>>(new Set());
  const [detailRequest, setDetailRequest] = useState<AccountRequest | null>(null);
  const pendingAccounts = requests.data.filter((item) => item.status === "PENDING" && item.type === "MITRA");

  useEffect(() => { fetch("/api/mitra/skbn/approval").then((res) => res.json()).then((data) => { if (Array.isArray(data)) setSkbnReviews(data); }).catch(() => undefined); }, []);

  async function reviewSkbn(documentId: string, status: "VIEWED" | "APPROVED" | "REJECTED") {
    setError(null); setBusyId(documentId);
    try {
      await sendJson("/api/mitra/skbn/approval", "PATCH", { documentId, status });
      if (status !== "VIEWED") setSkbnReviews((current) => current.filter((doc) => doc.id !== documentId));
      else setSkbnReviews((current) => current.map((doc) => doc.id === documentId ? { ...doc, viewedAt: new Date().toISOString() } : doc));
      if (status !== "VIEWED") window.dispatchEvent(new Event("dashboard:notifications-refresh"));
    } catch (reviewError) { setError(reviewError instanceof Error ? reviewError.message : "Gagal memproses SKBN."); }
    finally { setBusyId(null); }
  }

  async function openCandidateSkbn(candidate: NonNullable<AccountRequest["candidate"]>) {
    const url = `/api/candidate/${encodeURIComponent(candidate.id)}/skbn`;
    window.open(url, "_blank", "noopener,noreferrer");
    try {
      const response = await fetch(url, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "SKBN gagal dibuka.");
      setViewedSkbnIds((current) => new Set(current).add(candidate.id));
    } catch (openError) { setError(openError instanceof Error ? openError.message : "SKBN gagal dibuka."); }
  }

  async function decide(requestId: string, status: "APPROVED" | "REJECTED") {
    setError(null);
    setBusyId(requestId);
    try {
      const result = await sendJson("/api/account-request", "PATCH", { requestId, status });
      if (detailRequest?.id === requestId) {
        setDetailRequest(null);
      }
      requests.reload();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Gagal memproses request.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <FeaturePage title="Aktivasi Akun" description="Aktifkan akun Mitra OS yang menunggu persetujuan." roles={["VM"]}>
      <FormError error={error} />
      <Card><CardContent className="overflow-x-auto p-0">
        <h2 className="px-4 py-3 text-lg font-semibold">Review SKBN Mitra</h2>
        {!skbnReviews.length ? <p className="px-4 pb-4 text-sm text-muted-foreground">Belum ada SKBN yang menunggu review.</p> : <DataTable headers={["Tanggal Upload", "Nama Mitra", "ID Mitra", "Vendor", "Dokumen", "Keputusan"]}>
          {skbnReviews.map((doc) => <TableRow key={doc.id}>
            <TableCell>{new Date(doc.createdAt).toLocaleDateString("id-ID")}</TableCell><TableCell>{doc.mitra.name}</TableCell><TableCell>{doc.mitraProfile.idMitraOs || "-"}</TableCell><TableCell>{doc.vendor.name}</TableCell>
            <TableCell><Button size="sm" variant="outline" disabled={busyId === doc.id} onClick={() => { window.open(`/api/mitra/${encodeURIComponent(doc.mitraProfile.userId)}/documents/${encodeURIComponent(doc.id)}`, "_blank", "noopener,noreferrer"); void reviewSkbn(doc.id, "VIEWED"); }}><Eye className="mr-1 h-3.5 w-3.5" />Buka SKBN</Button></TableCell>
            <TableCell><div className="flex gap-2"><Button size="sm" disabled={!doc.viewedAt || busyId === doc.id} onClick={() => void reviewSkbn(doc.id, "APPROVED")}>Approve</Button><Button size="sm" variant="outline" disabled={!doc.viewedAt || busyId === doc.id} onClick={() => void reviewSkbn(doc.id, "REJECTED")}>Reject</Button></div></TableCell>
          </TableRow>)}
        </DataTable>}
      </CardContent></Card>
      <LoadingError loading={requests.loading} error={requests.error} empty={!pendingAccounts.length} />
      {pendingAccounts.length > 0 && <Card><CardContent className="overflow-x-auto p-0">
        <h2 className="px-4 py-3 text-lg font-semibold">Akun Mitra OS Menunggu Persetujuan</h2>
        <DataTable headers={["Tanggal", "Nama", "Email", "Telepon", "Vendor/Pemohon", "Request OS", "Detail Data", "Status", "Aksi"]}>
          {pendingAccounts.map((item) => (
            <TableRow key={item.id}>
              <TableCell>{item.createdAt ? new Date(item.createdAt).toLocaleDateString("id-ID") : "-"}</TableCell>
              <TableCell>
                <p className="font-medium">{item.name}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Jenis akun: Mitra OS</p>
              </TableCell>
              <TableCell>{item.email}</TableCell>
              <TableCell>{item.phone || "-"}</TableCell>
              <TableCell>{item.vendorName || item.requester?.name || "-"}</TableCell>
              <TableCell>{item.candidate ? `${getStatusLabel(item.candidate.osRequest.type)} · ${item.candidate.osRequest.jumlah} orang` : "-"}</TableCell>
              <TableCell>
                {item.candidate ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() => setDetailRequest(item)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Lihat
                  </Button>
                ) : "-"}
              </TableCell>
              <TableCell><StatusBadge status={item.status} /></TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-2">
                  {item.candidate?.hasSkbn && <Button size="sm" variant="outline" disabled={busyId === item.id} onClick={() => void openCandidateSkbn(item.candidate!)}>Buka SKBN</Button>}
                  <Button size="sm" disabled={busyId === item.id || Boolean(item.candidate?.hasSkbn && !item.candidate.skbnViewedAt && !viewedSkbnIds.has(item.candidate.id))} onClick={() => decide(item.id, "APPROVED")}>Aktivasi Akun</Button>
                  <Button size="sm" variant="outline" disabled={busyId === item.id || Boolean(item.candidate?.hasSkbn && !item.candidate.skbnViewedAt && !viewedSkbnIds.has(item.candidate.id))} onClick={() => decide(item.id, "REJECTED")}>
                    Tolak
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </DataTable>
      </CardContent></Card>}
      {detailRequest && detailRequest.candidate && (
        <CandidateAccountDetailDialog
          request={detailRequest}
          busy={busyId === detailRequest.id}
          onClose={() => setDetailRequest(null)}
          onDecide={(status) => decide(detailRequest.id, status)}
        />
      )}
    </FeaturePage>
  );
}

function DocumentPreviewTile({
  label,
  href,
  isImage,
}: {
  label: string;
  href: string;
  isImage: boolean;
}) {
  return (
    <div className="space-y-1">
      <span className="text-[11px] font-medium text-muted-foreground block">{label}</span>
      <a href={href} target="_blank" rel="noreferrer" className="block group overflow-hidden rounded-lg border bg-muted/20">
        {isImage ? (
          <img
            src={href}
            alt={label}
            className="h-24 w-full object-contain group-hover:scale-105 transition-transform"
          />
        ) : (
          <div className="flex h-24 w-full flex-col items-center justify-center p-2 text-center hover:bg-muted/50 transition">
            <FileText className="h-7 w-7 text-primary" />
            <span className="mt-1 text-[11px] font-medium text-primary underline">Lihat {label} (PDF)</span>
          </div>
        )}
      </a>
    </div>
  );
}

function CandidateDocumentPreviews({
  candidateId,
  position,
  autoLoad = false,
}: {
  candidateId: string;
  position?: string | null;
  autoLoad?: boolean;
}) {
  const [documents, setDocuments] = useState<Pick<OSCandidate, "fotoKtp" | "fotoSeluruhBadan" | "fotoSim" | "skck" | "skbn" | "formInterview" | "hasilTesMengemudi"> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadDocuments() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/candidate?candidateId=${encodeURIComponent(candidateId)}`);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Gagal memuat dokumen kandidat.");
      setDocuments(result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Gagal memuat dokumen kandidat.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (autoLoad) void loadDocuments();
  }, [candidateId, autoLoad]);

  if (!documents) {
    return <div className="space-y-2">
      <Button type="button" size="sm" variant="outline" disabled={loading} onClick={() => void loadDocuments()}>
        {loading ? "Memuat dokumen..." : "Lihat dokumen"}
      </Button>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>;
  }

  const previews = [
    ...(documents.fotoKtp ? [{ label: "Foto KTP", href: documents.fotoKtp, isImage: !documents.fotoKtp.startsWith("data:application/pdf") }] : []),
    ...(documents.fotoSeluruhBadan ? [{ label: "Foto Seluruh Badan", href: documents.fotoSeluruhBadan, isImage: true }] : []),
    ...(documents.formInterview ? [{ label: "Form Interview", href: documents.formInterview, isImage: documents.formInterview.startsWith("data:image/") }] : []),
    ...(documents.hasilTesMengemudi ? [{ label: "Hasil Tes Mengemudi", href: documents.hasilTesMengemudi, isImage: documents.hasilTesMengemudi.startsWith("data:image/") }] : []),
    ...(needsSim(position) && documents.fotoSim ? [{ label: "Foto SIM", href: documents.fotoSim, isImage: !documents.fotoSim.startsWith("data:application/pdf") }] : []),
    ...(documents.skck ? [{ label: "SKCK", href: documents.skck, isImage: documents.skck.startsWith("data:image/") }] : []),
    ...(documents.skbn ? [{ label: "SKBN", href: documents.skbn, isImage: documents.skbn.startsWith("data:image/") }] : []),
  ];

  return previews.length > 0
    ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{previews.map((preview) => <DocumentPreviewTile key={preview.label} {...preview} />)}</div>
    : <p className="text-xs text-muted-foreground">Belum ada lampiran dokumen.</p>;
}

function CandidateAccountDetailDialog({
  request,
  busy,
  onClose,
  onDecide,
}: {
  request: AccountRequest;
  busy: boolean;
  onClose: () => void;
  onDecide: (status: "APPROVED" | "REJECTED") => void;
}) {
  const candidate = request.candidate;
  if (!candidate) return null;

  const initials = (request.name || "K")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const ktpAddress = [
    candidate.provinsi,
    candidate.kabKota,
    candidate.kecamatan,
    candidate.kelurahan,
    candidate.alamat,
  ].filter(Boolean).join(", ");

  const domisiliAddress = candidate.domisiliSesuaiKtp === false
    ? [
      candidate.domisiliProvinsi,
      candidate.domisiliKabKota,
      candidate.domisiliKecamatan,
      candidate.domisiliKelurahan,
      candidate.domisiliAlamat,
    ].filter(Boolean).join(", ") || "-"
    : "Sesuai dengan alamat KTP";

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl font-bold">
          <User className="h-5 w-5 text-primary" />
          Detail Data Kandidat Mitra OS
        </DialogTitle>
      </DialogHeader>
      <DialogContent className="p-0 max-h-[80vh] overflow-y-auto">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 p-6">
          <div className="md:col-span-4 flex flex-col items-center text-center p-5 bg-muted/30 rounded-xl border space-y-3.5 h-fit">
            <div className="mt-1">
              <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl bg-primary/10 border-2 border-dashed border-primary/30 flex flex-col items-center justify-center text-primary shadow-xs">
                <span className="text-3xl font-bold tracking-wider">{initials}</span>
                <span className="text-[11px] text-muted-foreground mt-1">Kandidat Mitra OS</span>
              </div>
            </div>

            <div>
              <StatusBadge status={request.status} className="px-3 py-1 text-xs font-semibold shadow-xs" />
            </div>

            <div className="w-full space-y-1.5">
              <h3 className="font-bold text-lg text-foreground leading-tight">{request.name}</h3>
              <p className="text-xs font-medium text-primary bg-primary/10 py-0.5 px-2.5 rounded-full inline-block">
                {getStatusLabel(candidate.osRequest.type)} · {candidate.osRequest.jumlah} orang
              </p>
            </div>

            <div className="w-full text-left text-xs space-y-2.5 pt-3 border-t">
              <div className="flex items-start gap-2 text-muted-foreground">
                <Briefcase className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">{candidate.osRequest.posisi || "-"}</p>
                  <p className="text-[11px] text-muted-foreground">{request.vendorName || request.requester?.name || "-"}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="h-4 w-4 shrink-0 text-primary" />
                <span className="text-foreground">{candidate.osRequest.penempatan || "-"}</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-4 w-4 shrink-0 text-primary" />
                <span className="text-foreground">{candidate.osRequest.waktuKerja || "Shift belum diatur"}</span>
              </div>
            </div>
          </div>

          <div className="md:col-span-8 space-y-4">
            <div className="bg-card rounded-xl border p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 pb-2 border-b text-sm font-semibold text-foreground">
                <User className="h-4 w-4 text-primary" />
                Data Pribadi &amp; Kontak
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                <div>
                  <span className="text-muted-foreground block text-[11px]">NIK</span>
                  <span className="font-medium text-foreground">{candidate.nik || "-"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Tanggal Pengajuan Akun</span>
                  <span className="font-medium text-foreground">{request.createdAt ? formatDate(request.createdAt) : "-"}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Email</span>
                  <span className="font-medium text-foreground">{request.email}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Nomor Handphone</span>
                  <span className="font-medium text-foreground">{request.phone || "-"}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted-foreground block text-[11px]">Alamat KTP</span>
                  <span className="font-medium text-foreground leading-relaxed">{ktpAddress || "-"}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="text-muted-foreground block text-[11px]">Alamat Domisili</span>
                  <span className="font-medium text-foreground leading-relaxed">{domisiliAddress}</span>
                </div>
              </div>
            </div>

            <div className="bg-card rounded-xl border p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 pb-2 border-b text-sm font-semibold text-foreground">
                <CreditCard className="h-4 w-4 text-primary" />
                Legalitas &amp; Hasil Seleksi
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                {needsSim(candidate.osRequest.posisi) && <div>
                  <span className="text-muted-foreground block text-[11px]">Surat Izin Mengemudi (SIM)</span>
                  <span className="font-medium text-foreground">
                    {[candidate.jenisSim, candidate.noSim].filter(Boolean).join(" · ") || "-"}
                  </span>
                </div>}
                {candidate.alasanKeputusan && (
                  <div className="sm:col-span-2">
                    <span className="text-muted-foreground block text-[11px]">Alasan Penerimaan SM</span>
                    <span className="font-medium text-foreground leading-relaxed whitespace-pre-wrap">{candidate.alasanKeputusan}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-card rounded-xl border p-4 space-y-3 shadow-xs">
              <div className="flex items-center gap-2 pb-2 border-b text-sm font-semibold text-foreground">
                <FileText className="h-4 w-4 text-primary" />
                Lampiran Dokumen &amp; Identitas
              </div>
              <CandidateDocumentPreviews candidateId={candidate.id} position={candidate.osRequest.posisi} autoLoad />
            </div>
          </div>
        </div>
      </DialogContent>
      <DialogFooter className="border-t pt-4">
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
          Tutup
        </Button>
        {request.status === "PENDING" && (
          <>
            <Button type="button" variant="outline" disabled={busy} onClick={() => onDecide("REJECTED")}>
              Tolak
            </Button>
            <Button type="button" disabled={busy} onClick={() => onDecide("APPROVED")}>
              {busy ? "Memproses..." : "Aktivasi Akun"}
            </Button>
          </>
        )}
      </DialogFooter>
    </Dialog>
  );
}

function formatPeriodMonth(bulan: string): string {
  if (!bulan) return "-";
  const parts = bulan.split("-");
  if (parts.length < 2) return bulan;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  if (isNaN(year) || isNaN(month)) return bulan;
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
}

function toLocalYmd(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

async function readUploadDataUrl(file: File, label = "File"): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error(`${label} gagal dibaca.`));
    };
    reader.onerror = () => reject(new Error(`${label} gagal dibaca.`));
    reader.readAsDataURL(file);
  });
}

export function ClaimsPage() { return <InvoiceManagementPage />; }

export function InvoicesPage() { return <InvoiceManagementPage />; }

export function OSRequestPage() {
  const { data: session } = useSession();
  const requests = useApiData<OSRequest[]>("/api/os-request", []);
  const mitras = useApiData<Mitra[]>("/api/mitra", []);
  const vendors = useApiData<Vendor[]>("/api/vendor", []);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [requestType, setRequestType] = useState("PENAMBAHAN");
  const [selectedMitraIds, setSelectedMitraIds] = useState<string[]>([""]);
  const [selectedMitraOffice, setSelectedMitraOffice] = useState("");
  const [requestQuantity, setRequestQuantity] = useState(1);
  const [requestPosition, setRequestPosition] = useState("");
  const [requestPlacement, setRequestPlacement] = useState("");
  const [requestWorkHours, setRequestWorkHours] = useState("");
  const [requestFormOpen, setRequestFormOpen] = useState(false);
  const [selectedVendors, setSelectedVendors] = useState<Record<string, string>>({});
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [activeCandidateRequestId, setActiveCandidateRequestId] = useState<string | null>(null);
  const [activeReviewRequestId, setActiveReviewRequestId] = useState<string | null>(null);
  const [candidateActionId, setCandidateActionId] = useState<string | null>(null);
  const [candidateDecision, setCandidateDecision] = useState<{
    candidateId: string;
    decision: "APPROVED" | "REJECTED";
  } | null>(null);
  const [candidateDecisionReason, setCandidateDecisionReason] = useState("");
  const [candidateInterviewFile, setCandidateInterviewFile] = useState<File | null>(null);
  const [candidateDrivingTestFile, setCandidateDrivingTestFile] = useState<File | null>(null);

  const needsMitraId = requestType === "PERGANTIAN" || requestType === "PENGURANGAN";

  async function broadcastVendors(requestId: string) {
    setError(null);
    setAssigningId(requestId);
    try {
      await sendJson(`/api/os-request/${requestId}`, "PATCH", {
        action: "BROADCAST_VENDORS",
      });
      requests.reload();
    } catch (assignError) {
      setError(assignError instanceof Error ? assignError.message : "Gagal mengirim request ke vendor.");
    } finally {
      setAssigningId(null);
    }
  }

  async function decideCandidate() {
    if (!candidateDecision || !candidateDecisionReason.trim()) {
      setError("Alasan diterima atau ditolak wajib diisi.");
      return;
    }
    if (!candidateInterviewFile || (isDriverPosition(activeReviewRequest?.posisi) && !candidateDrivingTestFile)) {
      setError("Unggah Form Interview dan, untuk OS002/OS005, Hasil Tes Mengemudi.");
      return;
    }
    setError(null);
    setCandidateActionId(candidateDecision.candidateId);
    try {
      const result = await sendJson("/api/candidate", "PATCH", {
        ...candidateDecision,
        alasanKeputusan: candidateDecisionReason.trim(),
        formInterview: await readImage(candidateInterviewFile),
        ...(isDriverPosition(activeReviewRequest?.posisi) && candidateDrivingTestFile
          ? { hasilTesMengemudi: await readImage(candidateDrivingTestFile) }
          : {}),
      });
      requests.reload();
      setCandidateDecision(result.nextCandidateToRejectId
        ? { candidateId: result.nextCandidateToRejectId, decision: "REJECTED" }
        : null);
      setCandidateDecisionReason("");
      setCandidateInterviewFile(null);
      setCandidateDrivingTestFile(null);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Gagal memproses kandidat.");
    } finally {
      setCandidateActionId(null);
    }
  }

  function startCandidateDecision(candidateId: string, decision: "APPROVED" | "REJECTED") {
    setError(null);
    setCandidateDecision({ candidateId, decision });
    setCandidateDecisionReason("");
    setCandidateInterviewFile(null);
    setCandidateDrivingTestFile(null);
  }

  async function requestCandidateAccounts(requestId: string) {
    setError(null);
    setCandidateActionId(requestId);
    try {
      await sendJson("/api/account-request", "POST", {
        action: "REQUEST_CANDIDATE_ACCOUNTS",
        osRequestId: requestId,
      });
      requests.reload();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Gagal mengajukan aktivasi akun.");
    } finally {
      setCandidateActionId(null);
    }
  }

  function resizeMitraTargets(quantity: number) {
    const safeQuantity = Math.min(10, Math.max(1, quantity || 1));
    setRequestQuantity(safeQuantity);
    setSelectedMitraIds((current) => Array.from(
      { length: safeQuantity },
      (_, index) => current[index] || "",
    ));
  }

  function updateMitraTarget(index: number, idMitraOs: string) {
    const next = [...selectedMitraIds];
    next[index] = idMitraOs;
    setSelectedMitraIds(next);
    const firstSelected = mitras.data.find(
      (mitra) => mitra.mitraProfile?.idMitraOs === next.find(Boolean),
    );
    setRequestPosition(firstSelected?.mitraProfile?.posisi || "");
    setRequestPlacement(firstSelected?.mitraProfile?.penempatan || "");
    setRequestWorkHours(firstSelected?.mitraProfile?.waktuKerja || "");
    setSelectedMitraOffice(firstSelected?.mitraProfile?.penempatan || "");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (needsMitraId && selectedMitraIds.length !== requestQuantity) {
      setError("Pilih satu ID Mitra OS untuk setiap mitra yang dikurangi atau diganti.");
      return;
    }
    if (needsMitraId && selectedMitraIds.some((id) => !id)) {
      setError("Lengkapi semua pilihan ID Mitra OS.");
      return;
    }
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    if (!String(form.get("alasan") || "").trim()) {
      setError("Alasan permintaan wajib diisi.");
      return;
    }
    const selectedProfiles = selectedMitraIds.map((id) => (
      mitras.data.find((mitra) => mitra.mitraProfile?.idMitraOs === id)
    ));
    if (needsMitraId && !selectedMitraOffice) {
      setError("Pilih kode kantor terlebih dahulu.");
      return;
    }
    if (needsMitraId && selectedProfiles.some((mitra) => mitra?.mitraProfile?.penempatan !== selectedMitraOffice)) {
      setError("Semua mitra harus berasal dari kode kantor yang dipilih.");
      return;
    }
    if (needsMitraId && new Set(selectedProfiles.map((mitra) => mitra?.mitraProfile?.penempatan)).size > 1) {
      setError("Wilayah operasional semua mitra yang dipilih harus sama dalam satu request.");
      return;
    }
    setSaving(true);
    try {
      await sendJson("/api/os-request", "POST", {
        type: form.get("type"),
        jumlah: requestQuantity,
        tanggalMulaiKerja: form.get("tanggalMulaiKerja"),
        mitraOsIds: needsMitraId ? selectedMitraIds : [],
        alasan: form.get("alasan"),
        posisi: requestPosition,
        penempatan: needsMitraId ? selectedMitraOffice : requestPlacement,
        waktuKerja: requestWorkHours,
      });
      formElement.reset();
      setRequestType("PENAMBAHAN");
      setSelectedMitraIds([""]);
      setSelectedMitraOffice("");
      setRequestQuantity(1);
      setRequestPosition("");
      setRequestPlacement("");
      setRequestWorkHours("");
      setRequestFormOpen(false);
      requests.reload();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Gagal mengirim request.");
    } finally {
      setSaving(false);
    }
  }

  const isFinishedRequest = (item: OSRequest) =>
    ["COMPLETED", "NOT_SELECTED", "REJECTED"].includes(item.status);
  const pendingRequests = requests.data
    .filter((item) => !isFinishedRequest(item))
    .sort((a, b) => Number(b.status === "WAITING_SELECTION") - Number(a.status === "WAITING_SELECTION"));
  const finishedRequests = requests.data.filter(isFinishedRequest);
  const recentVendorNotifications = requests.data.filter((item) =>
    (item.type === "PERGANTIAN" || item.type === "PENGURANGAN")
    &&
    item.vendorNotifiedAt
    && new Date(item.vendorNotifiedAt).getTime() >= Date.now() - 14 * 24 * 60 * 60 * 1000,
  );
  const activeReviewRequest = requests.data.find((item) => item.id === activeReviewRequestId);
  const acceptedCandidateCount = activeReviewRequest?.candidates?.filter(
    (candidate) => candidate.status === "TERPILIH" || candidate.status === "ACTIVATED",
  ).length || 0;
  const hasSelectionCapacity = Boolean(
    activeReviewRequest && acceptedCandidateCount < activeReviewRequest.jumlah,
  );
  const resolveMitraTargets = (item: OSRequest) => {
    if (item.type !== "PERGANTIAN" && item.type !== "PENGURANGAN") return [];
    if (item.mitraTargets?.length) {
      return item.mitraTargets.map((profileId) => {
        const target = mitras.data.find((mitra) => mitra.mitraProfile?.id === profileId);
        return {
          id: target?.mitraProfile?.idMitraOs || item.idMitraOs || item.idPergantian || "-",
          name: target?.name || null,
          posisi: target?.mitraProfile?.posisi || null,
          penempatan: target?.mitraProfile?.penempatan || null,
        };
      });
    }
    const fallbackId = item.idMitraOs || item.idPergantian;
    if (!fallbackId) return [];
    const target = mitras.data.find(
      (mitra) => mitra.mitraProfile?.idMitraOs === fallbackId || mitra.mitraProfile?.id === fallbackId,
    );
    return [{
      id: fallbackId,
      name: target?.name || null,
      posisi: target?.mitraProfile?.posisi || null,
      penempatan: target?.mitraProfile?.penempatan || null,
    }];
  };
  const activeReviewTargets = activeReviewRequest ? resolveMitraTargets(activeReviewRequest) : [];
  const activeReviewStatusKey = activeReviewRequest ? getOSRequestStatus(activeReviewRequest.status) : "";
  const activeReviewRequiresCandidates = Boolean(
    activeReviewRequest && activeReviewRequest.type !== "PENGURANGAN",
  );
  const tableHeaders = [
    "Tanggal",
    "Tanggal Mulai Kerja",
    "Jenis",
    "Jumlah",
    "ID Mitra OS",
    "Posisi",
    "Wilayah Operasional",
    "Waktu Kerja",
    "Pemohon",
    "Vendor",
    ...(["VM", "SM"].includes(session?.user.role || "") ? ["Durasi Vendor"] : []),
    "Status",
    "Detail",
    ...(session?.user.role === "VENDOR" ? ["Aksi"] : []),
  ];
  const renderRequestRows = (items: OSRequest[]) => (
    <DataTable headers={tableHeaders}>
      {items.map((item) => {
        const targetMitras = resolveMitraTargets(item);
        const eligibleVendors = vendors.data.filter((vendor) => vendor.status === "ACTIVE" && (vendor.availablePositionCodes || []).includes(getPositionCode(item.posisi)));
        const durationStarted = item.vendorNotifiedAt ? new Date(item.vendorNotifiedAt).getTime() : null;
        const durationEnded = item.vendorSubmittedAt ? new Date(item.vendorSubmittedAt).getTime() : Date.now();
        const elapsedMinutes = durationStarted ? Math.max(0, Math.floor((durationEnded - durationStarted) / 60_000)) : null;
        const durationLabel = elapsedMinutes === null ? "-" : `${Math.floor(elapsedMinutes / 60)} jam ${elapsedMinutes % 60} menit${item.vendorSubmittedAt ? "" : " · Menunggu submit"}`;
        const vendorAssignments = item.vendorAssignments || [];
        const submittedVendorCount = vendorAssignments.filter((assignment) => assignment.status === "SUBMITTED").length;
        const vendorSummaryLabel = item.vendor?.name
          || (vendorAssignments.length > 0
            ? session?.user.role === "VENDOR"
              ? "Terkirim otomatis"
              : `${vendorAssignments.length} Vendor (${submittedVendorCount} kirim kandidat)`
            : "-");
        const canVendorFillData = item.myVendorAssignment
          ? item.myVendorAssignment.status === "OPEN" && ["VENDOR_SELECTED", "WAITING_SELECTION"].includes(item.status)
          : item.status === "VENDOR_SELECTED";
        const vendorCandidates = item.candidates || [];
        const hasRequestableSelected = ["WAITING_VENDOR_REQUEST", "WAITING_ACTIVATION"].includes(item.status)
          && vendorCandidates.some((candidate) => candidate.status === "TERPILIH" && candidate.accountRequest?.status === "WAITING_SELECTION");
        const hasPendingActivation = vendorCandidates.some(
          (candidate) => candidate.status === "TERPILIH" && candidate.accountRequest?.status === "PENDING",
        );
        return (
          <TableRow key={item.id}>
            <TableCell>{item.createdAt ? new Date(item.createdAt).toLocaleDateString("id-ID") : "-"}</TableCell>
            <TableCell>{item.tanggalMulaiKerja ? new Date(item.tanggalMulaiKerja).toLocaleDateString("id-ID", { timeZone: "UTC" }) : "-"}</TableCell>
            <TableCell>{item.type}</TableCell>
            <TableCell>{item.jumlah}</TableCell>
            <TableCell>
              {targetMitras.length ? targetMitras.map((target) => target.id).join(", ") : "-"}
            </TableCell>
            <TableCell>{item.posisi || "-"}</TableCell>
            <TableCell>{item.penempatan || "-"}</TableCell>
            <TableCell>{item.waktuKerja || "-"}</TableCell>
            <TableCell>{item.requester?.name || "-"}</TableCell>
            <TableCell>
              {session?.user.role === "VM" && item.status === "APPROVED_COO" ? (
                <div className="flex flex-col gap-1">
                  <Button
                    size="sm"
                    disabled={assigningId === item.id || vendors.loading || eligibleVendors.length === 0}
                    onClick={() => broadcastVendors(item.id)}
                  >
                    {assigningId === item.id
                      ? "Mengirim..."
                      : eligibleVendors.length > 0
                        ? `Kirim ke ${eligibleVendors.length} Vendor`
                        : "Belum ada vendor sesuai jabatan"}
                  </Button>
                  {!eligibleVendors.length && (
                    <span className="text-[11px] text-muted-foreground">Atur jabatan vendor di Data Vendor</span>
                  )}
                </div>
              ) : vendorSummaryLabel}
            </TableCell>
            {(["VM", "SM"].includes(session?.user.role || "")) && <TableCell className="whitespace-nowrap">{durationLabel}</TableCell>}
            <TableCell><StatusBadge status={getOSRequestStatus(item.status)} /></TableCell>
            <TableCell>
              {session?.user.role === "SM" && getOSRequestStatus(item.status) === "OS_WAITING_SELECTION" ? (
                <Button size="sm" variant="default" onClick={() => setActiveReviewRequestId(item.id)}>
                  Tinjau Kandidat
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setActiveReviewRequestId(item.id)}>
                  Lihat Detail
                </Button>
              )}
            </TableCell>
            {session?.user.role === "VENDOR" && (
              <TableCell>
                {canVendorFillData ? (
                  <Button
                    variant={activeCandidateRequestId === item.id ? "outline" : "default"}
                    size="sm"
                    onClick={() => setActiveCandidateRequestId(activeCandidateRequestId === item.id ? null : item.id)}
                  >
                    {activeCandidateRequestId === item.id ? "Tutup" : "Isi data"}
                  </Button>
                ) : hasRequestableSelected ? (
                  <Button
                    size="sm"
                    disabled={candidateActionId === item.id}
                    onClick={() => requestCandidateAccounts(item.id)}
                  >
                    {candidateActionId === item.id ? "Mengirim..." : "Request akun"}
                  </Button>
                ) : hasPendingActivation || item.status === "WAITING_ACTIVATION" ? (
                  <Button size="sm" variant="outline" disabled>Menunggu Aktivasi Akun</Button>
                ) : item.myVendorAssignment?.status === "CLOSED" && vendorCandidates.length === 0 ? (
                  <Button size="sm" variant="outline" disabled>Kuota Terpenuhi</Button>
                ) : item.status === "NOT_SELECTED" ? (
                  <StatusBadge status="OS_NOT_SELECTED" />
                ) : item.status === "WAITING_SELECTION" || item.status === "IN_PROGRESS" || item.status === "WAITING_VENDOR_REQUEST" ? (
                  <Button size="sm" variant="outline" disabled>Menunggu Hasil Seleksi</Button>
                ) : item.status === "COMPLETED" ? (
                  <StatusBadge status="COMPLETED" />
                ) : "-"}
              </TableCell>
            )}
          </TableRow>
        );
      })}
    </DataTable>
  );

  return (
    <FeaturePage title="Request OS" description="Ajukan atau pantau permintaan tenaga outsourcing." roles={["SM", "VM", "VENDOR"]}>
      <FormError error={error} />
      {session?.user.role === "SM" && (
        <>
          <div className="flex justify-end">
            <Button onClick={() => { setError(null); setRequestFormOpen(true); }}>
              Buat Request OS
            </Button>
          </div>
          <Dialog
            open={requestFormOpen}
            onOpenChange={(open) => { if (!saving) setRequestFormOpen(open); }}
          >
            <DialogHeader><DialogTitle>Buat Request OS</DialogTitle></DialogHeader>
            <DialogContent>
              <p className="mb-4 text-sm text-muted-foreground">Field bertanda <RequiredMark /> wajib diisi.</p>
              <form id="os-request-form" onSubmit={submit} className="grid gap-4 md:grid-cols-2">
                <label className="space-y-1 text-sm">
                  Jenis Permintaan<RequiredMark />
                  <select
                    className={fieldClass}
                    name="type"
                    value={requestType}
                    onChange={(event) => {
                      setRequestType(event.target.value);
                      setSelectedMitraIds([""]);
                      setSelectedMitraOffice("");
                      setRequestQuantity(1);
                      setRequestPosition("");
                      setRequestPlacement("");
                      setRequestWorkHours("");
                    }}
                  >
                    <option value="PENAMBAHAN">Penambahan</option>
                    <option value="PERGANTIAN">Pergantian</option>
                    <option value="PENGURANGAN">Pengurangan</option>
                  </select>
                </label>
                <label className="space-y-1 text-sm">
                  Jumlah<RequiredMark />
                  <input
                    className={fieldClass}
                    type="number"
                    min="1"
                    max="10"
                    name="jumlah"
                    value={requestQuantity}
                    onChange={(event) => resizeMitraTargets(Number(event.target.value))}
                    required
                  />
                </label>
                <label className="space-y-1 text-sm">
                  Tanggal Mulai Kerja<RequiredMark />
                  <input
                    className={fieldClass}
                    type="date"
                    name="tanggalMulaiKerja"
                    required
                  />
                </label>
                {needsMitraId && (
                  <div className="space-y-4 md:col-span-2">
                    <label className="block max-w-md space-y-1 text-sm">
                      Kode Kantor<RequiredMark />
                      <select
                        className={fieldClass}
                        value={selectedMitraOffice}
                        onChange={(event) => {
                          setSelectedMitraOffice(event.target.value);
                          setSelectedMitraIds(Array.from({ length: requestQuantity }, () => ""));
                          setRequestPosition("");
                          setRequestPlacement(event.target.value);
                          setRequestWorkHours("");
                        }}
                        required
                      >
                        <option value="">Pilih kode kantor</option>
                        {["kantor1", "kantor2", "kantor3"].map((office) => (
                          <option key={office} value={office}>{office}</option>
                        ))}
                      </select>
                    </label>
                    {selectedMitraIds.map((id, index) => {
                      const selected = mitras.data.find((mitra) => mitra.mitraProfile?.idMitraOs === id);
                      return (
                        <div key={index} className="grid gap-3 rounded-md border p-3 md:grid-cols-2">
                          <label className="space-y-1 text-sm">
                            Nama Mitra OS {index + 1}<RequiredMark />
                            <select
                              id={`mitraOs-${index}`}
                              className={fieldClass}
                              value={id}
                              disabled={!selectedMitraOffice || mitras.loading}
                              onChange={(event) => updateMitraTarget(index, event.target.value)}
                              required
                            >
                              <option value="">
                                {!selectedMitraOffice
                                  ? "Pilih kode kantor terlebih dahulu"
                                  : mitras.loading ? "Memuat data Mitra OS..." : "Pilih nama Mitra OS"}
                              </option>
                              {mitras.data
                                .filter((mitra) => mitra.status === "ACTIVE")
                                .filter((mitra) => mitra.mitraProfile?.penempatan === selectedMitraOffice)
                                .filter((mitra) => !selectedMitraIds.some(
                                  (selectedId, selectedIndex) => selectedIndex !== index
                                    && selectedId === mitra.mitraProfile?.idMitraOs,
                                ))
                                .map((mitra) => (
                                  <option key={mitra.id} value={mitra.mitraProfile?.idMitraOs || ""}>
                                    {mitra.name} — {mitra.mitraProfile?.idMitraOs}
                                  </option>
                                ))}
                            </select>
                          </label>
                          <div className="rounded-md bg-muted p-3 text-sm">
                            {selected ? (
                              <>
                                <p><span className="font-medium">Posisi:</span> {selected.mitraProfile?.posisi || "-"}</p>
                                <p><span className="font-medium">Wilayah:</span> {selected.mitraProfile?.penempatan || "-"}</p>
                                <p><span className="font-medium">Waktu kerja:</span> {selected.mitraProfile?.waktuKerja || "-"}</p>
                              </>
                            ) : (
                              <p className="text-muted-foreground">Pilih Mitra OS untuk mengisi detail otomatis.</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {!needsMitraId && (
                  <>
                    <label className="space-y-1 text-sm">
                      Posisi Kebutuhan<RequiredMark />
                      <select className={fieldClass} name="posisi" required value={requestPosition} onChange={(event) => setRequestPosition(event.target.value)}>
                        <option value="" disabled>Pilih posisi</option>
                        <option value="OS001: Sorter">OS001: Sorter</option>
                        <option value="OS002: Driver Delivery & Pickup">OS002: Driver Delivery &amp; Pickup</option>
                        <option value="OS003: Kurir Perpaket">OS003: Kurir Perpaket</option>
                        <option value="OS004: Kurir Dedicated">OS004: Kurir Dedicated</option>
                        <option value="OS005: Driver Ondemand">OS005: Driver Ondemand</option>
                      </select>
                    </label>
                    <label className="space-y-1 text-sm">
                      Wilayah Operasional<RequiredMark />
                      <select className={fieldClass} name="penempatan" required value={requestPlacement} onChange={(event) => setRequestPlacement(event.target.value)}>
                        <option value="" disabled>Pilih wilayah</option>
                        <option value="kantor1">kantor1</option>
                        <option value="kantor2">kantor2</option>
                        <option value="kantor3">kantor3</option>
                      </select>
                    </label>
                    <label className="space-y-1 text-sm">
                      Waktu Kerja<RequiredMark />
                      <select className={fieldClass} name="waktuKerja" required value={requestWorkHours} onChange={(event) => setRequestWorkHours(event.target.value)}>
                        <option value="" disabled>Pilih waktu kerja</option>
                        <option value="08:00-17:00">08:00-17:00</option>
                        <option value="20:00-05:00">20:00-05:00</option>
                      </select>
                    </label>
                  </>
                )}
                <label className="space-y-1 text-sm md:col-span-2">
                  Alasan permintaan<RequiredMark />
                  <textarea
                    className={fieldClass}
                    name="alasan"
                    rows={3}
                    maxLength={2000}
                    required
                    placeholder={
                      requestType === "PENAMBAHAN"
                        ? "Tuliskan alasan kebutuhan penambahan tenaga OS..."
                        : requestType === "PERGANTIAN"
                          ? "Tuliskan alasan pergantian mitra OS..."
                          : "Tuliskan alasan pengurangan mitra OS..."
                    }
                  />
                </label>
                <FormError error={error} />
                {needsMitraId && mitras.error && <FormError error={`Data Mitra OS gagal dimuat: ${mitras.error}`} />}
              </form>
              <div className="mt-6 flex justify-end border-t pt-4">
                <div className="flex gap-2">
                  <Button type="button" variant="outline" disabled={saving} onClick={() => setRequestFormOpen(false)}>
                    Batal
                  </Button>
                  <Button type="submit" form="os-request-form" disabled={saving || (needsMitraId && mitras.loading)}>
                    {saving ? "Mengirim..." : "Kirim Request"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </>
      )}
      {session?.user.role === "VENDOR" && recentVendorNotifications.length > 0 && (
        <Card>
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-6 py-4">
              <span className="font-semibold">Pemberitahuan Mitra OS</span>
              <span className="ml-auto group-open:hidden" aria-hidden="true">&gt;</span>
              <span className="ml-auto hidden group-open:inline" aria-hidden="true">v</span>
            </summary>
            <p className="px-6 pb-3 text-sm text-muted-foreground">Request penambahan, pergantian, atau pengurangan dalam 14 hari terakhir.</p>
          <CardContent className="space-y-2 border-t text-sm">
            {recentVendorNotifications.map((item) => {
              const targetMitras = (item.mitraTargets || []).map((profileId) =>
                mitras.data.find((mitra) => mitra.mitraProfile?.id === profileId),
              );
              return (
                <div key={item.id} className="rounded-md border p-3">
                  <p className="font-medium">{item.type} · {item.jumlah} mitra</p>
                  <p className="text-muted-foreground">
                    {item.vendorNotifiedAt && new Date(item.vendorNotifiedAt).toLocaleDateString("id-ID")}
                    {" · "}{getOSRequestStatus(item.status)}
                  </p>
                  <p className="mt-1">
                    Mitra terkait: {targetMitras.length > 0
                      ? targetMitras.map((mitra) => (
                        `${mitra?.name || "Mitra"} (${mitra?.mitraProfile?.idMitraOs || item.idMitraOs || "-"})`
                      )).join(", ")
                      : item.idMitraOs || "-"}
                  </p>
                  <p>Alasan: {item.alasan || "Tidak dicantumkan"}</p>
                </div>
              );
            })}
          </CardContent>
          </details>
        </Card>
      )}
      {["SM", "VENDOR", "VM"].includes(session?.user.role || "") ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Proses Berjalan</CardTitle>
              <p className="text-sm text-muted-foreground">Request yang masih berjalan; menunggu seleksi kandidat ditampilkan lebih dahulu.</p>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <LoadingError loading={requests.loading} error={requests.error} empty={!pendingRequests.length} />
              {!requests.loading && !requests.error && pendingRequests.length > 0 && renderRequestRows(pendingRequests)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-lg">Riwayat Rekrutmen</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <LoadingError loading={requests.loading} error={requests.error} empty={!finishedRequests.length} />
              {!requests.loading && !requests.error && finishedRequests.length > 0 && renderRequestRows(finishedRequests)}
            </CardContent>
          </Card>
        </>
      ) : (
        <Card><CardContent className="overflow-x-auto p-0">
          <LoadingError loading={requests.loading} error={requests.error} empty={!requests.data.length} />
          {!requests.loading && !requests.error && requests.data.length > 0 && renderRequestRows(requests.data)}
        </CardContent></Card>
      )}
      <Dialog
        open={Boolean(activeReviewRequestId)}
        onOpenChange={(open) => {
          if (!open) {
            setActiveReviewRequestId(null);
            setCandidateDecision(null);
            setCandidateDecisionReason("");
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {session?.user.role === "SM" && activeReviewStatusKey === "OS_WAITING_SELECTION"
              ? "Detail Request & Seleksi Kandidat"
              : "Detail Request OS"} — {activeReviewRequest?.posisi || getStatusLabel(activeReviewRequest?.type || "") || "Permintaan"}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            {activeReviewRequest ? `${getStatusLabel(activeReviewRequest.type)} · ${activeReviewRequest.jumlah} orang · ${activeReviewRequest.vendor?.name || (activeReviewRequest.vendorAssignments?.length ? `${activeReviewRequest.vendorAssignments.length} vendor menerima request` : "Belum dikirim ke vendor")}` : ""}
          </p>
        </DialogHeader>
        <DialogContent className="space-y-5">
          {activeReviewRequest && (
            <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Informasi Request OS</h3>
                <StatusBadge status={activeReviewStatusKey} />
              </div>
              <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Jenis Permintaan</p>
                  <p className="font-medium">{getStatusLabel(activeReviewRequest.type)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Tanggal Pengajuan</p>
                  <p className="font-medium">{activeReviewRequest.createdAt ? formatDate(activeReviewRequest.createdAt) : "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Pemohon</p>
                  <p className="font-medium">{activeReviewRequest.requester?.name || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Posisi</p>
                  <p className="font-medium">{activeReviewRequest.posisi || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Wilayah Operasional</p>
                  <p className="font-medium">{activeReviewRequest.penempatan || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Waktu Kerja</p>
                  <p className="font-medium">{activeReviewRequest.waktuKerja || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Jumlah Kebutuhan</p>
                  <p className="font-medium">{activeReviewRequest.jumlah} orang</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-muted-foreground">Vendor</p>
                  <p className="font-medium">
                    {activeReviewRequest.vendor?.name
                      || (activeReviewRequest.vendorAssignments?.length
                        ? `${activeReviewRequest.vendorAssignments.length} Vendor terdaftar (${activeReviewRequest.vendorAssignments.filter((assignment) => assignment.status === "SUBMITTED").length} sudah kirim kandidat)`
                        : "Belum dikirim ke vendor")}
                  </p>
                </div>
              </div>
              {session?.user.role !== "VENDOR" && activeReviewRequest.vendorAssignments && activeReviewRequest.vendorAssignments.length > 0 && (
                <div className="border-t pt-3">
                  <p className="mb-1.5 text-xs text-muted-foreground">Vendor Penerima Request (Otomatis)</p>
                  <div className="flex flex-wrap gap-2">
                    {activeReviewRequest.vendorAssignments.map((assignment) => (
                      <span
                        key={assignment.id}
                        className="inline-flex items-center gap-1.5 rounded-md border bg-background px-2.5 py-1 text-xs font-medium"
                      >
                        <span>{assignment.vendor?.name || "Vendor"}</span>
                        <span className={`rounded px-1.5 py-0.5 text-[10px] ${
                          assignment.status === "SUBMITTED"
                            ? "bg-emerald-100 text-emerald-700"
                            : assignment.status === "CLOSED"
                              ? "bg-muted text-muted-foreground"
                              : "bg-amber-100 text-amber-700"
                        }`}>
                          {assignment.status === "SUBMITTED"
                            ? "Sudah kirim"
                            : assignment.status === "CLOSED"
                              ? "Ditutup"
                              : "Menunggu kandidat"}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {activeReviewTargets.length > 0 && (
                <div className="border-t pt-3">
                  <p className="mb-1.5 text-xs text-muted-foreground">
                    {activeReviewRequest.type === "PENGURANGAN" ? "Mitra OS yang Dikurangi" : "Mitra OS yang Diganti"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {activeReviewTargets.map((target, index) => (
                      <span
                        key={`${target.id}-${index}`}
                        className="inline-flex items-center rounded-md border bg-background px-2.5 py-1 text-xs font-medium"
                      >
                        {target.id}
                        {target.name ? ` — ${target.name}` : ""}
                        {target.posisi ? ` (${target.posisi})` : ""}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="border-t pt-3">
                <p className="text-xs text-muted-foreground">Alasan Request</p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{activeReviewRequest.alasan || "-"}</p>
              </div>
              {activeReviewRequest.catatan && (
                <div className="border-t pt-3">
                  <p className="text-xs text-muted-foreground">Catatan</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm">{activeReviewRequest.catatan}</p>
                </div>
              )}
              {activeReviewRequest.approvals && activeReviewRequest.approvals.length > 0 && (
                <div className="border-t pt-3">
                  <p className="mb-2 text-xs text-muted-foreground">Riwayat Approval</p>
                  <div className="space-y-2">
                    {activeReviewRequest.approvals.map((approval) => (
                      <div key={approval.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-3 py-2 text-xs">
                        <div>
                          <span className="font-medium">{approval.level}</span>
                          {approval.approver?.name ? ` · ${approval.approver.name}` : ""}
                          {approval.catatan ? (
                            <p className="mt-0.5 text-muted-foreground">
                              {approval.status === "REJECTED" ? `Alasan penolakan: ${approval.catatan}` : approval.catatan}
                            </p>
                          ) : null}
                        </div>
                        <StatusBadge status={approval.status} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {!activeReviewRequiresCandidates ? (
            <div className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">
              Permintaan pengurangan tenaga OS tidak memerlukan pengajuan maupun seleksi kandidat baru.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Data &amp; Seleksi Kandidat</h3>
                {Boolean(activeReviewRequest?.candidates?.length) && (
                  <p className="text-xs text-muted-foreground">
                    Kandidat diterima: <span className="font-medium text-foreground">{acceptedCandidateCount} / {activeReviewRequest?.jumlah || 0}</span>
                    {!hasSelectionCapacity && " · Kuota penerimaan sudah terpenuhi."}
                  </p>
                )}
              </div>

              {(!activeReviewRequest?.candidates || activeReviewRequest.candidates.length === 0) ? (
                <div className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
                  <p>Belum ada data kandidat yang dikirim oleh vendor untuk permintaan ini.</p>
                  <p className="mt-1 text-xs">
                    Tahap saat ini: <span className="font-medium text-foreground">{getStatusLabel(activeReviewStatusKey)}</span>
                  </p>
                </div>
              ) : session?.user.role === "SM" ? (
                activeReviewRequest.candidates.map((candidate) => {
                  const missingFields = getMissingCandidateFields(candidate, activeReviewRequest?.posisi);
                  return (
                    <div key={candidate.id} className="rounded-lg border p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium">{candidate.name}</p>
                            {candidate.vendor?.name && (
                              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                                {candidate.vendor.name}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">{candidate.email || "-"} · {candidate.phone || "-"}</p>
                          <p className="text-sm">NIK: {candidate.nik || "-"}</p>
                          <p className="text-sm">SIM: {candidate.jenisSim || "-"} · {candidate.noSim || "-"}</p>
                          {candidate.alasanKeputusan && (
                            <p className="text-sm">Alasan keputusan: {candidate.alasanKeputusan}</p>
                          )}
                          <p className="text-sm">
                            Alamat: {[candidate.provinsi, candidate.kabKota, candidate.kecamatan, candidate.kelurahan, candidate.alamat]
                              .filter(Boolean).join(", ") || "-"}
                          </p>
                          <p className="text-sm">
                            Alamat domisili: {candidate.domisiliSesuaiKtp === false
                              ? [candidate.domisiliProvinsi, candidate.domisiliKabKota, candidate.domisiliKecamatan, candidate.domisiliKelurahan, candidate.domisiliAlamat].filter(Boolean).join(", ")
                              : "Sesuai dengan KTP"}
                          </p>
                          {missingFields.length > 0 && (
                            <p className="text-sm font-medium text-red-600">
                              Data wajib belum lengkap: {missingFields.join(", ")}. Data lain yang opsional tidak perlu dilengkapi.
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {candidate.status === "KANDIDAT" ? (
                            <>
                              <Button
                                disabled={candidateActionId === candidate.id || !hasSelectionCapacity || missingFields.length > 0}
                                onClick={() => startCandidateDecision(candidate.id, "APPROVED")}
                              >
                                Terima
                              </Button>
                              <Button variant="outline" disabled={candidateActionId === candidate.id} onClick={() => startCandidateDecision(candidate.id, "REJECTED")}>
                                Tolak
                              </Button>
                            </>
                          ) : <StatusBadge status={candidate.status} />}
                        </div>
                      </div>
                      {candidateDecision?.candidateId === candidate.id && (
                        <div className={`mt-4 space-y-3 rounded-md border p-3 ${candidateDecision.decision === "REJECTED" ? "border-red-300 bg-red-50" : "bg-muted"}`}>
                          <label className="block space-y-1 text-sm font-medium">
                            {candidateDecision.decision === "REJECTED" ? "Alasan kandidat ditolak" : "Alasan kandidat diterima"}<RequiredMark />
                            <textarea
                              className={fieldClass}
                              rows={3}
                              value={candidateDecisionReason}
                              onChange={(event) => setCandidateDecisionReason(event.target.value)}
                              maxLength={2000}
                              required
                              placeholder={candidateDecision.decision === "REJECTED" ? "Tuliskan alasan penolakan kandidat..." : "Tuliskan alasan penerimaan kandidat..."}
                            />
                          </label>
                          <label className="block space-y-1 text-sm font-medium">
                            Form Interview (PDF/JPG/PNG, maks. 5 MB)<RequiredMark />
                            <input className={fieldClass} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => setCandidateInterviewFile(event.target.files?.[0] || null)} required />
                          </label>
                          {isDriverPosition(activeReviewRequest?.posisi) && <label className="block space-y-1 text-sm font-medium">
                            Hasil Tes Mengemudi (PDF/JPG/PNG, maks. 5 MB)<RequiredMark />
                            <input className={fieldClass} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={(event) => setCandidateDrivingTestFile(event.target.files?.[0] || null)} required />
                          </label>}
                          <div className="flex justify-end gap-2">
                            <Button type="button" variant="outline" onClick={() => setCandidateDecision(null)}>Batal</Button>
                            <Button type="button" disabled={candidateActionId === candidate.id || !candidateDecisionReason.trim()} onClick={decideCandidate}>
                              {candidateActionId === candidate.id ? "Menyimpan..." : "Simpan keputusan"}
                            </Button>
                          </div>
                        </div>
                      )}
                      <div className="mt-3"><CandidateDocumentPreviews candidateId={candidate.id} position={activeReviewRequest?.posisi} /></div>
                    </div>
                  );
                })
              ) : (
                <div className="space-y-2">
                  {activeReviewRequest.candidates.map((candidate) => (
                    <div key={candidate.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-sm">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{candidate.name}</p>
                          {session?.user.role === "VM" && candidate.vendor?.name && (
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                              {candidate.vendor.name}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">{candidate.email || "-"}</p>
                        <div className="mt-2"><CandidateDocumentPreviews candidateId={candidate.id} position={activeReviewRequest?.posisi} /></div>
                      </div>
                      <StatusBadge status={candidate.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
      {session?.user.role === "VENDOR" && activeCandidateRequestId && requests.data
        .filter((item) => item.id === activeCandidateRequestId)
        .map((item) => (
          <VendorCandidateForm
            key={item.id}
            request={item}
            onSubmitted={() => {
              setActiveCandidateRequestId(null);
              requests.reload();
            }}
            onClose={() => setActiveCandidateRequestId(null)}
          />
        ))}
    </FeaturePage>
  );
}

export function ApprovalPage() {
  const approvals = useApiData<Approval[]>("/api/approval", []);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const rejectTarget = approvals.data.find((item) => item.id === rejectTargetId) || null;

  async function decide(approvalId: string, status: "APPROVED" | "REJECTED", catatan?: string) {
    setError(null);
    if (status === "REJECTED" && !catatan?.trim()) {
      setError("Alasan penolakan wajib diisi.");
      return;
    }
    setBusyId(approvalId);
    try {
      await sendJson("/api/approval", "POST", {
        approvalId,
        status,
        ...(catatan?.trim() ? { catatan: catatan.trim() } : {}),
      });
      if (status === "REJECTED") {
        setRejectTargetId(null);
        setRejectReason("");
      }
      approvals.reload();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Gagal memproses approval.");
    } finally {
      setBusyId(null);
    }
  }

  function submitReject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rejectTarget) return;
    decide(rejectTarget.id, "REJECTED", rejectReason);
  }

  return (
    <FeaturePage title="Approval Request" description="Tinjau dan berikan keputusan untuk request OS." roles={["GM", "COO"]}>
      <FormError error={error} />
      <Card><CardContent className="p-0">
        <LoadingError loading={approvals.loading} error={approvals.error} empty={!approvals.data.length} />
        {!approvals.loading && !approvals.error && approvals.data.length > 0 && (
          <DataTable headers={["Tanggal", "Level", "Jenis", "Jumlah", "Posisi", "Wilayah", "Alasan Request", "Pemohon", "Status", "Aksi"]}>
            {approvals.data.map((item) => (
              <TableRow key={item.id}>
                <TableCell>{item.createdAt ? new Date(item.createdAt).toLocaleDateString("id-ID") : "-"}</TableCell>
                <TableCell>{item.level}</TableCell>
                <TableCell>{getStatusLabel(item.osRequest.type)}</TableCell>
                <TableCell>{item.osRequest.jumlah}</TableCell>
                <TableCell>{item.osRequest.posisi || "-"}</TableCell>
                <TableCell>{item.osRequest.penempatan || "-"}</TableCell>
                <TableCell className="max-w-xs whitespace-pre-wrap text-xs">{item.osRequest.alasan || "-"}</TableCell>
                <TableCell>{item.osRequest.requester?.name || "-"}</TableCell>
                <TableCell>
                  <div className="space-y-1">
                    <StatusBadge status={item.status} />
                    {item.catatan && (
                      <p className="max-w-xs whitespace-pre-wrap text-xs text-muted-foreground">
                        {item.status === "REJECTED" ? `Alasan penolakan: ${item.catatan}` : item.catatan}
                      </p>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  {item.status === "PENDING" && (
                    <div className="flex gap-2">
                      <Button size="sm" disabled={busyId === item.id} onClick={() => decide(item.id, "APPROVED")}>
                        Setujui
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === item.id}
                        onClick={() => {
                          setError(null);
                          setRejectTargetId(item.id);
                          setRejectReason("");
                        }}
                      >
                        Tolak
                      </Button>
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </DataTable>
        )}
      </CardContent></Card>
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open && busyId !== rejectTarget?.id) {
            setRejectTargetId(null);
            setRejectReason("");
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>Tolak Request OS ({rejectTarget?.level})</DialogTitle>
          <p className="text-sm text-muted-foreground">
            {rejectTarget
              ? `${getStatusLabel(rejectTarget.osRequest.type)} · ${rejectTarget.osRequest.jumlah} orang · ${rejectTarget.osRequest.posisi || "-"} (${rejectTarget.osRequest.penempatan || "-"})`
              : ""}
          </p>
        </DialogHeader>
        <DialogContent className="space-y-4">
          {rejectTarget?.osRequest.alasan && (
            <div className="rounded-md border bg-muted/30 p-3 text-sm">
              <p className="text-xs text-muted-foreground">Alasan dari Pemohon ({rejectTarget.osRequest.requester?.name || "-"})</p>
              <p className="mt-1 whitespace-pre-wrap">{rejectTarget.osRequest.alasan}</p>
            </div>
          )}
          <form id="approval-reject-form" onSubmit={submitReject} className="space-y-3">
            <label className="block space-y-1 text-sm font-medium">
              Alasan penolakan<RequiredMark />
              <textarea
                className={fieldClass}
                rows={4}
                maxLength={2000}
                required
                value={rejectReason}
                onChange={(event) => setRejectReason(event.target.value)}
                placeholder="Tuliskan alasan penolakan permintaan OS..."
              />
            </label>
          </form>
        </DialogContent>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={busyId === rejectTarget?.id}
            onClick={() => {
              setRejectTargetId(null);
              setRejectReason("");
            }}
          >
            Batal
          </Button>
          <Button
            type="submit"
            form="approval-reject-form"
            variant="destructive"
            disabled={!rejectTarget || busyId === rejectTarget.id || !rejectReason.trim()}
          >
            {busyId === rejectTarget?.id ? "Menyimpan..." : "Konfirmasi Tolak"}
          </Button>
        </DialogFooter>
      </Dialog>
    </FeaturePage>
  );
}
