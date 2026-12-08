package com.procurement.security;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class LoginAttemptServiceTest {

    @Test
    @DisplayName("Lockout activates when failed attempts reach threshold, and resets on success")
    void testLockoutBehavior() {
        LoginAttemptService service = new LoginAttemptService(3, 15);
        String testUser = "user@test.local";

        assertThat(service.isBlocked(testUser)).isFalse();

        service.recordFailure(testUser);
        assertThat(service.isBlocked(testUser)).isFalse();

        service.recordFailure(testUser);
        assertThat(service.isBlocked(testUser)).isFalse();

        // 3rd failure reaches maxFailures (3)
        service.recordFailure(testUser);
        assertThat(service.isBlocked(testUser)).isTrue();

        // Success clears the counter
        service.recordSuccess(testUser);
        assertThat(service.isBlocked(testUser)).isFalse();
    }
}
