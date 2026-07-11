package com.elcathon.offerengine.v1.persistence;

import com.elcathon.offerengine.v1.common.Hashes;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class LedgerSeeder implements ApplicationRunner {
    public static final UUID STREAM_VERSION_ID = UUID.fromString("10000000-0000-0000-0000-000000000001");
    public static final UUID POLICY_VERSION_ID = UUID.fromString("10000000-0000-0000-0000-000000000011");
    public static final UUID REPLAY_PACKAGE_ID = UUID.fromString("10000000-0000-0000-0000-000000000012");
    public static final UUID DOCX_TEMPLATE_ID = UUID.fromString("10000000-0000-0000-0000-000000000013");
    public static final UUID XLSX_TEMPLATE_ID = UUID.fromString("10000000-0000-0000-0000-000000000014");
    public static final String DEFINITION_HASH = "0d2a175cacee882b46b6ed82c9104cfab2f0f88a8a856e4e791a05d32a297ebb";

    private static final List<UserSeed> USERS = List.of(
        new UserSeed("00000000-0000-0000-0000-000000000101", "author.alex", "Alex Author", "AUTHOR"),
        new UserSeed("00000000-0000-0000-0000-000000000102", "reviewer.riley", "Riley Reviewer", "REVIEWER"),
        new UserSeed("00000000-0000-0000-0000-000000000103", "approver.morgan", "Morgan Approver", "APPROVER"),
        new UserSeed("00000000-0000-0000-0000-000000000104", "admin.sam", "Sam Admin", "ADMIN"),
        new UserSeed("00000000-0000-0000-0000-000000000105", "multi.taylor", "Taylor Multi-role", "AUTHOR"));

    private final LedgerRepository ledger;

    public LedgerSeeder(LedgerRepository ledger) {
        this.ledger = ledger;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        ensure();
    }

    @Transactional
    public void ensure() {
        if (ledger.rows("SELECT singleton_id FROM og_audit_chain WHERE singleton_id=1", Map.of()).isEmpty()) {
            ledger.execute("INSERT INTO og_audit_chain (singleton_id, head_hash) VALUES (1, NULL)", Map.of());
        }
        if (ledger.rows("SELECT id FROM og_users", Map.of()).isEmpty()) {
            int assignment = 101;
            for (UserSeed seed : USERS) {
                UUID userId = UUID.fromString(seed.id());
                ledger.insert("og_users", userId, Map.of(
                    "subject", seed.subject(), "display_name", seed.name(),
                    "email", seed.subject() + "@elcathon.local", "active", true), Map.of());
                insertRole(userId, seed.role(), assignment++);
            }
            insertRole(UUID.fromString(USERS.get(4).id()), "APPROVER", assignment);
            insertRole(UUID.fromString(USERS.get(4).id()), "REVIEWER", assignment + 1);
            insertRole(UUID.fromString(USERS.get(4).id()), "ADMIN", assignment + 2);
        }
        if (ledger.rows("SELECT id FROM og_stream_versions", Map.of()).isEmpty()) {
            Map<String, Object> stream = streamPayload();
            ledger.insert("og_stream_versions", STREAM_VERSION_ID, Map.of(
                "stream_key", "light_maintenance_response", "version_number", 1,
                "status", "PUBLISHED", "definition_hash", DEFINITION_HASH), stream);
        }
    }

    public Map<String, Object> streamPayload() {
        return Map.ofEntries(
            Map.entry("id", STREAM_VERSION_ID.toString()),
            Map.entry("streamKey", "light_maintenance_response"),
            Map.entry("name", "Light maintenance response"),
            Map.entry("description", "Governed maintenance offer"),
            Map.entry("versionNumber", 1),
            Map.entry("status", "PUBLISHED"),
            Map.entry("definitionHash", DEFINITION_HASH),
            Map.entry("generationPolicyVersionId", POLICY_VERSION_ID.toString()),
            Map.entry("replayPackageVersionId", REPLAY_PACKAGE_ID.toString()),
            Map.entry("inputs", List.of(Map.of("key", "requirements", "name", "Customer requirements",
                "required", true, "acceptedMediaTypes", List.of("text/plain", "text/markdown", "application/pdf",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
                "maxSizeBytes", 26_214_400))),
            Map.entry("deliverables", List.of(
                Map.of("key", "web_offer", "kind", "WEB_OFFER", "required", true),
                Map.of("key", "offer_docx", "kind", "DOCX", "required", true,
                    "templateVersionId", DOCX_TEMPLATE_ID.toString()),
                Map.of("key", "pricing_xlsx", "kind", "XLSX", "required", true,
                    "templateVersionId", XLSX_TEMPLATE_ID.toString()),
                Map.of("key", "traceability_manifest", "kind", "TRACEABILITY_MANIFEST", "required", true))),
            Map.entry("gates", List.of(
                Map.of("key", "source_grounding", "name", "Source grounding", "severity", "BLOCKING",
                    "ruleType", "NO_UNSUPPORTED_CONTENT", "ruleConfig", Map.of()),
                Map.of("key", "review_acknowledgement", "name", "Review acknowledgement",
                    "severity", "ADVISORY", "ruleType", "REVIEW_REQUIRED", "ruleConfig", Map.of()))),
            Map.entry("publishedAt", Instant.parse("2026-07-10T00:00:00Z").toString())
        );
    }

    private void insertRole(UUID userId, String role, int suffix) {
        UUID assignmentId = UUID.fromString(String.format("00000000-0000-0000-0001-%012d", suffix));
        ledger.insert("og_role_assignments", assignmentId,
            Map.of("user_id", userId, "role", role, "scope_type", "GLOBAL"), Map.of());
    }

    private record UserSeed(String id, String subject, String name, String role) {
    }
}
