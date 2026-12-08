package com.procurement.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory failed-login throttling per account email. Suitable for a single instance;
 * use a shared store (Redis / database) when running multiple instances.
 */
@Service
public class LoginAttemptService {
    private record Entry(int failures, Instant lockedUntil) {}

    private final ConcurrentHashMap<String, Entry> entries = new ConcurrentHashMap<>();
    private final int maxFailures;
    private final Duration lockout;

    public LoginAttemptService(@Value("${app.security.max-failed-attempts:5}") int maxFailures,
                               @Value("${app.security.lockout-minutes:15}") long lockoutMinutes) {
        this.maxFailures = maxFailures;
        this.lockout = Duration.ofMinutes(lockoutMinutes);
    }

    public boolean isBlocked(String key) {
        Entry e = entries.get(key);
        if (e == null || e.lockedUntil() == null) return false;
        if (Instant.now().isAfter(e.lockedUntil())) {
            entries.remove(key);
            return false;
        }
        return true;
    }

    public void recordFailure(String key) {
        entries.merge(key, new Entry(1, null), (old, ignored) -> {
            int n = old.failures() + 1;
            return n >= maxFailures ? new Entry(n, Instant.now().plus(lockout)) : new Entry(n, null);
        });
        if (maxFailures <= 1) {
            entries.put(key, new Entry(1, Instant.now().plus(lockout)));
        }
    }

    public void recordSuccess(String key) {
        entries.remove(key);
    }
}
