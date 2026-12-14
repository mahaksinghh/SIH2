# Evidence security verification

The local production server starts with disposable file storage. The suite checks browser login, expired and revoked sessions, non-admin and demo-admin rejection, profile role protection, Origin and Fetch Metadata restrictions, JSON content type, malformed or oversized payloads, unsafe filename, path and identifier rejection, unsupported decisions and missing evidence. API rejects self-review and earlier, mismatched, failed, superseded, rejected or simulated closure evidence. Immutable event IDs include problem and position. Reopening requires a new reason.

Six concurrent creates with distinct keys must survive. An identical request key for an actor must conflict. PUT, PATCH and DELETE do not change the evidence. Legitimate corrections use a new upload referencing the original ID for the same test. Altered content or metadata fails integrity checks. A damaged event fails the status read. A stopped-service backup is restored in the isolated test and retrieved through the restarted service. No production records are touched.

## Storage and recovery

Use one instance and a private local volume supporting hard links. Restrict access to the service identity. Never use a public web directory. Stop writes, back up the complete volume and identity database to separate access-controlled storage, record external digests and retain originals. Validate digests before restoring to an isolated directory. Verify the status, individual evidence, event sequences and revision trace before returning to service. Investigate any inconsistency instead of approving an altered record. Historical unwrapped records predate the checksum envelope and need independent migration review.

SHA-256 checks detect corruption. A privileged writer could replace both content and checksum or delete files. External immutable backups, host security, production identity provisioning, signing, retention, disaster recovery objectives and multi-instance consistency require deployment review. This report covers the exercised engineering paths and production dependency audit only.
