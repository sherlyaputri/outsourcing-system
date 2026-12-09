export const FAKTUR_PAJAK_DEADLINE_HOURS = 36;

export function getFakturPajakDeadline(publishedAt: Date | null | undefined) {
  if (!publishedAt) return null;
  return new Date(publishedAt.getTime() + FAKTUR_PAJAK_DEADLINE_HOURS * 60 * 60 * 1000);
}
