package com.elcathon.offerengine.skill;

import com.elcathon.offerengine.run.model.Artifact;
import com.elcathon.offerengine.run.model.Gate;
import com.elcathon.offerengine.run.model.StreamRun;
import com.elcathon.offerengine.run.repository.ArtifactRepository;
import com.elcathon.offerengine.run.repository.GateRepository;
import java.util.List;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@Slf4j
public class FixtureSkillService implements SkillService {

    private final ArtifactRepository artifactRepository;
    private final GateRepository gateRepository;

    public FixtureSkillService(ArtifactRepository artifactRepository, GateRepository gateRepository) {
        this.artifactRepository = artifactRepository;
        this.gateRepository = gateRepository;
    }

    @Override
    public void generateArtifacts(StreamRun run) {
        log.info("Generating fixture artifacts for run: {}", run.getId());

        var requirements = List.of(
            new Artifact("requirement", """
                {
                  "id": "REQ-001",
                  "title": "Maintenance response SLA",
                  "description": "Response time must be within 4 hours for critical incidents",
                  "category": "SLA"
                }""", "light_maintenance_response/fixture/req-001", 0.95, run),
            new Artifact("requirement", """
                {
                  "id": "REQ-002",
                  "title": "Documentation requirement",
                  "description": "All maintenance activities must be documented in the system",
                  "category": "Compliance"
                }""", "light_maintenance_response/fixture/req-002", 0.92, run),
            new Artifact("requirement", """
                {
                  "id": "REQ-003",
                  "title": "Escalation procedure",
                  "description": "Unresolved incidents must be escalated within 2 hours",
                  "category": "Process"
                }""", "light_maintenance_response/fixture/req-003", 0.88, run)
        );

        var risks = List.of(
            new Artifact("risk", """
                {
                  "id": "RSK-001",
                  "title": "Resource availability",
                  "description": "Sufficient skilled personnel may not be available during peak periods",
                  "probability": "MEDIUM",
                  "impact": "HIGH"
                }""", "light_maintenance_response/fixture/rsk-001", 0.78, run),
            new Artifact("risk", """
                {
                  "id": "RSK-002",
                  "title": "System downtime",
                  "description": "Critical systems may experience unplanned downtime during maintenance",
                  "probability": "LOW",
                  "impact": "CRITICAL"
                }""", "light_maintenance_response/fixture/rsk-002", 0.85, run)
        );

        var calculations = List.of(
            new Artifact("calculation", """
                {
                  "id": "CALC-001",
                  "title": "Total effort estimate",
                  "value": "120",
                  "unit": "person-hours",
                  "confidence": 0.82
                }""", "light_maintenance_response/fixture/calc-001", 0.82, run)
        );

        artifactRepository.saveAll(requirements);
        artifactRepository.saveAll(risks);
        artifactRepository.saveAll(calculations);

        var gates = List.of(
            new Gate("quality", "pending", run.getId()),
            new Gate("compliance", "pending", run.getId()),
            new Gate("approval", "pending", run.getId())
        );

        gateRepository.saveAll(gates);

        log.info("Generated {} artifacts and {} gates for run {}",
            requirements.size() + risks.size() + calculations.size(),
            gates.size(), run.getId());
    }

    @Override
    public String analyzeDocument(String content, String streamKey) {
        log.info("Fixture analyzing document for stream: {}", streamKey);
        return """
            {
              "requirements": [
                {"id": "REQ-001", "title": "Maintenance response SLA", "confidence": 0.95},
                {"id": "REQ-002", "title": "Documentation requirement", "confidence": 0.92}
              ],
              "risks": [
                {"id": "RSK-001", "title": "Resource availability", "severity": "HIGH"},
                {"id": "RSK-002", "title": "System downtime", "severity": "CRITICAL"}
              ],
              "topics": ["SLA compliance", "Resource planning", "Incident management"]
            }""";
    }
}
