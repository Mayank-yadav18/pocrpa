package com.pocrpa.attendance;

import com.pocrpa.attendance.AttendanceDtos.*;
import com.pocrpa.audit.AuditService;
import com.pocrpa.common.ApiException;
import com.pocrpa.leave.LeaveService;
import com.pocrpa.security.AuthUser;
import com.pocrpa.user.User;
import com.pocrpa.user.UserRepository;
import com.pocrpa.user.UserService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Hourly activity log.
 * Rules: no future dates, nothing older than 60 days, end after start, no overlapping entries on a day.
 * Productive time = WORK + MEETING + TRAINING (BREAK is recorded but not counted).
 */
@Service
@Transactional
public class AttendanceService {

    private static final double HOURS_PER_DAY = 8.0;
    private static final int EDIT_WINDOW_DAYS = 60;

    private final AttendanceRepository repo;
    private final UserRepository userRepo;
    private final UserService users;
    private final LeaveService leave;
    private final AuditService audit;

    public AttendanceService(AttendanceRepository repo, UserRepository userRepo, UserService users,
                             LeaveService leave, AuditService audit) {
        this.repo = repo;
        this.userRepo = userRepo;
        this.users = users;
        this.leave = leave;
        this.audit = audit;
    }

    // ---------------- my entries / viewing others -----------------------

    @Transactional(readOnly = true)
    public List<EntryDto> list(AuthUser me, Long userId, LocalDate from, LocalDate to) {
        checkRange(from, to);
        Long target = userId == null ? me.id() : userId;
        if (!target.equals(me.id())) users.requireCanView(me, target);
        return repo.findByUserIdAndWorkDateBetweenOrderByWorkDateAscStartTimeAsc(target, from, to)
                .stream().map(this::toDto).toList();
    }

    public EntryDto create(AuthUser me, EntryRequest r) {
        validate(me.id(), r, null);
        AttendanceEntry e = new AttendanceEntry();
        e.setUserId(me.id());
        apply(e, r);
        repo.save(e);
        audit.log("ATTENDANCE_ADDED", "AttendanceEntry", e.getId(), r.workDate() + " " + r.startTime() + "-" + r.endTime() + " " + r.activityType());
        return toDto(e);
    }

    public EntryDto update(AuthUser me, Long id, EntryRequest r) {
        AttendanceEntry e = findOwn(me, id);
        validate(me.id(), r, id);
        apply(e, r);
        repo.save(e);
        audit.log("ATTENDANCE_UPDATED", "AttendanceEntry", e.getId(), null);
        return toDto(e);
    }

    public void delete(AuthUser me, Long id) {
        AttendanceEntry e = findOwn(me, id);
        if (e.getWorkDate().isBefore(LocalDate.now().minusDays(EDIT_WINDOW_DAYS))) {
            throw ApiException.badRequest("Entries older than " + EDIT_WINDOW_DAYS + " days cannot be changed");
        }
        repo.delete(e);
        audit.log("ATTENDANCE_DELETED", "AttendanceEntry", id, null);
    }

    @Transactional(readOnly = true)
    public double productiveHours(Long userId, LocalDate from, LocalDate to) {
        return repo.findByUserIdAndWorkDateBetweenOrderByWorkDateAscStartTimeAsc(userId, from, to).stream()
                .filter(e -> e.getActivityType() != ActivityType.BREAK).mapToDouble(this::hours).sum();
    }

    // ---------------- team view (leaders) -------------------------------

