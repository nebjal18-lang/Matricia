import { isDirectoryOrgFixture } from "@/modules/shared/lib/directory-presentation";

/** Règle unique des organisations de recette : voir isTestOrganizationName. */
export function isAdminLabOrganizationName(name: string, legalName = ""): boolean {
  return isDirectoryOrgFixture(name, legalName);
}

export function isArchivedOrganizationStatus(status: string | null | undefined): boolean {
  return typeof status === "string" && /^(archived|archivée?|closed|deleted)$/iu.test(status.trim());
}

export type SelectableOrganizationOptions<T> = {
  name: (row: T) => string;
  legalName?: (row: T) => string | null | undefined;
  status?: (row: T) => string | null | undefined;
  id: (row: T) => string;
  /** L'organisation déjà choisie reste toujours visible, même archivée ou de test. */
  selectedId?: string | null;
  /** `?fixtures=1` : l'administrateur demande explicitement les données de test/démo. */
  includeFixtures?: boolean;
};

export type SelectableOrganizations<T> = {
  visible: T[];
  hiddenFixtures: number;
  hiddenArchived: number;
};

/** Filtre unique des sélecteurs et listes admin : archivées et données de test exclues par défaut. */
export function selectAdminOrganizations<T>(rows: readonly T[], options: SelectableOrganizationOptions<T>): SelectableOrganizations<T> {
  const visible: T[] = [];
  let hiddenFixtures = 0;
  let hiddenArchived = 0;
  for (const row of rows) {
    if (options.selectedId && options.id(row) === options.selectedId) {
      visible.push(row);
      continue;
    }
    if (isArchivedOrganizationStatus(options.status?.(row))) {
      hiddenArchived += 1;
      continue;
    }
    if (!options.includeFixtures && isAdminLabOrganizationName(options.name(row), options.legalName?.(row) ?? "")) {
      hiddenFixtures += 1;
      continue;
    }
    visible.push(row);
  }
  return { visible, hiddenFixtures, hiddenArchived };
}

const LAB_CONTENT_RE = [/\be2e[_\s-]/iu, /^lot\d+[_\s]/iu, /\bde recette\b/iu, /\bsynth[eé]tique\b/iu, /^test[_\s]/iu, /\blocal[_-]synthetic\b/iu] as const;

/** Contenus de recette (services, questionnaires, avantages, règles) exclus par défaut des sélecteurs admin. */
export function isAdminLabContentLabel(...values: ReadonlyArray<string | null | undefined>): boolean {
  return values.some((value) => typeof value === "string" && LAB_CONTENT_RE.some((re) => re.test(value.trim())));
}

/** Retire les contenus de recette, sauf si l'administrateur demande explicitement les données de test. */
export function withoutAdminLabContent<T>(rows: readonly T[], labels: (row: T) => ReadonlyArray<string | null | undefined>, includeFixtures = false): T[] {
  return includeFixtures ? [...rows] : rows.filter((row) => !isAdminLabContentLabel(...labels(row)));
}
