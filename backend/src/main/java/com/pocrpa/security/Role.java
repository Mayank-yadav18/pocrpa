package com.pocrpa.security;

/** The five portal roles. Spring Security sees them as ROLE_ADMIN, ROLE_MANAGER, ... */
public enum Role {
    ADMIN,
    DIRECTOR,
    MANAGER,
    LEAD,
    INDIVIDUAL_CONTRIBUTOR;

    /** Roles that can look at other people's data (their reporting line). */
    public boolean isLeadership() {
        return this == ADMIN || this == DIRECTOR || this == MANAGER || this == LEAD;
    }
}
