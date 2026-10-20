package com.pocrpa.security;

/** The logged-in user as seen by controllers: use @AuthenticationPrincipal AuthUser me. */
public record AuthUser(Long id, String email, String fullName, Role role) {
}
