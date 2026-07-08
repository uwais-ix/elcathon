package com.elcathon.offerengine.domain.model;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class DomainTest {

    @Test
    void constructor_shouldSetFieldsCorrectly() {
        var domain = new Domain("light", "Light", "Light offer domain");

        assertThat(domain.getKey()).isEqualTo("light");
        assertThat(domain.getName()).isEqualTo("Light");
        assertThat(domain.getDescription()).isEqualTo("Light offer domain");
    }

    @Test
    void setters_shouldUpdateFields() {
        var domain = new Domain();
        domain.setKey("strategic_normal");
        domain.setName("Strategic Normal");
        domain.setDescription("Strategic normal offer domain");

        assertThat(domain.getKey()).isEqualTo("strategic_normal");
        assertThat(domain.getName()).isEqualTo("Strategic Normal");
        assertThat(domain.getDescription()).isEqualTo("Strategic normal offer domain");
    }

    @Test
    void defaultConstructor_shouldCreateEmptyInstance() {
        var domain = new Domain();

        assertThat(domain.getId()).isNull();
        assertThat(domain.getKey()).isNull();
        assertThat(domain.getName()).isNull();
        assertThat(domain.getDescription()).isNull();
    }
}
