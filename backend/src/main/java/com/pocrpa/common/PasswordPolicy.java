package com.pocrpa.common;

/** One place that defines what a valid password looks like. */
public final class PasswordPolicy {

    private PasswordPolicy() { }

    public static final String RULE = "Password must be 8+ characters with upper-case, lower-case and a number";

    public static void check(String password) {
        boolean ok = password != null && password.length() >= 8 && password.length() <= 72
                && password.chars().anyMatch(Character::isUpperCase)
                && password.chars().anyMatch(Character::isLowerCase)
                && password.chars().anyMatch(Character::isDigit);
        if (!ok) throw ApiException.badRequest(RULE);
    }
}
