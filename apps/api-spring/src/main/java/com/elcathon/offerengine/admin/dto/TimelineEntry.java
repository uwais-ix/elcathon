package com.elcathon.offerengine.admin.dto;

public record TimelineEntry(String date, long runsCreated, long artifactsGenerated, long feedbackSubmitted) {}
