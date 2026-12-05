"use client";

import { useRouter } from "next/navigation";
import { type ChangeEvent, useTransition } from "react";
import { Building2 } from "lucide-react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ProviderNavKey } from "@/modules/provider/ui/provider-nav";
import { organizationDisplayName } from "@/modules/provider/data/spaces/organization-name";

/**
 * Compact organization switcher for the provider top bar.
 * Changing the value switches immediately: no confirmation button.
 * With a single organization it shows the commercial name only.
 */
export function ProviderOrganizationSelector({
  locale,
  organizations,
  selectedOrganizationId,
  returnPath,
  active,
}: {
  locale: Locale;
  organizations: readonly { id: string; name: string }[];
  selectedOrganizationId: string | null;
  returnPath: string;
  active: ProviderNavKey;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const base = returnPath.split("?")[0] ?? returnPath;
  const label = locale === "ar" ? "المؤسسة" : "Organisation";
  const selected = organizations.find((org) => org.id === selectedOrganizationId) ?? null;

  function onChange(event: ChangeEvent<HTMLSelectElement>) {
    const organizationId = event.currentTarget.value;
    if (!organizationId || organizationId === selectedOrganizationId) return;
    const params = new URLSearchParams();
    params.set("organizationId", organizationId);
    if (active === "home") params.set("workspace", "provider");
    startTransition(() => {
      router.replace(`${base}?${params.toString()}`);
    });
  }

  if (organizations.length === 1 && selected) {
    return (
      <p className="provider-org-switch" title={organizationDisplayName(selected.name)}>
        <Building2 className="size-4" aria-hidden />
        <span className="sr-only">{label} : </span>
        <span className="provider-org-name">{organizationDisplayName(selected.name)}</span>
      </p>
    );
  }

  return (
    <div className="provider-org-switch" aria-busy={pending || undefined}>
      <Building2 className="size-4" aria-hidden />
      <label className="sr-only" htmlFor="provider-organization-selector">{label}</label>
      <select
        id="provider-organization-selector"
        name="organizationId"
        value={selectedOrganizationId ?? ""}
        onChange={onChange}
        disabled={pending}
      >
        {selected ? null : (
          <option value="" disabled>
            {locale === "ar" ? "اختر مؤسسة" : "Choisir une organisation"}
          </option>
        )}
        {organizations.map((org) => (
          <option key={org.id} value={org.id}>
            {organizationDisplayName(org.name)}
          </option>
        ))}
      </select>
    </div>
  );
}
