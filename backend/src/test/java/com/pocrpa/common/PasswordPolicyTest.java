package com.pocrpa.common;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PasswordPolicyTest {

    @Test
    void acceptsStrongPassword() {
        assertDoesNotThrow(() -> PasswordPolicy.check("Admin@12345"));
    }

    @Test
    void rejectsWeakPasswords() {
        for (String bad : new String[]{null, "", "short1A", "alllowercase1", "ALLUPPERCASE1", "NoDigitsHere", "a".repeat(80) + "A1"}) {
            assertThrows(ApiException.class, () -> PasswordPolicy.check(bad), "should reject: " + bad);
        }
    }
}
