export interface VendorRequestKpiSummary {
  total: number;
  fulfilled: number;
  unfulfilled: number;
  rate: number;
}

interface VendorRequestKpiCandidate {
  vendorId: string | null;
  accountRequest: { vendorId: string | null } | null;
}

export interface VendorRequestKpiRequest {
  vendorId: string | null;
  vendorAssignments: Array<{ vendorId: string }>;
  candidates: VendorRequestKpiCandidate[];
}

export function calculateVendorRequestKpis(
  vendorIds: string[],
  requests: VendorRequestKpiRequest[],
): Record<string, VendorRequestKpiSummary> {
  const summaries = new Map(
    vendorIds.map((vendorId) => [vendorId, { total: 0, fulfilled: 0 }]),
  );

  for (const request of requests) {
    const assignedVendorIds = new Set(request.vendorAssignments.map((assignment) => assignment.vendorId));
    if (request.vendorId) assignedVendorIds.add(request.vendorId);

    assignedVendorIds.forEach((vendorId) => {
      const summary = summaries.get(vendorId);
      if (!summary) return;

      summary.total += 1;
      const hasCandidate = request.candidates.some((candidate) => (
        (candidate.vendorId ?? candidate.accountRequest?.vendorId ?? request.vendorId) === vendorId
      ));
      if (hasCandidate) summary.fulfilled += 1;
    });
  }

  return Object.fromEntries(Array.from(summaries.entries()).map(([vendorId, summary]) => [
    vendorId,
    {
      ...summary,
      unfulfilled: summary.total - summary.fulfilled,
      rate: summary.total > 0 ? Math.round((summary.fulfilled / summary.total) * 1000) / 10 : 0,
    },
  ]));
}
