package com.pocrpa.birthday;

import com.pocrpa.notification.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.List;

/** Every morning at 08:00: tell the whole team whose birthday it is today. */
@Component
public class BirthdayJob {

    private static final Logger log = LoggerFactory.getLogger(BirthdayJob.class);

    private final JdbcTemplate jdbc;
    private final NotificationService notifications;
    private final BirthdayService birthdays;

    public BirthdayJob(JdbcTemplate jdbc, NotificationService notifications, BirthdayService birthdays) {
        this.jdbc = jdbc;
        this.notifications = notifications;
        this.birthdays = birthdays;
    }

    @Scheduled(cron = "0 0 8 * * *")
    public void announce() {
        try {
            LocalDate t = LocalDate.now();
            // people born on 29 Feb celebrate on 28 Feb in non-leap years
            boolean feb28 = t.getMonthValue() == 2 && t.getDayOfMonth() == 28 && !t.isLeapYear();
            // includes names from the admin birthday list, not only people who set their own birthday
            for (BirthdayService.BirthdayDto b : birthdays.all()) {
                boolean today = (b.month() == t.getMonthValue() && b.day() == t.getDayOfMonth()) || (feb28 && b.month() == 2 && b.day() == 29);
                if (!today) continue;
                long exclude = b.userId() == null ? -1 : b.userId();
                List<Long> others = jdbc.queryForList("select id from users where status = 'ACTIVE' and id <> ?", Long.class, exclude);
                notifications.notifyAll(others, "Birthday today: " + b.fullName(), "Don't forget to wish them!", "/events");
            }
        } catch (Exception e) {
            log.error("Birthday announcement failed", e);
        }
    }
}
