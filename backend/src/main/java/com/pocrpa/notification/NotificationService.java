package com.pocrpa.notification;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

/**
 * In-app notifications (the bell icon). Other modules call notify(...); there is no email server,
 * so everything the portal wants to tell a person ends up here.
 */
@Service
@Transactional
public class NotificationService {

    public record NotificationDto(Long id, String title, String message, String link, boolean read, Instant createdAt) { }

    private final JdbcTemplate jdbc;

    public NotificationService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void notify(Long userId, String title, String message, String link) {
        jdbc.update("insert into notifications (user_id, title, message, link) values (?, ?, ?, ?)",
                userId, cut(title, 200), cut(message, 500), cut(link, 200));
    }

    public void notifyAll(Collection<Long> userIds, String title, String message, String link) {
        userIds.forEach(id -> notify(id, title, message, link));
    }

    @Transactional(readOnly = true)
    public List<NotificationDto> latest(Long userId) {
        return jdbc.query("select id, title, message, link, is_read, created_at from notifications where user_id = ? order by created_at desc, id desc limit 30",
                (rs, i) -> new NotificationDto(rs.getLong("id"), rs.getString("title"), rs.getString("message"), rs.getString("link"),
                        rs.getBoolean("is_read"), rs.getTimestamp("created_at").toInstant()), userId);
    }

    @Transactional(readOnly = true)
    public int unread(Long userId) {
        Integer n = jdbc.queryForObject("select count(*) from notifications where user_id = ? and is_read = false", Integer.class, userId);
        return n == null ? 0 : n;
    }

    public void markRead(Long userId, Long id) {
        jdbc.update("update notifications set is_read = true where id = ? and user_id = ?", id, userId);
    }

    public void markAllRead(Long userId) {
        jdbc.update("update notifications set is_read = true where user_id = ? and is_read = false", userId);
    }

    /** Housekeeping: read notifications older than 90 days are removed. */
    public void purgeOld() {
        jdbc.update("delete from notifications where is_read = true and created_at < now() - interval '90 days'");
    }

    private static String cut(String s, int max) {
        return s == null ? null : s.length() <= max ? s : s.substring(0, max - 3) + "...";
    }
}
