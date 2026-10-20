package com.pocrpa.security;

import com.pocrpa.config.AppProperties;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {

    private static JwtService service(String secret, long minutes) {
        AppProperties p = new AppProperties();
        p.getJwt().setSecret(secret);
        p.getJwt().setExpiryMinutes(minutes);
        return new JwtService(p);
    }

    private static final String SECRET = "unit-test-secret-unit-test-secret-1234567890";

    @Test
    void tokenRoundTripsUserId() {
        JwtService jwt = service(SECRET, 60);
        String token = jwt.createToken(42L, "a@b.com", Role.MANAGER);
        assertEquals(42L, jwt.parseUserId(token).orElseThrow());
    }

    @Test
    void tamperedOrForeignTokenIsRejected() {
        JwtService jwt = service(SECRET, 60);
        String token = jwt.createToken(1L, "a@b.com", Role.ADMIN);
        assertTrue(jwt.parseUserId(token + "x").isEmpty());
        assertTrue(service("another-secret-another-secret-another-123456", 60).parseUserId(token).isEmpty());
        assertTrue(jwt.parseUserId("garbage").isEmpty());
    }

    @Test
    void expiredTokenIsRejected() {
        JwtService jwt = service(SECRET, -1);
        assertTrue(jwt.parseUserId(jwt.createToken(1L, "a@b.com", Role.LEAD)).isEmpty());
    }

    @Test
    void shortSecretRefusesToStart() {
        assertThrows(IllegalStateException.class, () -> service("too-short", 60));
    }
}
