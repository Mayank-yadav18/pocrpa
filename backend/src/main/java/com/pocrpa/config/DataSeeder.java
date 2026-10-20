package com.pocrpa.config;

import com.pocrpa.security.Role;
import com.pocrpa.user.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Runs once at start-up.
 *  1. If the database has no users, create the first ADMIN from the ADMIN_* settings.
 *  2. If SEED_DEMO_DATA=true (dev only!), also create a small demo org so every role can be tried.
 */
@Component
public class DataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
    private static final String DEMO_PASSWORD = "Demo@12345";

    private final UserRepository users;
    private final TeamRepository teams;
    private final PasswordEncoder encoder;
    private final AppProperties props;

    public DataSeeder(UserRepository users, TeamRepository teams, PasswordEncoder encoder, AppProperties props) {
        this.users = users;
        this.teams = teams;
        this.encoder = encoder;
        this.props = props;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Team team = teams.findByNameIgnoreCase("Automation CoE").orElseGet(() -> {
            Team t = new Team();
            t.setName("Automation CoE");
            t.setDescription("Automation / RPA Centre of Excellence");
            return teams.save(t);
        });

        if (users.count() == 0) {
            var s = props.getSeed();
            User admin = newUser(s.getAdminEmployeeId(), s.getAdminName(), s.getAdminEmail(), s.getAdminPassword(),
                    Role.ADMIN, "Portal Administrator", team.getId(), null);
            log.warn("Created first admin account: {} (change this password after first login!)", admin.getEmail());
        }

        if (props.getSeed().isDemoData() && !users.existsByEmailIgnoreCase("director@pocrpa.local")) {
            User director = newUser("DEMO001", "Diana Director", "director@pocrpa.local", DEMO_PASSWORD, Role.DIRECTOR, "Director - Automation", team.getId(), null);
            User manager  = newUser("DEMO002", "Manoj Manager", "manager@pocrpa.local", DEMO_PASSWORD, Role.MANAGER, "Delivery Manager", team.getId(), director.getId());
            User lead     = newUser("DEMO003", "Leena Lead", "lead@pocrpa.local", DEMO_PASSWORD, Role.LEAD, "RPA Tech Lead", team.getId(), manager.getId());
            newUser("DEMO004", "Ishaan Developer", "ic1@pocrpa.local", DEMO_PASSWORD, Role.INDIVIDUAL_CONTRIBUTOR, "RPA Developer", team.getId(), lead.getId());
            newUser("DEMO005", "Isha Analyst", "ic2@pocrpa.local", DEMO_PASSWORD, Role.INDIVIDUAL_CONTRIBUTOR, "Automation Analyst", team.getId(), lead.getId());
            log.warn("Demo users created (password {}). Turn SEED_DEMO_DATA off for real use.", DEMO_PASSWORD);
        }
    }

    private User newUser(String empId, String name, String email, String password, Role role,
                         String designation, Long teamId, Long managerId) {
        User u = new User();
        u.setEmployeeId(empId);
        u.setFullName(name);
        u.setEmail(email.toLowerCase());
        u.setPasswordHash(encoder.encode(password));
        u.setRole(role);
        u.setDesignation(designation);
        u.setTeamId(teamId);
        u.setManagerId(managerId);
        return users.save(u);
    }
}
