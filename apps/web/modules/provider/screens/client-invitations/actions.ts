"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { inviteProviderClient } from "@/modules/provider/data/client-invitations/repository";

const text = (form: FormData, key: string) => { const value = form.get(key); return typeof value === "string" ? value.trim() : ""; };

export async function inviteProviderClientAction(form: FormData): Promise<void> {
  const locale = text(form, "locale") === "ar" ? "ar" : "fr";
  const organizationId = text(form, "organizationId");
  const result = await inviteProviderClient({
    organizationId,
    email: text(form, "email"),
    locale: text(form, "recipientLocale") === "ar" ? "ar" : "fr",
    idempotencyKey: text(form, "idempotencyKey"),
  });
  const base = `/${locale}/sous-traitant/inviter-client`;
  revalidatePath(base);
  const query = new URLSearchParams({ organizationId, resultat: result.status === "success" ? "QUEUED" : result.reason });
  redirect(`${base}?${query}#resultat`);
}
