// Fixture writes made with session_replication_role=replica skip the RI
// triggers, so a committed row can reference a parent that does not exist.
// PostgreSQL never re-checks a validated foreign key afterwards, but
// pg_restore does: one orphan blocks every isolated clone of the database.
// This read-only check replays each validated foreign key as an anti-join.

// One statement per constraint; MATCH SIMPLE semantics (a NULL key column
// exempts the row). Partition clones (conparentid<>0) repeat their parent.
const CHECK_STATEMENTS_SQL = `
select c.conname::text as constraint_name,
  format(
    'select count(*)::bigint as violations from %s child where %s and not exists(select 1 from %s parent where %s)',
    c.conrelid::regclass,
    string_agg(format('child.%I is not null', child_column.attname), ' and ' order by key.position),
    c.confrelid::regclass,
    string_agg(format('parent.%I = child.%I', parent_column.attname, child_column.attname), ' and ' order by key.position)
  ) as statement,
  c.conrelid::regclass::text as table_name
from pg_catalog.pg_constraint c
cross join lateral unnest(c.conkey, c.confkey) with ordinality as key(child_attnum, parent_attnum, position)
join pg_catalog.pg_attribute child_column on child_column.attrelid = c.conrelid and child_column.attnum = key.child_attnum
join pg_catalog.pg_attribute parent_column on parent_column.attrelid = c.confrelid and parent_column.attnum = key.parent_attnum
join pg_catalog.pg_namespace n on n.oid = c.connamespace
where c.contype = 'f' and c.convalidated and c.conparentid = 0
  and n.nspname not in ('pg_catalog', 'information_schema') and n.nspname not like 'pg\\_%'
group by c.oid, c.conname, c.conrelid, c.confrelid
order by c.conrelid::regclass::text, c.conname`;

export async function findForeignKeyViolations(database) {
  const checks = await database.unsafe(CHECK_STATEMENTS_SQL);
  const violations = [];
  for (const check of checks) {
    const [row] = await database.unsafe(check.statement);
    const count = Number(row?.violations ?? 0);
    if (count > 0) violations.push({ constraint: check.constraint_name, table: check.table_name, rows: count });
  }
  return { checked: checks.length, violations };
}

export async function assertForeignKeyIntegrity(database) {
  const result = await findForeignKeyViolations(database);
  if (result.violations.length > 0) {
    const detail = result.violations.map((item) => `${item.constraint} (${item.table}: ${item.rows})`).join(", ");
    throw new Error(`E2E_FOREIGN_KEY_VIOLATIONS: ${detail}`);
  }
  return result;
}
