package com.pocrpa.events;

import com.pocrpa.audit.AuditService;
import com.pocrpa.common.ApiException;
import com.pocrpa.common.FileStorageService;
import com.pocrpa.events.EventDtos.*;
import com.pocrpa.notification.NotificationService;
import com.pocrpa.security.AuthUser;
import com.pocrpa.security.Role;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;

/**
 * Team events with RSVP. Leaders (Admin, Director, Manager, Lead) create events; everyone can answer GOING / MAYBE / NOT_GOING.
 * Times are stored as exact moments (UTC) and shown in each person's own time zone by the browser.
 */
@Service
@Transactional
public class EventService {

    public static final Set<String> CATEGORIES = Set.of("FRIDAY_FUN", "TECHNICAL_SESSION", "LEARNING", "SPORTS", "CULTURAL", "TEAM_OUTING");
    private static final Set<String> RESPONSES = Set.of("GOING", "MAYBE", "NOT_GOING");

    private static final String SELECT = """
            select e.id, e.title, e.category, e.description, e.location, e.start_at, e.end_at, e.remind_minutes_before,
                   e.created_by, u.full_name as creator, e.poster_file,
                   (select count(*) from event_rsvps r where r.event_id = e.id and r.response = 'GOING') as going,
                   (select count(*) from event_rsvps r where r.event_id = e.id and r.response = 'MAYBE') as maybe,
                   (select r.response from event_rsvps r where r.event_id = e.id and r.user_id = ?) as mine
            from events e left join users u on u.id = e.created_by
            """;

    private final JdbcTemplate jdbc;
    private final NotificationService notifications;
    private final AuditService audit;
    private final FileStorageService storage;

