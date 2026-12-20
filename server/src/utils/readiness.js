const READY_DOC_STATUSES = new Set(['Ready', 'Submitted']);
const COMPLETED_LOR_STATUSES = new Set(['Submitted', 'Waived']);

export function computeApplicationReadiness({
  requiredDocs = [],
  optionalDocs = [],
  sopDrafts = [],
  recommendationRequests = [],
}) {
  const reqTotal = requiredDocs.length;
  const reqReady = requiredDocs.filter((doc) => READY_DOC_STATUSES.has(doc.status)).length;
  const optTotal = optionalDocs.length;
  const optReady = optionalDocs.filter((doc) => READY_DOC_STATUSES.has(doc.status)).length;

  const docScore = reqTotal > 0 ? reqReady / reqTotal : 0;

  let sopScore = 0;
  const finalizedSops = sopDrafts.filter((s) => s.status === 'Finalized' || s.status === 'Submitted').length;
  if (finalizedSops > 0) {
    sopScore = 1;
  } else if (sopDrafts.some((s) => s.status === 'Under Review')) {
    sopScore = 0.6;
  } else if (sopDrafts.length > 0) {
    sopScore = 0.25;
  }

  const lorTotal = recommendationRequests.length;
  const lorCompleted = recommendationRequests.filter((r) =>
    COMPLETED_LOR_STATUSES.has(r.status)
  ).length;
  const lorScore = lorTotal > 0 ? lorCompleted / lorTotal : 0;

  const score = Math.round(((docScore + sopScore + lorScore) / 3) * 100);

  return {
    score,
    requiredDocuments: { total: reqTotal, ready: reqReady },
    optionalDocuments: { total: optTotal, ready: optReady },
    sop: { total: sopDrafts.length, finalized: finalizedSops },
    recommendations: { total: lorTotal, completed: lorCompleted },
  };
}
