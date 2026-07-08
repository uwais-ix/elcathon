package com.elcathon.offerengine.skill;

import com.elcathon.offerengine.run.model.Artifact;
import com.elcathon.offerengine.run.model.Gate;
import com.elcathon.offerengine.run.model.StreamRun;
import com.elcathon.offerengine.run.repository.ArtifactRepository;
import com.elcathon.offerengine.run.repository.GateRepository;
import java.lang.reflect.Field;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Captor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class FixtureSkillServiceTest {

    @Mock
    private ArtifactRepository artifactRepository;

    @Mock
    private GateRepository gateRepository;

    @InjectMocks
    private FixtureSkillService fixtureSkillService;

    @Captor
    private ArgumentCaptor<List<Artifact>> artifactCaptor;

    @Captor
    private ArgumentCaptor<List<Gate>> gateCaptor;

    @Test
    void generateArtifacts_shouldCreateCorrectArtifactTypes() throws Exception {
        var run = createRunWithId();

        fixtureSkillService.generateArtifacts(run);

        verify(artifactRepository, times(3)).saveAll(artifactCaptor.capture());
        var allArtifacts = artifactCaptor.getAllValues().stream()
            .flatMap(List::stream)
            .toList();

        var types = allArtifacts.stream().map(Artifact::getType).toList();
        assertThat(types).containsExactlyInAnyOrder(
            "requirement", "requirement", "requirement",
            "risk", "risk",
            "calculation"
        );
        var requirementCount = types.stream().filter(t -> t.equals("requirement")).count();
        var riskCount = types.stream().filter(t -> t.equals("risk")).count();
        var calculationCount = types.stream().filter(t -> t.equals("calculation")).count();

        assertThat(requirementCount).isEqualTo(3);
        assertThat(riskCount).isEqualTo(2);
        assertThat(calculationCount).isEqualTo(1);
    }

    @Test
    void generateArtifacts_shouldHaveCorrectConfidenceValues() throws Exception {
        var run = createRunWithId();

        fixtureSkillService.generateArtifacts(run);

        verify(artifactRepository, times(3)).saveAll(artifactCaptor.capture());
        var allArtifacts = artifactCaptor.getAllValues().stream()
            .flatMap(List::stream)
            .toList();

        assertThat(allArtifacts).allMatch(a -> a.getConfidence() > 0);
    }

    @Test
    void generateGates_shouldHaveCorrectStatuses() throws Exception {
        var run = createRunWithId();

        fixtureSkillService.generateArtifacts(run);

        verify(gateRepository).saveAll(gateCaptor.capture());
        var gates = gateCaptor.getValue();

        assertThat(gates).hasSize(3);
        assertThat(gates).allMatch(g -> "pending".equals(g.getStatus()));

        var gateTypes = gates.stream().map(Gate::getType).toList();
        assertThat(gateTypes).containsExactlyInAnyOrder("quality", "compliance", "approval");
    }

    @Test
    void generateGates_shouldReferenceCorrectRunId() throws Exception {
        var run = createRunWithId();

        fixtureSkillService.generateArtifacts(run);

        verify(gateRepository).saveAll(gateCaptor.capture());
        var gates = gateCaptor.getValue();

        assertThat(gates).allMatch(g -> g.getRunId().equals(run.getId()));
    }

    private static StreamRun createRunWithId() throws Exception {
        var run = new StreamRun("light_maintenance_response", "created");
        Field idField = StreamRun.class.getDeclaredField("id");
        idField.setAccessible(true);
        idField.set(run, UUID.randomUUID());
        return run;
    }
}