    public EventService(JdbcTemplate jdbc, NotificationService notifications, AuditService audit, FileStorageService storage) {
        this.storage = storage;
        this.jdbc = jdbc;
        this.notifications = notifications;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<EventDto> between(AuthUser me, Instant from, Instant to) {
        if (to.isBefore(from)) throw ApiException.badRequest("The end of the range is before its start");
        if (Duration.between(from, to).toDays() > 400) throw ApiException.badRequest("Please ask for at most a year at a time");
        return jdbc.query(SELECT + " where e.start_at < ? and e.end_at >= ? order by e.start_at",
                (rs, i) -> map(rs), me.id(), java.sql.Timestamp.from(to), java.sql.Timestamp.from(from));
    }

    @Transactional(readOnly = true)
    public List<EventDto> upcoming(AuthUser me, int limit) {
        return jdbc.query(SELECT + " where e.end_at >= now() order by e.start_at limit ?", (rs, i) -> map(rs), me.id(), Math.min(Math.max(limit, 1), 20));
    }

    public EventDto create(AuthUser me, EventBody b) {
        validate(b);
        Long id = jdbc.queryForObject("""
                insert into events (title, category, description, location, start_at, end_at, remind_minutes_before, created_by)
                values (?, ?, ?, ?, ?, ?, ?, ?) returning id
                """, Long.class, b.title().trim(), b.category(), blank(b.description()), blank(b.location()),
                java.sql.Timestamp.from(b.startAt()), java.sql.Timestamp.from(b.endAt()), b.remindMinutesBefore(), me.id());
        audit.log("EVENT_CREATED", "event", id, b.title());
        List<Long> everyone = jdbc.queryForList("select id from users where status = 'ACTIVE' and id <> ?", Long.class, me.id());
        notifications.notifyAll(everyone, "New event: " + b.title().trim(), "Open the Events page to respond.", "/events");
        return one(me, id);
    }

    public EventDto update(AuthUser me, Long id, EventBody b) {
        validate(b);
        requireOwner(me, id);
        jdbc.update("""
                update events set title = ?, category = ?, description = ?, location = ?, start_at = ?, end_at = ?, remind_minutes_before = ? where id = ?
                """, b.title().trim(), b.category(), blank(b.description()), blank(b.location()),
                java.sql.Timestamp.from(b.startAt()), java.sql.Timestamp.from(b.endAt()), b.remindMinutesBefore(), id);
        // if the time moved, people should be reminded again
        jdbc.update("update event_rsvps set reminded = false where event_id = ?", id);
        List<Long> going = jdbc.queryForList("select user_id from event_rsvps where event_id = ? and response in ('GOING','MAYBE')", Long.class, id);
        notifications.notifyAll(going, "Event updated: " + b.title().trim(), "Please check the new time and place.", "/events");
        audit.log("EVENT_UPDATED", "event", id, b.title());
        return one(me, id);
    }

    /** Poster = one picture per event, shown on the calendar and the event page. Organiser or admin only. */
    public EventDto setPoster(AuthUser me, Long id, MultipartFile file) {
        requireOwner(me, id);
        String stored = storage.save("posters", file, FileStorageService.IMAGES);
        String old = jdbc.queryForObject("select poster_file from events where id = ?", String.class, id);
        jdbc.update("update events set poster_file = ? where id = ?", stored, id);
        storage.deleteQuietly("posters", old);
        audit.log("EVENT_POSTER_SET", "event", id, null);
        return one(me, id);
    }

    public EventDto removePoster(AuthUser me, Long id) {
        requireOwner(me, id);
        String old = jdbc.queryForObject("select poster_file from events where id = ?", String.class, id);
        jdbc.update("update events set poster_file = null where id = ?", id);
        storage.deleteQuietly("posters", old);
        return one(me, id);
    }

    public void delete(AuthUser me, Long id) {
        requireOwner(me, id);
        storage.deleteQuietly("posters", jdbc.queryForObject("select poster_file from events where id = ?", String.class, id));
        String title = jdbc.queryForObject("select title from events where id = ?", String.class, id);
        List<Long> going = jdbc.queryForList("select user_id from event_rsvps where event_id = ? and response in ('GOING','MAYBE')", Long.class, id);
        jdbc.update("delete from events where id = ?", id);
        notifications.notifyAll(going, "Event cancelled: " + title, null, "/events");
        audit.log("EVENT_DELETED", "event", id, title);
    }

    public EventDto rsvp(AuthUser me, Long id, RsvpBody b) {
        if (!RESPONSES.contains(b.response())) throw ApiException.badRequest("Response must be GOING, MAYBE or NOT_GOING");
        one(me, id);
        jdbc.update("""
                insert into event_rsvps (event_id, user_id, response, reminded) values (?, ?, ?, false)
                on conflict (event_id, user_id) do update set response = excluded.response, reminded = false
                """, id, me.id(), b.response());
        return one(me, id);
    }

    @Transactional(readOnly = true)
    public List<AttendeeDto> attendees(Long id) {
        return jdbc.query("""
                select r.user_id, u.full_name, r.response from event_rsvps r join users u on u.id = r.user_id
                where r.event_id = ? order by r.response, u.full_name
                """, (rs, i) -> new AttendeeDto(rs.getLong(1), rs.getString(2), rs.getString(3)), id);
    }

    /** Called every few minutes by EventReminderJob: tells GOING/MAYBE people that an event is about to start (once). */
    public int sendDueReminders() {
        List<java.util.Map<String, Object>> due = jdbc.queryForList("""
                select r.id as rsvp_id, r.user_id, e.title, e.start_at
                from event_rsvps r join events e on e.id = r.event_id
                where r.reminded = false and r.response in ('GOING','MAYBE')
                  and e.start_at > now() and e.start_at <= now() + (e.remind_minutes_before * interval '1 minute')
                """);
        for (java.util.Map<String, Object> row : due) {
            Instant start = ((java.sql.Timestamp) row.get("start_at")).toInstant();
            long mins = Math.max(1, Duration.between(Instant.now(), start).toMinutes());
            String when = mins >= 120 ? "in about " + (mins / 60) + " hours" : mins >= 60 ? "in about an hour" : "in " + mins + " minutes";
            notifications.notify(((Number) row.get("user_id")).longValue(), "Reminder: " + row.get("title"), "Starts " + when + ".", "/events");
            jdbc.update("update event_rsvps set reminded = true where id = ?", ((Number) row.get("rsvp_id")).longValue());
        }
        return due.size();
    }

    // ---------------- helpers ----------------

    private EventDto one(AuthUser me, Long id) {
        List<EventDto> l = jdbc.query(SELECT + " where e.id = ?", (rs, i) -> map(rs), me.id(), id);
        if (l.isEmpty()) throw ApiException.notFound("Event not found");
        return l.get(0);
    }

    private void requireOwner(AuthUser me, Long id) {
        Long owner = jdbc.query("select created_by from events where id = ?", rs -> rs.next() ? rs.getLong(1) : null, id);
        boolean exists = jdbc.queryForObject("select count(*) from events where id = ?", Integer.class, id) > 0;
        if (!exists) throw ApiException.notFound("Event not found");
        if (me.role() != Role.ADMIN && !me.id().equals(owner)) throw ApiException.forbidden("Only the organiser or an admin can change this event");
    }

    private static void validate(EventBody b) {
        if (!CATEGORIES.contains(b.category())) throw ApiException.badRequest("Unknown event category");
        if (b.endAt().isBefore(b.startAt())) throw ApiException.badRequest("The event cannot end before it starts");
        if (Duration.between(b.startAt(), b.endAt()).toDays() > 14) throw ApiException.badRequest("An event can last at most 14 days");
    }

    private static EventDto map(java.sql.ResultSet rs) throws java.sql.SQLException {
        long creator = rs.getLong("created_by");
        Long createdBy = rs.wasNull() ? null : creator;
        return new EventDto(rs.getLong("id"), rs.getString("title"), rs.getString("category"), rs.getString("description"), rs.getString("location"),
                rs.getTimestamp("start_at").toInstant(), rs.getTimestamp("end_at").toInstant(), rs.getInt("remind_minutes_before"),
                createdBy, rs.getString("creator"), rs.getInt("going"), rs.getInt("maybe"), rs.getString("mine"),
                rs.getString("poster_file") == null ? null : "/api/public/event-posters/" + rs.getString("poster_file"));
    }

    private static String blank(String s) { return s == null || s.isBlank() ? null : s.trim(); }
}
