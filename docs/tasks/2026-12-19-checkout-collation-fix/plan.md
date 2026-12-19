# Checkout collation fix plan

Production runtime log, 2026-12-19 13:39, after the 13:36
deployment of 2d10a8d:

    [orders] create failed: Illegal mix of collations
    (utf8mb4_unicode_ci,IMPLICIT) and (utf8mb4_bin,NONE)
    for operation 'like'

That is MySQL error 1267. A Prisma contains or startsWith
compiles to LIKE, and LIKE refuses a pattern whose collation
differs from the column collation. The schema columns are
utf8mb4_unicode_ci; the production connection presents
utf8mb4_bin. Local columns and connection are both
utf8mb4_unicode_ci, which is why local checkout always passed.

Scope:

- Pin the connection collation to utf8mb4_unicode_ci in code so
  every remaining search LIKE matches the columns.
- Make the critical paths collation-proof regardless: checkout
  idempotency marker, document numbering for orders, tickets,
  invoices, and quotations, payment verification markers, and
  the conversion double-billing guards compare as BINARY.
- Shipping zone reference guard stops prefilters with LIKE and
  matches the parsed list exactly, as it already did.
- No schema change, no migration, no payment semantics change.
- Disposable COD and InstaPay orders plus a collation
  simulation, cleanup to zero, TypeScript baseline, verify.
