package com.pocrpa.certification;

import com.pocrpa.notification.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.sql.Date;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Every morning at 08:00: tells people whose certification expires in exactly 60, 30 or 7 days, or today. */
@Component
public class CertificationReminderJob {

    private static final Logger log = LoggerFactory.getLogger(CertificationReminderJob.class);
    private static final int[] DAYS_BEFORE = {60, 30, 7, 0};

    private final JdbcTemplate jdbc;
    private final NotificationService notifications;

    public CertificationReminderJob(JdbcTemplate jdbc, NotificationService notifications) {
        this.jdbc = jdbc;
        this.notifications = notifications;
    }

    @Scheduled(cron = "0 0 8 * * *")
    public void remind() {
        try {
            int sent = 0;
            for (int d : DAYS_BEFORE) {
                List<Map<String, Object>> rows = jdbc.queryForList("select user_id, name from certifications where expiry_date = ?",
                        Date.valueOf(LocalDate.now().plusDays(d)));
                for (Map<String, Object> r : rows) {
                    String when = d == 0 ? "expires today" : "expires in " + d + " days";
                    notifications.notify(((Number) r.get("user_id")).longValue(), "Certification " + when, String.valueOf(r.get("name")), "/certifications");
                    sent++;
                }
            }
            if (sent > 0) log.info("Sent {} certification expiry reminder(s)", sent);
        } catch (Exception e) {
            log.error("Certification reminder job failed", e);
        }
    }
}
