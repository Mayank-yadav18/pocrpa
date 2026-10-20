package com.pocrpa.events;

import com.pocrpa.notification.NotificationService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Background jobs (Spring scheduler, enabled in PocrpaApplication). To change how often they run, edit the numbers below. */
@Component
public class EventReminderJob {

    private static final Logger log = LoggerFactory.getLogger(EventReminderJob.class);

    private final EventService events;
    private final NotificationService notifications;

    public EventReminderJob(EventService events, NotificationService notifications) {
        this.events = events;
        this.notifications = notifications;
    }

    /** Every 5 minutes: remind people about events that are about to start. */
    @Scheduled(fixedDelay = 300_000, initialDelay = 60_000)
    public void eventReminders() {
        try {
            int n = events.sendDueReminders();
            if (n > 0) log.info("Sent {} event reminder(s)", n);
        } catch (Exception e) {
            log.error("Event reminder job failed", e);
        }
    }

    /** Every night at 02:30: tidy old read notifications. */
    @Scheduled(cron = "0 30 2 * * *")
    public void cleanup() {
        try { notifications.purgeOld(); } catch (Exception e) { log.error("Notification cleanup failed", e); }
    }
}
