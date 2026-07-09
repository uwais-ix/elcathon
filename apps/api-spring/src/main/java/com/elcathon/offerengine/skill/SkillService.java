package com.elcathon.offerengine.skill;

import com.elcathon.offerengine.run.model.StreamRun;

public interface SkillService {
    void generateArtifacts(StreamRun run);
    String analyzeDocument(String content, String streamKey);
}
