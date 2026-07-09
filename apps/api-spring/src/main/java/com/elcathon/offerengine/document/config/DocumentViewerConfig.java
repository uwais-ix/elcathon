package com.elcathon.offerengine.document.config;

import java.util.List;
import java.util.Map;
import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "app.document-viewer")
@Data
public class DocumentViewerConfig {
    private boolean enabled = true;
    private boolean aiEnabled = true;
    private String aiProvider = "fixture";
    private int maxCellLength = 32767;
    private List<String> supportedTypes = List.of("xlsx", "docx", "pptx");
    private Map<String, Boolean> analysisModes = Map.of(
        "explain", true,
        "improve", true,
        "calculate", true,
        "find_related", true,
        "compare", false
    );
    private int cacheTimeoutSeconds = 300;
    private boolean formulaEvaluationEnabled = true;
}
