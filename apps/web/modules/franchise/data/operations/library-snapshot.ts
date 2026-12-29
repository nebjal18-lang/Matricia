import { z } from "zod";

const id = z.string().uuid();
const title = { titleFr: z.string(), titleAr: z.string() };
const recommendation = { id, priority: z.number(), serviceId: id.nullable(), serviceCode: z.string().nullable(), solutionLevel: z.string() };

/** Contract of franchise_operations_snapshot_v1: every list of the mandated library, already joined. */
export const librarySnapshot = z.object({
  complete: z.literal(true),
  franchiseId: id,
  libraryId: id,
  requests: z.array(z.object({ id, status: z.string(), title: z.string(), urgency: z.string().nullable() })),
  matching: z.array(z.object({ id, requestId: id, eligible: z.boolean(), scoreBps: z.number() })),
  quotes: z.array(z.object({ id, requestId: id, status: z.string(), totalMinor: z.string().nullable(), currency: z.string().nullable() })),
  anomalies: z.array(z.object({ id, ...title, severity: z.string(), status: z.string(), code: z.string(), blocking: z.boolean() })),
  recommendations: z.array(z.object({ ...recommendation, ...title })),
  opportunities: z.array(z.object({ ...recommendation, status: z.string() })),
  threads: z.array(z.object({ id, subject: z.string(), status: z.string() })),
  skus: z.array(z.object({ id, code: z.string(), status: z.string(), serviceId: id })),
  disputes: z.array(z.object({ id, status: z.string(), urgency: z.string(), obligationKey: z.string() })),
  anomalyDefinitions: z.array(z.object({ id, ...title, severity: z.string(), status: z.string() })),
  riskDefinitions: z.array(z.object({ id, ...title, criticality: z.string(), status: z.string() })),
  recommendationDefinitions: z.array(z.object({ id, ...title, solutionLevel: z.string(), serviceId: id })),
  volumeProposals: z.array(z.object({ id, skuId: id, status: z.string(), paymentModel: z.string() })),
});
