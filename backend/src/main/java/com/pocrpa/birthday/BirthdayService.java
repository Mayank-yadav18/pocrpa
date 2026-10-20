package com.pocrpa.birthday;

import com.pocrpa.audit.AuditService;
import com.pocrpa.common.ApiException;
import com.pocrpa.security.AuthUser;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Month;
import java.util.*;

/**
 * Birthdays are day + month only (no year). Everyone can see the team's birthdays.
 * Two sources: people add their own in My Profile, and an admin keeps a name list (team_birthdays) for people
 * who do not have an account yet. A person's own birthday always wins over the list entry with the same name.
 */
@Service
public class BirthdayService {

    public record BirthdayDto(Long userId, String fullName, String designation, String teamName, String photoUrl, int month, int day) { }
    public record MyBirthday(Integer month, Integer day) { }
    public record BirthdayBody(int month, int day) { }
    public record ListEntry(Long id, String fullName, int month, int day) { }
    public record ListEntryBody(String fullName, int month, int day) { }

    private record U(long id, String name, String designation, String team, String photo, Integer month, Integer day) { }

    private final JdbcTemplate jdbc;
    private final AuditService audit;

    public BirthdayService(JdbcTemplate jdbc, AuditService audit) {
        this.jdbc = jdbc;
        this.audit = audit;
    }

    private static String photoUrl(String file) { return file == null ? null : "/api/public/photos/" + file; }
    private static String norm(String s) { return s == null ? "" : s.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT); }

    @Transactional(readOnly = true)
    public List<BirthdayDto> all() {
        List<U> users = jdbc.query("""
                select u.id, u.full_name, u.designation, t.name, u.photo_file, u.birth_month, u.birth_day
                from users u left join teams t on t.id = u.team_id where u.status = 'ACTIVE'
                """, (rs, i) -> new U(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5),
                (Integer) rs.getObject(6), (Integer) rs.getObject(7)));

        List<BirthdayDto> out = new ArrayList<>();
        for (U u : users) {
            if (u.month() != null && u.day() != null) out.add(new BirthdayDto(u.id(), u.name(), u.designation(), u.team(), photoUrl(u.photo()), u.month(), u.day()));
        }

        for (ListEntry e : listEntries()) {
            U match = matchUser(e.fullName(), users);
            if (match != null && match.month() != null) continue;   // their own birthday is already in the list
            if (match != null) out.add(new BirthdayDto(match.id(), match.name(), match.designation(), match.team(), photoUrl(match.photo()), e.month(), e.day()));
            else out.add(new BirthdayDto(-e.id(), e.fullName(), null, null, null, e.month(), e.day()));   // negative id = list entry without an account
        }
        out.sort(Comparator.comparingInt(BirthdayDto::month).thenComparingInt(BirthdayDto::day).thenComparing(BirthdayDto::fullName, String.CASE_INSENSITIVE_ORDER));
        return out;
    }

    /** Same full name, or a one-word list name (e.g. "Ram") that is the first name of exactly one person. */
    private static U matchUser(String listName, List<U> users) {
        String n = norm(listName);
        for (U u : users) if (norm(u.name()).equals(n)) return u;
        if (!n.contains(" ")) {
            List<U> firsts = users.stream().filter(u -> norm(u.name()).startsWith(n + " ")).toList();
            if (firsts.size() == 1) return firsts.get(0);
        }
        return null;
    }

    // ---------------- my own birthday ----------------

    public MyBirthday mine(AuthUser me) {
        return jdbc.query("select birth_month, birth_day from users where id = ?",
                rs -> rs.next() ? new MyBirthday((Integer) rs.getObject(1), (Integer) rs.getObject(2)) : new MyBirthday(null, null), me.id());
    }

    public MyBirthday set(AuthUser me, BirthdayBody b) {
        check(b.month(), b.day());
        jdbc.update("update users set birth_month = ?, birth_day = ? where id = ?", b.month(), b.day(), me.id());
        return mine(me);
    }

    public void clear(AuthUser me) {
        jdbc.update("update users set birth_month = null, birth_day = null where id = ?", me.id());
    }

    // ---------------- admin: the name list ----------------

    @Transactional(readOnly = true)
    public List<ListEntry> listEntries() {
        return jdbc.query("select id, full_name, birth_month, birth_day from team_birthdays order by birth_month, birth_day, full_name",
                (rs, i) -> new ListEntry(rs.getLong(1), rs.getString(2), rs.getInt(3), rs.getInt(4)));
    }

    @Transactional
    public ListEntry addEntry(ListEntryBody b) {
        if (b.fullName() == null || b.fullName().isBlank()) throw ApiException.badRequest("Name is required");
        if (b.fullName().trim().length() > 150) throw ApiException.badRequest("Name is too long");
        check(b.month(), b.day());
        Integer dup = jdbc.queryForObject("select count(*) from team_birthdays where lower(full_name) = lower(?)", Integer.class, b.fullName().trim());
        if (dup != null && dup > 0) throw ApiException.conflict("This name is already in the list");
        Long id = jdbc.queryForObject("insert into team_birthdays (full_name, birth_month, birth_day) values (?, ?, ?) returning id",
                Long.class, b.fullName().trim(), b.month(), b.day());
        audit.log("BIRTHDAY_LIST_ADDED", "birthday", id, b.fullName().trim());
        return new ListEntry(id, b.fullName().trim(), b.month(), b.day());
    }

    @Transactional
    public void deleteEntry(Long id) {
        int n = jdbc.update("delete from team_birthdays where id = ?", id);
        if (n == 0) throw ApiException.notFound("Entry not found");
        audit.log("BIRTHDAY_LIST_REMOVED", "birthday", id, null);
    }

    private static void check(int month, int day) {
        if (month < 1 || month > 12) throw ApiException.badRequest("Month must be 1 to 12");
        if (day < 1 || day > Month.of(month).length(true)) throw ApiException.badRequest("That day does not exist in this month");
    }
}
