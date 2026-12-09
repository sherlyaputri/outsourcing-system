"use client";

import { useRef, useState } from "react";
import { FileText } from "lucide-react";
import { cn } from "@/lib/utils";

export function DocumentFileInput({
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
      <label className="block cursor-pointer text-xs font-medium text-foreground" onClick={() => inputRef.current?.click()}>
        {label}
        {required
          ? <span aria-label="wajib diisi" className="ml-1 font-bold text-destructive">*</span>
          : <span className="ml-1 text-muted-foreground">(Opsional)</span>}
      </label>

      <div
        onClick={() => inputRef.current?.click()}
        className={cn(
          "flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs shadow-xs transition-colors",
          selectedFile
            ? "border-blue-400 bg-blue-50/40 text-blue-900"
            : hasExisting
              ? "border-green-300 bg-green-50/30 text-green-900"
              : "border-input bg-background text-muted-foreground hover:bg-muted/40",
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <FileText className={cn("h-4 w-4 shrink-0", selectedFile ? "text-blue-600" : hasExisting ? "text-green-600" : "text-muted-foreground")} />
          <span className="truncate">
            {selectedFile ? (
              <span className="font-medium text-foreground">{selectedFile} (Siap diunggah)</span>
            ) : hasExisting ? (
              <span className="font-semibold text-foreground">{existingFileName}</span>
            ) : (
              <span className="italic text-muted-foreground">Belum ada file dipilih...</span>
            )}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {hasExisting && existingUrl && !selectedFile && (
            <a
              href={existingUrl}
              target="_blank"
              rel="noreferrer"
              onClick={(event) => {
                event.stopPropagation();
                if (!existingUrl.startsWith("data:")) return;
                event.preventDefault();
                const win = window.open("");
                if (!win) return;
                if (existingUrl.startsWith("data:application/pdf")) {
                  win.document.write(`<title>${existingFileName || "Dokumen"}</title><body style="margin:0;"><iframe src="${existingUrl}" style="border:none;width:100vw;height:100vh;"></iframe></body>`);
                } else {
                  win.document.write(`<title>${existingFileName || "Foto"}</title><body style="margin:0;background:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;"><img src="${existingUrl}" style="max-width:95vw;max-height:95vh;object-fit:contain;border-radius:8px;box-shadow:0 10px 25px rgba(0,0,0,0.5);" /></body>`);
                }
              }}
              className="rounded px-2 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/10 hover:underline"
            >
              Lihat
            </a>
          )}
          <span className="rounded border bg-muted px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-muted/80">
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
          onChange={(event) => {
            const files = event.target.files;
            onFileChange?.(files?.[0] || null);
            if (files && files.length > 0) {
              setSelectedFile(multiple && files.length > 1 ? `${files.length} file dipilih` : files[0].name);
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
      {helpText && <p className="text-[11px] leading-relaxed text-muted-foreground">{helpText}</p>}
    </div>
  );
}
