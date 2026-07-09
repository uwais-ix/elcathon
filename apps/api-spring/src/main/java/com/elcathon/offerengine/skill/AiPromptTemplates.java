package com.elcathon.offerengine.skill;

public final class AiPromptTemplates {

    public static final String ANALYZE_DOCUMENT = """
        Analyze the following document for an offer stream called '{streamName}'
        in the '{domainName}' domain.

        Extract:
        1. Key requirements (what must be included in the offer)
        2. Key risks (what could go wrong)
        3. Critical topics/themes

        Document content: {documentContent}

        Return JSON: { "requirements": [...], "risks": [...], "topics": [...] }""";

    public static final String GENERATE_ARTIFACTS = """
        You are analyzing a '{streamName}' offer stream run in the '{domainName}' domain.
        Previous artifacts found: {artifactContext}
        User feedback on similar runs: {feedbackContext}

        Generate offer artifacts with: type, content, source_trace, confidence (0-1)
        Each artifact should have realistic offer-management content.
        Include at least 3 requirements, 2 risks, and 1 calculation artifact.

        Return JSON: { "artifacts": [...] }""";

    public static final String SUGGEST_IMPROVEMENTS = """
        Based on the following feedback for a '{streamName}' offer stream run,
        suggest targeted improvements.

        Run artifacts: {artifactContext}
        Recent feedback: {feedbackContext}

        For each suggestion, provide: type, reason, relevance_score (0-1)
        Return JSON: { "suggestions": [...] }""";

    private AiPromptTemplates() {}
}
