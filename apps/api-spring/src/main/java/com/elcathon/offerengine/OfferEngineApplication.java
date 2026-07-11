package com.elcathon.offerengine;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication(scanBasePackages = "com.elcathon.offerengine.v1")
@EnableAsync
public class OfferEngineApplication {

    public static void main(String[] args) {
        SpringApplication.run(OfferEngineApplication.class, args);
    }
}
