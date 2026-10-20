package com.pocrpa;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@ConfigurationPropertiesScan
@EnableScheduling          // used by the reminder / report jobs added in later steps
public class PocrpaApplication {
    public static void main(String[] args) {
        SpringApplication.run(PocrpaApplication.class, args);
    }
}
