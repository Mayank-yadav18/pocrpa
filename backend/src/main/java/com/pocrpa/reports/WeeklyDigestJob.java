package com.pocrpa.reports;

import com.pocrpa.notification.NotificationService;
import com.pocrpa.security.AuthUser;
import com.pocrpa.security.Role;
import com.pocrpa.user.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.sql.Date;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Monday 09:00: every leader gets one notification summarising what needs attention in their reporting line. */
@Component
public class WeeklyDigestJob {

    private static final Logger log = LoggerFactory.getLogger(WeeklyDigestJob.class);

    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate named;
    private final UserService users;
    private final NotificationService notifications;

    public WeeklyDigestJob(JdbcTemplate jdbc, NamedParameterJdbcTemplate named, UserService users, NotificationService notifications) {
        this.jdbc = jdbc;
        this.named = named;
        this.users = users;
        this.notifications = notifications;
    }

    @Scheduled(cron = "0 0 9 * * MON")
    public void digest() {
        try {
            List<Map<String, Object>> leaders = jdbc.queryForList(
                    "select id, email, full_name, role from users where status = 'ACTIVE' and role in ('ADMIN','DIRECTOR','MANAGER','LEAD')");
            for (Map<String, Object> l : leaders) {
                AuthUser who = new AuthUser(((Number) l.get("id")).longValue(), (String) l.get("email"), (String) l.get("full_name"), Role.valueOf((String) l.get("role")));
                Set<Long> ids = users.visibleUserIds(who);
                MapSqlParameterSource p = new MapSqlParameterSource("ids", ids).addValue("soon", Date.valueOf(LocalDate.now().plusDays(30)));
                Integer pending = named.queryForObject("select count(*) from leave_requests where user_id in (:ids) and user_id <> " + who.id() + " and status = 'REQUESTED'", p, Integer.class);
                Integer certs = named.queryForObject("select count(*) from certifications where user_id in (:ids) and expiry_date is not null and expiry_date <= :soon", p, Integer.class);
                int a = pending == null ? 0 : pending, c = certs == null ? 0 : certs;
                if (a == 0 && c == 0) continue;
                notifications.notify(who.id(), "Your weekly summary",
                        a + " leave request(s) waiting, " + c + " certification(s) expiring within 30 days or expired.", a > 0 ? "/leave?tab=approvals" : "/certifications");
            }
        } catch (Exception e) {
            log.error("Weekly digest failed", e);
        }
    }
}
