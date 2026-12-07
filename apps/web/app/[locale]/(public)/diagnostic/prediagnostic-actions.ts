"use server";

import { evaluatePrediagnosticStep, type PrediagnosticStepResponse } from "@/modules/public/data/prediagnostic/evaluate";
import { loadPublishedPrediagnosticRules } from "@/modules/public/data/prediagnostic/rules-repository";

/** One step of the public prediagnostic: the published rules decide the next question or the result. */
export async function evaluatePublicPrediagnostic(input: unknown): Promise<PrediagnosticStepResponse> {
  const published = await loadPublishedPrediagnosticRules();
  return evaluatePrediagnosticStep(published?.rules ?? null, input);
}
