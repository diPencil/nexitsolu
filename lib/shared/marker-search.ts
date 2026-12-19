/**
 * Collation-proof search for the structured markers stored in notes
 * fields (checkout idempotency key, payment status, conversion
 * links). Production proved on 2026-12-19 that a Prisma `contains`
 * on notes can fail the whole request with MySQL error 1267,
 * "Illegal mix of collations (utf8mb4_unicode_ci,IMPLICIT) and
 * (utf8mb4_bin,NONE) for operation 'like'", when the connection
 * collation differs from the column collation. Checkout was the
 * first casualty because the idempotency check runs before the
 * order is created.
 *
 * Casting both sides to BINARY makes the LIKE compare raw bytes,
 * so no collation pair can clash, whatever the server, database,
 * table, column, or connection defaults are. Markers are ASCII
 * structured references, so byte comparison is exact. LIKE
 * wildcards in the marker are escaped, which also fixes the old
 * contains behaviour for markers carrying underscores, where "_"
 * silently matched any character.
 *
 * Table names come from a fixed whitelist, never from input, and
 * every value is a bound parameter.
 */

export type MarkerTable = "Order" | "Invoice" | "Quotation";

type RawQueryClient = {
    $queryRawUnsafe<T>(query: string, ...values: unknown[]): Promise<T>;
};

export type MarkerSearchOptions = {
    /** Restrict to one row id (race guard inside a transaction). */
    id?: string;
    /** Restrict to one owner (checkout idempotency is per account). */
    userId?: string;
    /** Exclude rows in this status, for example CANCELLED. */
    excludeStatus?: string;
};

function escapeLike(value: string): string {
    return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function markerWhere(
    marker: string,
    options: MarkerSearchOptions
): { clause: string; values: unknown[] } {
    const conditions = [
        "CAST(`notes` AS BINARY) LIKE CAST(? AS BINARY) ESCAPE '\\\\'",
    ];
    const values: unknown[] = [`%${escapeLike(marker)}%`];
    if (options.id) {
        conditions.push("`id` = ?");
        values.push(options.id);
    }
    if (options.userId) {
        conditions.push("`userId` = ?");
        values.push(options.userId);
    }
    if (options.excludeStatus) {
        conditions.push("`status` <> ?");
        values.push(options.excludeStatus);
    }
    return { clause: conditions.join(" AND "), values };
}

/** Ids of rows whose notes carry the exact marker. */
export async function findIdsByNotesMarker(
    client: RawQueryClient,
    table: MarkerTable,
    marker: string,
    options: MarkerSearchOptions = {}
): Promise<string[]> {
    const { clause, values } = markerWhere(marker, options);
    const rows = await client.$queryRawUnsafe<Array<{ id: string }>>(
        `SELECT \`id\` FROM \`${table}\` WHERE ${clause}`,
        ...values
    );
    return rows.map((row) => row.id);
}

/** First row id whose notes carry the exact marker, or null. */
export async function findIdByNotesMarker(
    client: RawQueryClient,
    table: MarkerTable,
    marker: string,
    options: MarkerSearchOptions = {}
): Promise<string | null> {
    const { clause, values } = markerWhere(marker, options);
    const rows = await client.$queryRawUnsafe<Array<{ id: string }>>(
        `SELECT \`id\` FROM \`${table}\` WHERE ${clause} LIMIT 1`,
        ...values
    );
    return rows[0]?.id ?? null;
}

/** Count of rows whose notes carry the exact marker. */
export async function countByNotesMarker(
    client: RawQueryClient,
    table: MarkerTable,
    marker: string,
    options: MarkerSearchOptions = {}
): Promise<number> {
    const { clause, values } = markerWhere(marker, options);
    const rows = await client.$queryRawUnsafe<
        Array<{ total: number | bigint }>
    >(
        `SELECT COUNT(*) AS total FROM \`${table}\` WHERE ${clause}`,
        ...values
    );
    return Number(rows[0]?.total ?? 0);
}
