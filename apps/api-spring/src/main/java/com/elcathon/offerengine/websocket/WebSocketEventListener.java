package com.elcathon.offerengine.websocket;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

@Component
@Slf4j
public class WebSocketEventListener {

    private final AtomicInteger activeSessionCount = new AtomicInteger(0);
    private final Map<String, String> activeSessions = new ConcurrentHashMap<>();

    private final DashboardWebSocketHandler dashboardHandler;

    public WebSocketEventListener(DashboardWebSocketHandler dashboardHandler) {
        this.dashboardHandler = dashboardHandler;
    }

    @EventListener
    public void handleConnect(SessionConnectedEvent event) {
        int count = activeSessionCount.incrementAndGet();
        dashboardHandler.incrementActiveUsers();
        log.info("WebSocket connected — active sessions: {}", count);
    }

    @EventListener
    public void handleDisconnect(SessionDisconnectEvent event) {
        int count = activeSessionCount.updateAndGet(v -> Math.max(0, v - 1));
        dashboardHandler.decrementActiveUsers();
        log.info("WebSocket disconnected — active sessions: {}", count);
    }

    public int getActiveSessionCount() {
        return activeSessionCount.get();
    }

    public Map<String, String> getActiveSessions() {
        return Map.copyOf(activeSessions);
    }
}
