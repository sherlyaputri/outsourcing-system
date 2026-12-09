"use client";

import { FormEvent, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import DashboardLayout from "@/components/layout/dashboard-layout";
import { Button } from "@/components/ui/button";
import { DocumentFileInput } from "@/components/ui/document-file-input";
import { formatCurrency } from "@/lib/utils";

type Vendor = { id: string; name: string; managementFeeRate: number; paymentTermsDays?: number };
type Claim = { id: string; jenisClaim: string; nominal: number; catatan?: string | null; createdAt: string };
type Worker = { nama: string; idMitra: string; hub: string; role: string; hariHadir: number; hariTidakHadir: number | null; tarif: number; totalBiaya: number; managementFeeRate?: number; managementFee?: number };
type Hub = { nama: string; jumlahMitra: number; totalHariKerja: number; biayaVendor: number };
type Invoice = {
  id: string; vendorId: string; nomorInvoice: string; bulan: string; totalAmount: number; biayaVendor: number; managementFeeRate: number; managementFee: number; totalKlaim: number; ppn: number; pph: number; totalTagihan: number;
  status: string; statusPembayaran: string; periodeMulai?: string | null; periodeAkhir?: string | null; tanggalJatuhTempo?: string | null; createdAt: string; publishedAt?: string | null; cancelledAt?: string | null; cancellationReason?: string | null; nominalPembayaran?: number | null; tanggalPembayaran?: string | null;
  buktiTransferNama?: string | null; fakturPajakNama?: string | null; fakturPajakUploadedAt?: string | null; fakturPajakDeadlineAt?: string | null; claims: Claim[]; vendor: Vendor; details?: { hubs: Hub[]; mitra: Worker[] } | null;
};

async function request(url: string, method = "GET", body?: unknown) {
  const response = await fetch(url, { method, ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Permintaan gagal.");
  return data;
}
const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleDateString("id-ID") : "-";
const dateTimeLabel = (value?: string | null) => value
  ? new Date(value).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })
  : "-";
function readDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("File gagal dibaca."));
    reader.readAsDataURL(file);
  });
}
const claimTotal = (invoice: Invoice) => invoice.status === "DRAFT" ? invoice.claims.reduce((sum, claim) => sum + claim.nominal, 0) : invoice.totalKlaim;
const invoiceFee = (invoice: Invoice) => {
  const workers = invoice.details?.mitra;
  if (workers?.length && workers.every((worker) => typeof worker.managementFee === "number")) {
    return workers.reduce((sum, worker) => sum + (worker.managementFee || 0), 0);
  }
  return invoice.managementFee || Math.round(invoice.biayaVendor * invoice.managementFeeRate);
};
const invoicePpn = (invoice: Invoice) => invoice.status === "DRAFT" ? Math.round(invoiceFee(invoice) * 0.11) : invoice.ppn;
const invoicePph = (invoice: Invoice) => invoice.status === "DRAFT" ? Math.round(invoiceFee(invoice) * 0.025) : invoice.pph;
const invoiceTotal = (invoice: Invoice) => invoice.status === "DRAFT"
  ? Math.max(0, invoice.biayaVendor + invoiceFee(invoice) + invoicePpn(invoice) - invoicePph(invoice) - claimTotal(invoice))
  : invoice.totalTagihan;

