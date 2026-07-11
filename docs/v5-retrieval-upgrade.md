# V5 Retrieval Upgrade

Flyway V5 introduces mandatory immutable retrieval snapshots for every new generation attempt. It
cannot reconstruct ranked evidence for a generation that was already pending or running under V4.

## Required Drain

Before deploying V5 to a non-empty environment:

1. Stop generation command admission and all generation workers.
2. Verify that no generation attempt is active:

   ```sql
   SELECT id, offer_id, status, created_at
   FROM og_generation_attempts
   WHERE status IN ('PENDING', 'RUNNING')
   ORDER BY created_at, id;
   ```

3. Allow valid workers to finish, or use the incident process to terminalize attempts with truthful
   failure evidence. Do not fabricate a retrieval snapshot from current sources.
4. Apply Flyway V5. The migration aborts if any `PENDING` or `RUNNING` generation attempt remains.
5. Re-enable workers and command admission, then verify `/actuator/health` and create one explicit
   REPLAY attempt against a non-production validation offer.

Terminal pre-V5 attempts retain `retrievalSnapshotId = null` and render as `not recorded`. All new
attempts require an offer-scoped snapshot FK whose JSON projection matches the immutable snapshot row.

Rollback is application-and-database release rollback from the pre-migration backup; V5 evidence
tables and immutable triggers must not be manually removed from a migrated live database.
