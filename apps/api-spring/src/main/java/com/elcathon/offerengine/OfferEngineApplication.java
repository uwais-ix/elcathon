package com.elcathon.offerengine;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.orm.jpa.HibernateJpaAutoConfiguration;
import org.springframework.boot.autoconfigure.data.jpa.JpaRepositoriesAutoConfiguration;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication(scanBasePackages = "com.elcathon.offerengine.v1", exclude = {
    HibernateJpaAutoConfiguration.class, JpaRepositoriesAutoConfiguration.class
})
@EnableAsync
public class OfferEngineApplication {

    public static void main(String[] args) {
        SpringApplication.run(OfferEngineApplication.class, args);
    }
}
