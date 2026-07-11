package com.elcathon.offerengine.v1.testsupport;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.stereotype.Component;

@Component
public final class ExecutionControl {
    private final Map<String, AtomicInteger> counters = new ConcurrentHashMap<>();
    private final Map<String, Fault> faults = new ConcurrentHashMap<>();
    private final Map<String, CountDownLatch> barriers = new ConcurrentHashMap<>();

    public void checkpoint(String operation) {
        counters.computeIfAbsent(operation, ignored -> new AtomicInteger()).incrementAndGet();
        CountDownLatch barrier = barriers.get(operation);
        if (barrier != null) {
            try {
                if (!barrier.await(Duration.ofSeconds(30).toMillis(), TimeUnit.MILLISECONDS)) {
                    throw new IllegalStateException("Timed out waiting for test barrier " + operation);
                }
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException("Interrupted at test barrier " + operation, exception);
            }
        }
        Fault fault = faults.get(operation);
        if (fault != null && fault.remaining().getAndDecrement() > 0) {
            throw new ControlledFaultException(fault.code(), operation);
        }
        if (fault != null && fault.remaining().get() <= 0) {
            faults.remove(operation, fault);
        }
    }

    public void failNext(String operation, int times, String code) {
        faults.put(operation, new Fault(new AtomicInteger(Math.max(1, times)), code));
    }

    public void block(String operation) {
        barriers.put(operation, new CountDownLatch(1));
    }

    public void release(String operation) {
        CountDownLatch barrier = barriers.remove(operation);
        if (barrier != null) {
            barrier.countDown();
        }
    }

    public Map<String, Integer> counters() {
        Map<String, Integer> snapshot = new LinkedHashMap<>();
        counters.entrySet().stream().sorted(Map.Entry.comparingByKey())
            .forEach(entry -> snapshot.put(entry.getKey(), entry.getValue().get()));
        return snapshot;
    }

    public Map<String, Object> state() {
        return Map.of("counters", counters(), "faults", faults.keySet().stream().sorted().toList(),
            "barriers", barriers.keySet().stream().sorted().toList());
    }

    public void reset() {
        barriers.values().forEach(CountDownLatch::countDown);
        barriers.clear();
        faults.clear();
        counters.clear();
    }

    private record Fault(AtomicInteger remaining, String code) {
    }

    public static final class ControlledFaultException extends RuntimeException {
        private final String code;

        ControlledFaultException(String code, String operation) {
            super("Controlled fault " + code + " at " + operation);
            this.code = code;
        }

        public String code() {
            return code;
        }
    }
}
