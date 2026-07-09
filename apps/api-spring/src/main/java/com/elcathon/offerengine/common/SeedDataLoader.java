package com.elcathon.offerengine.common;

import com.elcathon.offerengine.admin.model.User;
import com.elcathon.offerengine.admin.model.UserRole;
import com.elcathon.offerengine.admin.model.UserStatus;
import com.elcathon.offerengine.admin.repository.UserRepository;
import com.elcathon.offerengine.calculation.model.CalculationGraph;
import com.elcathon.offerengine.calculation.model.CalculationNode;
import com.elcathon.offerengine.calculation.repository.CalculationGraphRepository;
import com.elcathon.offerengine.calculation.repository.CalculationNodeRepository;
import com.elcathon.offerengine.domain.model.Domain;
import com.elcathon.offerengine.domain.model.Stream;
import com.elcathon.offerengine.domain.repository.DomainRepository;
import com.elcathon.offerengine.domain.repository.StreamRepository;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
@Slf4j
public class SeedDataLoader implements CommandLineRunner {

    private final DomainRepository domainRepository;
    private final StreamRepository streamRepository;
    private final UserRepository userRepository;
    private final CalculationGraphRepository calculationGraphRepository;
    private final CalculationNodeRepository calculationNodeRepository;

    public SeedDataLoader(DomainRepository domainRepository,
                          StreamRepository streamRepository,
                          UserRepository userRepository,
                          CalculationGraphRepository calculationGraphRepository,
                          CalculationNodeRepository calculationNodeRepository) {
        this.domainRepository = domainRepository;
        this.streamRepository = streamRepository;
        this.userRepository = userRepository;
        this.calculationGraphRepository = calculationGraphRepository;
        this.calculationNodeRepository = calculationNodeRepository;
    }

    @Override
    public void run(String... args) {
        if (domainRepository.count() > 0 && userRepository.count() > 0) {
            log.info("Seed data already present, skipping");
            return;
        }

        if (domainRepository.count() == 0) {
            var light = domainRepository.save(new Domain("light", "Light", "Light offer domain"));
            domainRepository.save(new Domain("strategic_normal", "Strategic Normal", "Strategic normal offer domain"));
            streamRepository.save(new Stream("light_maintenance_response", "Light Maintenance Response", 1, "active", light));
            log.info("Seed data loaded: 2 domains, 1 stream");
        }

        if (userRepository.count() == 0) {
            userRepository.save(new User("admin", "admin@elcathon.local", UserRole.ADMIN, UserStatus.ACTIVE));
            userRepository.save(new User("streamadmin", "streamadmin@elcathon.local", UserRole.STREAM_ADMIN, UserStatus.ACTIVE));
            userRepository.save(new User("viewer", "viewer@elcathon.local", UserRole.VIEWER, UserStatus.ACTIVE));
            log.info("Seed data loaded: 3 users");
        }

        if (calculationGraphRepository.count() == 0) {
            seedSampleGraph();
        }
    }

    private void seedSampleGraph() {
        var graph = new CalculationGraph(
            "Maintenance Response Calculator",
            "Calculates response metrics for light maintenance stream",
            "light_maintenance_response",
            "ACTIVE"
        );
        graph.setNodesJson("""
            [
              {"id":"input-1","type":"INPUT","label":"Incident Count","x":100,"y":100},
              {"id":"input-2","type":"INPUT","label":"Avg Response Time","x":100,"y":250},
              {"id":"calc-1","type":"CALCULATION","label":"Total Score","x":400,"y":175},
              {"id":"output-1","type":"OUTPUT","label":"Result","x":650,"y":175}
            ]""");
        graph.setConnectionsJson("""
            [
              {"from":"input-1","to":"calc-1"},
              {"from":"input-2","to":"calc-1"},
              {"from":"calc-1","to":"output-1"}
            ]""");
        graph = calculationGraphRepository.save(graph);

        var node1 = new CalculationNode(graph.getId(), "INPUT", "Incident Count");
        node1.setPosX(100.0);
        node1.setPosY(100.0);
        node1.setConfig("{\"field\":\"incidentCount\",\"defaultValue\":0}");
        node1.setInputMapping("{}");
        calculationNodeRepository.save(node1);

        var node2 = new CalculationNode(graph.getId(), "INPUT", "Avg Response Time");
        node2.setPosX(100.0);
        node2.setPosY(250.0);
        node2.setConfig("{\"field\":\"avgResponseTime\",\"defaultValue\":0}");
        node2.setInputMapping("{}");
        calculationNodeRepository.save(node2);

        var node3 = new CalculationNode(graph.getId(), "CALCULATION", "Total Score");
        node3.setPosX(400.0);
        node3.setPosY(175.0);
        node3.setConfig("{\"formula\":\"=incidentCount * 10 + avgResponseTime\"}");
        node3.setInputMapping("{\"incidentCount\":\"Incident Count\",\"avgResponseTime\":\"Avg Response Time\"}");
        calculationNodeRepository.save(node3);

        var node4 = new CalculationNode(graph.getId(), "OUTPUT", "Result");
        node4.setPosX(650.0);
        node4.setPosY(175.0);
        node4.setConfig("{\"field\":\"score\"}");
        node4.setInputMapping("{}");
        calculationNodeRepository.save(node4);

        log.info("Seed data loaded: 1 sample calculation graph with 4 nodes");
    }
}
