import { demoRegionalIds, demoRegionalUuid } from "@/app/[locale]/connexion/demo-regional-ensure";
import { listAllDemoRegionalActors } from "@/app/[locale]/connexion/demo-regional-directory";

import { canApplyAdminDemoSupervision } from "./demo-supervision";

/** Identifier of the n-th example compliance file (n starts at 1), always a well-formed UUID. */
export function demoExampleUuid(prefix: "c" | "e", n: number): string {
  return `${prefix}${String(n).padStart(7, "0")}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/**
 * True for an identifier that the demo mode shows as an example row. Such a record may not exist in the
 * database, so the page reached from it must say so instead of answering "not found".
 */
export function isDemoOnlyRecordId(id: string): boolean {
  if (!canApplyAdminDemoSupervision()) return false;
  const example = /^c(\d{7})-0000-4000-8000-(\d{12})$/u.exec(id);
  if (example && Number(example[1]) === Number(example[2])) return true;
  return listAllDemoRegionalActors().some((actor) => {
    const ids = demoRegionalIds(actor);
    const invite = `${actor.kind}:${actor.territoryCode}:${actor.slot}`;
    return id === ids.organizationId || id === ids.userIdSeed || id === ids.membershipId
      || id === demoRegionalUuid(`${invite}:user:invite`);
  });
}
