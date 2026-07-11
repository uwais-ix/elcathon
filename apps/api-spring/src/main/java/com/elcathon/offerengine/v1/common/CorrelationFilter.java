package com.elcathon.offerengine.v1.common;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.UUID;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public final class CorrelationFilter extends OncePerRequestFilter {
    public static final String ATTRIBUTE = CorrelationFilter.class.getName() + ".id";
    public static final String HEADER = "X-Correlation-Id";

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        UUID correlationId = parseOrCreate(request.getHeader(HEADER));
        request.setAttribute(ATTRIBUTE, correlationId);
        response.setHeader(HEADER, correlationId.toString());
        filterChain.doFilter(request, response);
    }

    private UUID parseOrCreate(String candidate) {
        if (candidate == null || candidate.isBlank()) {
            return UUID.randomUUID();
        }
        try {
            return UUID.fromString(candidate);
        } catch (IllegalArgumentException ignored) {
            return UUID.randomUUID();
        }
    }
}