export function InvoiceManagementPage() {
  const { data: session } = useSession();
  const isFinance = session?.user.role === "FINANCE";
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [selected, setSelected] = useState<Invoice | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [fakturPajakId, setFakturPajakId] = useState<string | null>(null);
  const [invoiceToPrint, setInvoiceToPrint] = useState<Invoice | null>(null);

  useEffect(() => {
    if (!invoiceToPrint) return;
    const afterPrint = () => setInvoiceToPrint(null);
    window.addEventListener("afterprint", afterPrint, { once: true });
    const timeout = window.setTimeout(() => {
      window.print();
    }, 100);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("afterprint", afterPrint);
    };
  }, [invoiceToPrint]);

  async function reload() {
    try { const data = await request("/api/invoice"); setInvoices(data); setSelected((current) => current ? data.find((item: Invoice) => item.id === current.id) || current : null); }
    catch (err) { setError(err instanceof Error ? err.message : "Gagal memuat invoice."); }
  }
  useEffect(() => { void reload(); if (isFinance) void request("/api/vendor").then(setVendors).catch(() => undefined); }, [isFinance]);

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    if (!window.confirm("Apakah masih ada absensi yang belum tercatat?")) { setBusy(false); return; }
    const formElement = event.currentTarget; const form = new FormData(formElement);
    try { await request("/api/invoice", "POST", { vendorId: form.get("vendorId"), bulan: form.get("bulan") }); await reload(); formElement.reset(); }
    catch (err) { setError(err instanceof Error ? err.message : "Gagal membuat draft invoice."); }
    finally { setBusy(false); }
  }
  async function publish(invoice: Invoice) {
    if (!window.confirm(`Publikasikan invoice ${invoice.nomorInvoice}? Setelah dipublikasikan, invoice tidak dapat diedit.`)) return;
    setError(""); setBusy(true);
    try { await request("/api/invoice", "POST", { action: "publish", invoiceId: invoice.id }); await reload(); }
    catch (err) { setError(err instanceof Error ? err.message : "Gagal memublikasikan invoice."); }
    finally { setBusy(false); }
  }
  async function cancel(invoice: Invoice) {
    const reason = window.prompt(`Alasan pembatalan invoice ${invoice.nomorInvoice}:`);
    if (!reason?.trim()) return;
    setError(""); setBusy(true);
    try { await request("/api/invoice", "POST", { action: "cancel", invoiceId: invoice.id, reason }); if (selected?.id === invoice.id) setSelected(null); await reload(); }
    catch (err) { setError(err instanceof Error ? err.message : "Gagal membatalkan invoice."); }
    finally { setBusy(false); }
  }
  async function deleteDraft(invoice: Invoice) {
    if (!window.confirm(`Hapus draft invoice ${invoice.nomorInvoice}? Klaim yang terhubung juga akan dihapus.`)) return;
    setError(""); setBusy(true);
    try { await request(`/api/invoice/${invoice.id}`, "DELETE"); await reload(); if (selected?.id === invoice.id) setSelected(null); }
    catch (err) { setError(err instanceof Error ? err.message : "Gagal menghapus draft invoice."); }
    finally { setBusy(false); }
  }
  async function addClaim(event: FormEvent<HTMLFormElement>, invoice: Invoice) {
    event.preventDefault(); setError(""); setBusy(true);
    const formElement = event.currentTarget; const form = new FormData(formElement);
    try { await request("/api/claim", "POST", { invoiceId: invoice.id, jenisClaim: form.get("jenisClaim"), nominal: Number(form.get("nominal")), catatan: form.get("catatan") }); await reload(); formElement.reset(); }
    catch (err) { setError(err instanceof Error ? err.message : "Gagal menambahkan klaim."); }
    finally { setBusy(false); }
  }
  async function deleteClaim(claim: Claim) {
    if (!window.confirm(`Hapus klaim ${claim.jenisClaim} sebesar ${formatCurrency(claim.nominal)}?`)) return;
    setError(""); setBusy(true);
    try { await request(`/api/claim/${claim.id}`, "DELETE"); await reload(); }
    catch (err) { setError(err instanceof Error ? err.message : "Gagal menghapus klaim."); }
    finally { setBusy(false); }
  }
  async function pay(event: FormEvent<HTMLFormElement>, invoice: Invoice) {
    event.preventDefault(); setError(""); setBusy(true);
    const form = new FormData(event.currentTarget); const file = form.get("proof");
    try {
      if (!(file instanceof File) || !file.size) throw new Error("Pilih bukti transfer.");
      if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type) || file.size > 5 * 1024 * 1024) throw new Error("Bukti harus PDF/JPG/PNG maksimal 5 MB.");
      const proof = await readDataUrl(file);
      await request(`/api/invoice/${invoice.id}`, "PATCH", { nominalPembayaran: Number(form.get("nominalPembayaran")), tanggalPembayaran: form.get("tanggalPembayaran"), catatanPembayaran: form.get("catatanPembayaran"), buktiTransfer: proof, buktiTransferNama: file.name });
      setPaymentId(null); await reload();
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal mengonfirmasi pembayaran."); }
    finally { setBusy(false); }
  }
  async function uploadFakturPajak(event: FormEvent<HTMLFormElement>, invoice: Invoice) {
    event.preventDefault(); setError(""); setBusy(true);
    const file = new FormData(event.currentTarget).get("fakturPajak");
    try {
      if (!(file instanceof File) || !file.size) throw new Error("Pilih file faktur pajak.");
      if (!["application/pdf", "image/jpeg", "image/png"].includes(file.type) || file.size > 5 * 1024 * 1024) {
        throw new Error("Faktur pajak harus PDF/JPG/PNG maksimal 5 MB.");
      }
      await request(`/api/invoice/${invoice.id}`, "PATCH", {
        action: "UPLOAD_FAKTUR_PAJAK",
        fakturPajak: await readDataUrl(file),
        fakturPajakNama: file.name,
      });
      setFakturPajakId(null);
      await reload();
      window.dispatchEvent(new Event("dashboard:notifications-refresh"));
    } catch (err) { setError(err instanceof Error ? err.message : "Gagal mengunggah faktur pajak."); }
    finally { setBusy(false); }
  }
  function downloadClaims(invoice: Invoice) {
    const rows = [["Tanggal klaim", "Jenis", "Keterangan", "Nominal"], ...invoice.claims.map((claim) => [new Date(claim.createdAt).toLocaleDateString("id-ID"), claim.jenisClaim, claim.catatan || "", String(claim.nominal)])];
    const csv = rows.map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `klaim-${invoice.nomorInvoice}.csv`; link.click(); URL.revokeObjectURL(url);
  }

  return <DashboardLayout allowedRoles={["VM", "FINANCE", "VENDOR"]}>
    <div className="space-y-5 p-4 md:p-6">
      <div><h1 className="text-2xl font-bold">Invoice</h1><p className="text-sm text-muted-foreground">{isFinance ? "Buat dan kelola invoice serta klaim." : session?.user.role === "VM" ? "Pantau invoice dan klaim, termasuk invoice berstatus draft." : "Invoice dan rincian pembayaran untuk vendor Anda."}</p></div>
      {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {isFinance && <form onSubmit={generate} className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-3 md:items-end">
        <label className="text-sm">Vendor<select name="vendorId" required className="mt-1 w-full rounded-md border bg-background p-2"><option value="">Pilih vendor</option>{vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
        <label className="text-sm">Bulan invoice<input name="bulan" type="month" required className="mt-1 w-full rounded-md border bg-background p-2" /></label>
        <Button disabled={busy}>Generate Draft Invoice</Button>
      </form>}
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full min-w-[1000px] text-left text-sm"><thead className="bg-muted/50"><tr>{["No. Transaksi", "Vendor", "Periode", "Hub", "Mitra", "Hari Hadir", "Biaya Vendor", "Klaim", "PPN", "PPh", "Total Tagihan", "Invoice", "Pembayaran", "Tanggal Bayar", "Faktur Pajak", "Aksi"].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}</tr></thead>
          <tbody>{invoices.map(invoice => {
            const isLateTaxInvoice = Boolean(invoice.fakturPajakUploadedAt && invoice.fakturPajakDeadlineAt && new Date(invoice.fakturPajakUploadedAt) > new Date(invoice.fakturPajakDeadlineAt));
            const isOverdueTaxInvoice = Boolean(!invoice.fakturPajakNama && invoice.fakturPajakDeadlineAt && Date.now() > new Date(invoice.fakturPajakDeadlineAt).getTime());
            return <tr key={invoice.id} className="border-t"><td className="p-3 font-mono">{invoice.nomorInvoice}</td><td className="p-3">{invoice.vendor?.name}</td><td className="p-3">{dateLabel(invoice.periodeMulai)} – {dateLabel(invoice.periodeAkhir)}</td><td className="p-3">{invoice.details?.hubs.length ?? "-"}</td><td className="p-3">{invoice.details?.mitra.length ?? "-"}</td><td className="p-3">{invoice.details?.mitra.reduce((s, m) => s + m.hariHadir, 0) ?? "-"}</td><td className="p-3">{formatCurrency(invoice.biayaVendor)}</td><td className="p-3">{formatCurrency(claimTotal(invoice))}</td><td className="p-3">{formatCurrency(invoicePpn(invoice))}</td><td className="p-3">{formatCurrency(invoicePph(invoice))}</td><td className="p-3 font-semibold">{formatCurrency(invoiceTotal(invoice))}</td><td className="p-3">{invoice.status}</td><td className="p-3">{invoice.statusPembayaran === "PAID" ? "Paid" : invoice.status === "PUBLISHED" ? "Unpaid" : "-"}</td><td className="p-3">{dateLabel(invoice.tanggalPembayaran)}</td><td className="p-3"><div className="min-w-52 space-y-1">{invoice.fakturPajakNama ? <><a className="text-primary underline" href={`/api/invoice/${invoice.id}?type=faktur-pajak`} target="_blank" rel="noreferrer">{invoice.fakturPajakNama}</a><p className={`text-xs ${isLateTaxInvoice ? "text-destructive" : "text-muted-foreground"}`}>Diunggah {dateTimeLabel(invoice.fakturPajakUploadedAt)}{isLateTaxInvoice ? " · Terlambat" : " · Tepat waktu"}</p></> : <><p className="text-xs">{isOverdueTaxInvoice ? "Terlambat — belum diunggah" : invoice.fakturPajakDeadlineAt ? "Belum diunggah" : "Tersedia setelah invoice dipublikasikan"}</p>{invoice.fakturPajakDeadlineAt && <p className="text-xs text-muted-foreground">Batas: {dateTimeLabel(invoice.fakturPajakDeadlineAt)}</p>}</>}</div></td><td className="p-3"><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => setSelected(invoice)}>Detail</Button>{session?.user.role === "VENDOR" && invoice.status === "PUBLISHED" && invoice.statusPembayaran !== "PAID" && <Button size="sm" variant="outline" disabled={busy} onClick={() => setFakturPajakId(invoice.id)}>{invoice.fakturPajakNama ? "Ganti Faktur" : "Unggah Faktur"}</Button>}{isFinance && invoice.status === "DRAFT" && <><Button size="sm" disabled={busy} onClick={() => void publish(invoice)}>Publish</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void deleteDraft(invoice)}>Hapus Draft</Button></>}{isFinance && invoice.status === "PUBLISHED" && invoice.statusPembayaran !== "PAID" && <><Button size="sm" disabled={busy || !invoice.fakturPajakNama} title={invoice.fakturPajakNama ? undefined : "Menunggu vendor mengunggah faktur pajak."} onClick={() => setPaymentId(invoice.id)}>{invoice.fakturPajakNama ? "Konfirmasi Pembayaran" : "Menunggu Faktur Pajak"}</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void cancel(invoice)}>Batalkan</Button></>}{invoice.statusPembayaran === "PAID" && <a className="rounded border px-2 py-1 text-xs" href={`/api/invoice/${invoice.id}?type=transfer`} target="_blank">Bukti Transfer</a>}<Button size="sm" variant="outline" onClick={() => setInvoiceToPrint(invoice)}>Cetak</Button></div></td></tr>;
          })}
          {!invoices.length && <tr><td className="p-6 text-center text-muted-foreground" colSpan={16}>Belum ada invoice.</td></tr>}</tbody>
        </table>
      </div>
      {selected && <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 p-4" role="dialog" aria-modal="true"><div className="mx-auto my-8 max-w-5xl space-y-4 rounded-xl bg-background p-5 shadow-xl"><div className="flex justify-between"><h2 className="text-xl font-bold">Detail Invoice {selected.nomorInvoice}</h2><button onClick={() => setSelected(null)} aria-label="Tutup">✕</button></div><p>{selected.vendor?.name} · {dateLabel(selected.periodeMulai)} – {dateLabel(selected.periodeAkhir)} · {selected.status}</p>
        <h3 className="font-semibold">Biaya per Hub</h3><table className="w-full text-sm"><thead><tr>{["Hub", "Jumlah Mitra", "Hari Kerja", "Biaya"].map(x => <th className="p-2 text-left" key={x}>{x}</th>)}</tr></thead><tbody>{selected.details?.hubs.map(h => <tr className="border-t" key={h.nama}><td className="p-2">{h.nama}</td><td className="p-2">{h.jumlahMitra}</td><td className="p-2">{h.totalHariKerja}</td><td className="p-2">{formatCurrency(h.biayaVendor)}</td></tr>)}</tbody></table>
        <h3 className="font-semibold">Rincian Mitra</h3><div className="max-h-56 overflow-auto"><table className="w-full text-sm"><thead><tr>{["Nama", "ID", "Kantor", "Jabatan", "Hari Hadir", "Tidak Hadir", "Tarif/Hari", "Total Biaya", "Management Fee"].map(x => <th className="p-2 text-left" key={x}>{x}</th>)}</tr></thead><tbody>{selected.details?.mitra.map(m => <tr className="border-t" key={m.idMitra + m.nama}><td className="p-2">{m.nama}</td><td className="p-2">{m.idMitra}</td><td className="p-2">{m.hub}</td><td className="p-2">{m.role}</td><td className="p-2">{m.hariHadir}</td><td className="p-2">{m.hariTidakHadir ?? "-"}</td><td className="p-2">{formatCurrency(m.tarif)}</td><td className="p-2">{formatCurrency(m.totalBiaya)}</td><td className="whitespace-nowrap p-2">{m.managementFeeRate != null ? `${(m.managementFeeRate * 100).toLocaleString("id-ID")} % · ` : ""}{formatCurrency(m.managementFee ?? 0)}</td></tr>)}</tbody></table></div>
        <div className="flex items-center justify-between"><h3 className="font-semibold">Data Klaim (Versi final akan disambungkan ke Mobile)</h3><Button size="sm" variant="outline" onClick={() => downloadClaims(selected)}>Unduh Data Klaim</Button></div><table className="w-full text-sm"><thead><tr>{["Tanggal", "Jenis", "Keterangan", "Nominal"].map(x => <th className="p-2 text-left" key={x}>{x}</th>)}</tr></thead><tbody>{selected.claims.map(c => <tr className="border-t" key={c.id}><td className="p-2">{dateLabel(c.createdAt)}</td><td className="p-2">{c.jenisClaim}</td><td className="p-2">{c.catatan || "-"}</td><td className="p-2"><div className="flex items-center justify-between gap-3"><span>{formatCurrency(c.nominal)}</span>{isFinance && selected.status === "DRAFT" && <Button type="button" size="sm" variant="destructive" disabled={busy} className="h-6 w-6 rounded-full p-0 text-base leading-none" aria-label={`Hapus klaim ${c.jenisClaim}`} title="Hapus klaim" onClick={() => void deleteClaim(c)}>−</Button>}</div></td></tr>)}</tbody></table>
        <section className="ml-auto max-w-lg border-t pt-3 text-sm">
          <h3 className="mb-2 font-bold">RINGKASAN TAGIHAN</h3>
          <div className="grid grid-cols-[1fr_auto] gap-x-8 gap-y-1">
            <span>Biaya Vendor</span><strong className="text-right">{formatCurrency(selected.biayaVendor)}</strong>
            <span>Management Fee (sesuai jabatan dan kantor)</span><strong className="text-right">{formatCurrency(invoiceFee(selected))}</strong>
            <span>PPN (11% dari Management Fee)</span><strong className="text-right">{formatCurrency(invoicePpn(selected))}</strong>
            <span>PPh (2,5% dari Management Fee)</span><strong className="text-right">− {formatCurrency(invoicePph(selected))}</strong>
            <span>Total Klaim</span><strong className="text-right">− {formatCurrency(claimTotal(selected))}</strong>
            <strong className="mt-2 border-t pt-2 text-base">TOTAL TAGIHAN</strong><strong className="mt-2 border-t pt-2 text-right text-base">{formatCurrency(invoiceTotal(selected))}</strong>
          </div>
          <div className="mt-3 space-y-1 text-right text-xs text-muted-foreground">
            {selected.status === "PUBLISHED" && selected.statusPembayaran !== "PAID" ? <p>Invoice menunggu pembayaran.</p> : null}
            {selected.statusPembayaran === "PAID" && <p>Dibayar {formatCurrency(selected.nominalPembayaran || 0)} pada {dateLabel(selected.tanggalPembayaran)} · {selected.buktiTransferNama}</p>}
            {selected.status === "CANCELLED" && <p className="text-red-700">Dibatalkan {dateLabel(selected.cancelledAt)}: {selected.cancellationReason}</p>}
          </div>
        </section>
        {isFinance && selected.status === "DRAFT" && <form onSubmit={e => void addClaim(e, selected)} className="grid gap-2 rounded-lg border p-3 md:grid-cols-4"><label>Jenis klaim<input required name="jenisClaim" className="mt-1 w-full rounded border bg-background p-2" /></label><label>Nominal<input required min="1" type="number" name="nominal" className="mt-1 w-full rounded border bg-background p-2" /></label><label>Keterangan<input name="catatan" className="mt-1 w-full rounded border bg-background p-2" /></label><Button disabled={busy} className="self-end">Tambah Klaim</Button></form>}
        {selected.status === "DRAFT" && <p className="text-xs text-muted-foreground">Draft: biaya dihitung dari jumlah absensi HADIR × Rp100.000. Management fee mengikuti pengaturan vendor; PPN dan PPh dihitung dari management fee. Total klaim dikurangkan penuh.</p>}
      </div></div>}
      {paymentId && (() => {
        const invoice = invoices.find(i => i.id === paymentId);
        return invoice ? (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
            <form onSubmit={e => void pay(e, invoice)} className="w-full max-w-md space-y-3 rounded-xl bg-background p-5">
              <h2 className="text-lg font-bold">Konfirmasi Pembayaran</h2>
              <p>Total invoice: {formatCurrency(invoice.totalTagihan)}</p>
              <label className="block text-sm">Nominal pembayaran<input required type="number" name="nominalPembayaran" defaultValue={invoice.totalTagihan} className="mt-1 w-full rounded border bg-background p-2" /></label>
              <label className="block text-sm">Tanggal pembayaran<input required type="date" name="tanggalPembayaran" className="mt-1 w-full rounded border bg-background p-2" /></label>
              <DocumentFileInput name="proof" label="Bukti transfer" accept=".pdf,.jpg,.jpeg,.png" required />
              <label className="block text-sm">Keterangan (opsional)<input name="catatanPembayaran" className="mt-1 w-full rounded border bg-background p-2" /></label>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setPaymentId(null)}>Batal</Button>
                <Button disabled={busy}>Konfirmasi Paid</Button>
              </div>
            </form>
          </div>
        ) : null;
      })()}
      {fakturPajakId && (() => {
        const invoice = invoices.find(i => i.id === fakturPajakId);
        return invoice ? (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
            <form onSubmit={e => void uploadFakturPajak(e, invoice)} className="w-full max-w-md space-y-3 rounded-xl bg-background p-5">
              <h2 className="text-lg font-bold">Unggah Faktur Pajak</h2>
              <p>Invoice {invoice.nomorInvoice}</p>
              <p className="text-sm text-muted-foreground">Batas unggah: {dateTimeLabel(invoice.fakturPajakDeadlineAt)} (36 jam setelah dipublikasikan).</p>
              {invoice.fakturPajakDeadlineAt && Date.now() > new Date(invoice.fakturPajakDeadlineAt).getTime() && <p className="text-sm text-destructive">Deadline terlewati. Unggahan tetap diterima dan ditandai terlambat.</p>}
              <DocumentFileInput name="fakturPajak" label="File faktur pajak" accept=".pdf,.jpg,.jpeg,.png" required />
              <p className="text-xs text-muted-foreground">Format PDF/JPG/PNG, maksimal 5 MB.</p>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" disabled={busy} onClick={() => setFakturPajakId(null)}>Batal</Button>
                <Button disabled={busy}>{busy ? "Mengunggah..." : "Unggah"}</Button>
              </div>
            </form>
          </div>
        ) : null;
      })()}
      {invoiceToPrint && <article id="invoice-print-root" aria-hidden="true">
        <h1 className="print-title">INVOICE LAYANAN OUTSOURCING</h1>
        <section className="print-meta">
          <div><p><strong>No. Invoice</strong><b>:</b>{invoiceToPrint.nomorInvoice}</p><p><strong>Vendor</strong><b>:</b>{invoiceToPrint.vendor?.name || "-"}</p><p><strong>Status Invoice</strong><b>:</b>{invoiceToPrint.status}</p></div>
          <div><p><strong>Tanggal Cetak</strong><b>:</b>{dateLabel(new Date().toISOString())}</p><p><strong>Periode</strong><b>:</b>{dateLabel(invoiceToPrint.periodeMulai)} – {dateLabel(invoiceToPrint.periodeAkhir)}</p><p><strong>Jatuh Tempo</strong><b>:</b>{dateLabel(invoiceToPrint.tanggalJatuhTempo)}</p><p><strong>Tanggal Pembayaran</strong><b>:</b>{dateLabel(invoiceToPrint.tanggalPembayaran)}</p></div>
        </section>
        <table className="print-table"><thead><tr><th>Keterangan</th><th>Jumlah Mitra</th><th>Hari Kerja</th><th>Biaya Vendor</th></tr></thead><tbody>
          {invoiceToPrint.details?.hubs?.length ? invoiceToPrint.details.hubs.map(hub => <tr key={hub.nama}><td>Layanan outsourcing – {hub.nama}</td><td>{hub.jumlahMitra}</td><td>{hub.totalHariKerja}</td><td>{formatCurrency(hub.biayaVendor)}</td></tr>) : <tr><td>Layanan outsourcing</td><td>{invoiceToPrint.details?.mitra.length ?? 0}</td><td>{invoiceToPrint.details?.mitra.reduce((sum, mitra) => sum + mitra.hariHadir, 0) ?? 0}</td><td>{formatCurrency(invoiceToPrint.biayaVendor)}</td></tr>}
        </tbody></table>
        <section className="print-summary"><h2>RINGKASAN TAGIHAN</h2><p><span>Biaya Vendor</span><strong>{formatCurrency(invoiceToPrint.biayaVendor)}</strong></p><p><span>Management Fee (sesuai jabatan dan kantor)</span><strong>{formatCurrency(invoiceFee(invoiceToPrint))}</strong></p><p><span>PPN (11% dari Management Fee)</span><strong>{formatCurrency(invoicePpn(invoiceToPrint))}</strong></p><p><span>PPh (2,5% dari Management Fee)</span><strong>− {formatCurrency(invoicePph(invoiceToPrint))}</strong></p><p><span>Total Klaim</span><strong>− {formatCurrency(claimTotal(invoiceToPrint))}</strong></p><p className="print-total"><span>TOTAL TAGIHAN</span><strong>{formatCurrency(invoiceTotal(invoiceToPrint))}</strong></p></section>
        {invoiceToPrint.claims.length > 0 && <section className="print-claims"><h2>RINCIAN KLAIM</h2>{invoiceToPrint.claims.map(claim => <p key={claim.id}><span>{claim.jenisClaim}{claim.catatan ? ` — ${claim.catatan}` : ""}</span><strong>{formatCurrency(claim.nominal)}</strong></p>)}</section>}
        <footer className="print-footer">Invoice ini diterbitkan oleh Wahana untuk rincian tagihan layanan outsourcing pada periode tersebut.</footer>
      </article>}
    </div>
  </DashboardLayout>;
}

export function ClaimsManagementPage() {
  return <InvoiceManagementPage />;
}