    @Transactional(readOnly = true)
    public TeamResponse team(AuthUser me, LocalDate from, LocalDate to) {
        checkRange(from, to);
        Set<Long> ids = users.visibleUserIds(me);
        Map<Long, User> people = userRepo.findAllById(ids).stream()
                .filter(u -> "ACTIVE".equals(u.getStatus()))
                .collect(Collectors.toMap(User::getId, u -> u));

        List<AttendanceEntry> entries = repo.findByUserIdInAndWorkDateBetween(people.keySet(), from, to);
        Map<Long, List<AttendanceEntry>> byUser = entries.stream().collect(Collectors.groupingBy(AttendanceEntry::getUserId));

        // Only count days that have already happened, otherwise utilisation is unfairly low mid-period.
        LocalDate effectiveTo = to.isAfter(LocalDate.now()) ? LocalDate.now() : to;
        Map<Long, Integer> workingDays = leave.workingDaysByUser(people.keySet(), from, effectiveTo);

        List<TeamRow> rows = new ArrayList<>();
        double sumProductive = 0, sumExpected = 0;
        for (User u : people.values()) {
            double work = 0, meeting = 0, training = 0, brk = 0;
            for (AttendanceEntry e : byUser.getOrDefault(u.getId(), List.of())) {
                double h = hours(e);
                switch (e.getActivityType()) {
                    case WORK -> work += h;
                    case MEETING -> meeting += h;
                    case TRAINING -> training += h;
                    case BREAK -> brk += h;
                }
            }
            double productive = work + meeting + training;
            double expected = workingDays.getOrDefault(u.getId(), 0) * HOURS_PER_DAY;
            sumProductive += productive;
            sumExpected += expected;
            rows.add(new TeamRow(u.getId(), u.getFullName(), u.getDesignation(),
                    round(work), round(meeting), round(training), round(brk), round(productive), round(expected),
                    percent(productive, expected)));
        }
        rows.sort(Comparator.comparing(TeamRow::fullName, String.CASE_INSENSITIVE_ORDER));

        Map<LocalDate, Double> perDay = new TreeMap<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) perDay.put(d, 0.0);
        entries.stream().filter(e -> e.getActivityType() != ActivityType.BREAK)
                .forEach(e -> perDay.merge(e.getWorkDate(), hours(e), Double::sum));
        List<DayTotal> daily = perDay.entrySet().stream().map(x -> new DayTotal(x.getKey(), round(x.getValue()))).toList();

        return new TeamResponse(from, to, rows, daily, round(sumProductive), round(sumExpected), percent(sumProductive, sumExpected));
    }

    // ---------------- helpers --------------------------------------------

    private AttendanceEntry findOwn(AuthUser me, Long id) {
        AttendanceEntry e = repo.findById(id).orElseThrow(() -> ApiException.notFound("Entry not found"));
        if (!e.getUserId().equals(me.id())) throw ApiException.forbidden("You can only change your own entries");
        return e;
    }

    private void validate(Long userId, EntryRequest r, Long ignoreId) {
        LocalDate today = LocalDate.now();
        if (r.workDate().isAfter(today)) throw ApiException.badRequest("You cannot log time for a future date");
        if (r.workDate().isBefore(today.minusDays(EDIT_WINDOW_DAYS))) {
            throw ApiException.badRequest("Entries older than " + EDIT_WINDOW_DAYS + " days cannot be changed");
        }
        if (!r.endTime().isAfter(r.startTime())) throw ApiException.badRequest("End time must be after start time");
        for (AttendanceEntry o : repo.findByUserIdAndWorkDate(userId, r.workDate())) {
            if (ignoreId != null && o.getId().equals(ignoreId)) continue;
            if (r.startTime().isBefore(o.getEndTime()) && r.endTime().isAfter(o.getStartTime())) {
                throw ApiException.conflict("This overlaps with another entry (" + o.getStartTime() + " - " + o.getEndTime() + ")");
            }
        }
    }

    private void apply(AttendanceEntry e, EntryRequest r) {
        e.setWorkDate(r.workDate());
        e.setStartTime(r.startTime());
        e.setEndTime(r.endTime());
        e.setActivityType(r.activityType());
        e.setWorkMode(r.workMode() == null ? WorkMode.OFFICE : r.workMode());
        e.setRemarks(r.remarks());
    }

    private void checkRange(LocalDate from, LocalDate to) {
        if (to.isBefore(from) || from.plusDays(366).isBefore(to)) throw ApiException.badRequest("Invalid date range");
    }

    private double hours(AttendanceEntry e) {
        return Duration.between(e.getStartTime(), e.getEndTime()).toMinutes() / 60.0;
    }

    private static double round(double v) {
        return Math.round(v * 100.0) / 100.0;
    }

    private static double percent(double part, double whole) {
        return whole <= 0 ? 0 : Math.round(part / whole * 1000.0) / 10.0;
    }

    private EntryDto toDto(AttendanceEntry e) {
        return new EntryDto(e.getId(), e.getUserId(), e.getWorkDate(), e.getStartTime(), e.getEndTime(),
                e.getActivityType(), e.getWorkMode(), e.getRemarks(), round(hours(e)));
    }
}
