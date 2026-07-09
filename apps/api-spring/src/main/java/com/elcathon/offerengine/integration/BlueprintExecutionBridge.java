package com.elcathon.offerengine.integration;

import com.elcathon.offerengine.integration.dto.ActivityEvent;
import com.elcathon.offerengine.run.model.Artifact;
import com.elcathon.offerengine.run.model.StreamRun;
import com.elcathon.offerengine.run.repository.ArtifactRepository;
import com.elcathon.offerengine.run.repository.StreamRunRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import java.util.UUID;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

@Component
@Slf4j
public class BlueprintExecutionBridge {

    private final ArtifactRepository artifactRepository;
    private final StreamRunRepository streamRunRepository;
    private final ObjectMapper objectMapper;

    public BlueprintExecutionBridge(ArtifactRepository artifactRepository,
                                    StreamRunRepository streamRunRepository,
                                    ObjectMapper objectMapper) {
        this.artifactRepository = artifactRepository;
        this.streamRunRepository = streamRunRepository;
        this.objectMapper = objectMapper;
    }

    public void registerBlueprint(UUID blueprintId, String blueprintJson, String streamKey) {
        log.info("Registering blueprint {} for stream {}", blueprintId, streamKey);
        try {
            var root = objectMapper.readTree(blueprintJson);
            var nodes = root.path("nodes");
            var connections = root.path("connections");

            var streamRun = new StreamRun(streamKey, "BLUEPRINT");
            streamRun = streamRunRepository.save(streamRun);

            var artifacts = new ArrayList<Artifact>();
            for (var node : nodes) {
                var type = node.path("type").asText("CALCULATION");
                var label = node.path("label").asText(type);
                var config = node.path("config");

                var content = objectMapper.createObjectNode();
                content.put("blueprintId", blueprintId.toString());
                content.put("nodeType", type);
                content.put("label", label);
                content.set("config", config);

                var inputPorts = node.path("inputs");
                var inputSummary = new StringBuilder();
                for (var port : inputPorts) {
                    var portId = port.path("id").asText();
                    var connected = false;
                    for (var conn : connections) {
                        if (conn.path("targetPortId").asText().equals(portId)) {
                            connected = true;
                            var sourceNodeId = conn.path("sourceNodeId").asText();
                            inputSummary.append("<-").append(sourceNodeId).append(" ");
                        }
                    }
                    content.put("input_" + portId, connected ? "connected: " + inputSummary.toString().trim() : "disconnected");
                }

                var outputPorts = node.path("outputs");
                for (var port : outputPorts) {
                    var portId = port.path("id").asText();
                    var connected = false;
                    for (var conn : connections) {
                        if (conn.path("sourcePortId").asText().equals(portId)) {
                            connected = true;
                            break;
                        }
                    }
                    content.put("output_" + portId, connected ? "connected" : "disconnected");
                }

                artifacts.add(new Artifact(
                    "blueprint_" + type.toLowerCase(),
                    objectMapper.writeValueAsString(content),
                    "blueprint/" + blueprintId + "/" + node.path("id").asText(),
                    0.9,
                    streamRun
                ));
            }

            artifactRepository.saveAll(artifacts);
            log.info("Registered {} blueprint nodes as artifacts for run {}", artifacts.size(), streamRun.getId());
        } catch (Exception e) {
            log.error("Failed to register blueprint {}", blueprintId, e);
        }
    }
}
