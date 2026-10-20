package com.pocrpa.leave;

import com.pocrpa.audit.AuditService;
import com.pocrpa.notification.NotificationService;
import com.pocrpa.common.ApiException;
import com.pocrpa.leave.LeaveDtos.*;
import com.pocrpa.security.AuthUser;
import com.pocrpa.security.Role;
import com.pocrpa.user.User;
import com.pocrpa.user.UserRepository;
import com.pocrpa.user.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Leave rules in one place.
 *  - Saturday and Sunday are non-working days. Holidays (table "holidays") are non-working too.
 *  - A request counts only working days. ANNUAL leave is checked against the balance.
 *  - Who can approve: ADMIN (anyone), or a MANAGER / DIRECTOR with the requester in their reporting tree.
 *    Nobody can approve their own leave.
 */
@Service
@Transactional
public class LeaveService {

    private static final Logger log = LoggerFactory.getLogger(LeaveService.class);
    private static final List<LeaveStatus> ACTIVE = List.of(LeaveStatus.REQUESTED, LeaveStatus.APPROVED);

    private final LeaveRepository leaves;
    private final HolidayRepository holidays;
    private final UserRepository userRepo;
    private final UserService users;
    private final AuditService audit;
    private final NotificationService notifications;

    public LeaveService(LeaveRepository leaves, HolidayRepository holidays, UserRepository userRepo,
                        UserService users, AuditService audit, NotificationService notifications) {
        this.notifications = notifications;
        this.leaves = leaves;
        this.holidays = holidays;
        this.userRepo = userRepo;
        this.users = users;
        this.audit = audit;
    }

    // ------------------------------------------------------------------
    // Working-day helpers (also used by Attendance for utilisation)
    // ------------------------------------------------------------------

    public static boolean isWeekend(LocalDate d) {
        return d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY;
    }

    @Transactional(readOnly = true)
    public Set<LocalDate> holidaySet(LocalDate from, LocalDate to) {
        return holidays.findByHolidayDateBetweenOrderByHolidayDate(from, to).stream()
                .map(Holiday::getHolidayDate).collect(Collectors.toSet());
    }

    static int countWorkingDays(LocalDate from, LocalDate to, Set<LocalDate> holidays) {
        int n = 0;
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            if (!isWeekend(d) && !holidays.contains(d)) n++;
        }
        return n;
    }

    /** Working days in [from,to] for each user, after removing holidays and the user's approved leave. */
    @Transactional(readOnly = true)
    public Map<Long, Integer> workingDaysByUser(Collection<Long> userIds, LocalDate from, LocalDate to) {
        Map<Long, Integer> result = new HashMap<>();
        if (to.isBefore(from) || userIds.isEmpty()) {
            userIds.forEach(id -> result.put(id, 0));
            return result;
        }
        Set<LocalDate> hol = holidaySet(from, to);
        int base = countWorkingDays(from, to, hol);
        userIds.forEach(id -> result.put(id, base));
        for (LeaveRequest l : leaves.findOverlapping(userIds, List.of(LeaveStatus.APPROVED), from, to)) {
            LocalDate s = l.getStartDate().isBefore(from) ? from : l.getStartDate();
            LocalDate e = l.getEndDate().isAfter(to) ? to : l.getEndDate();
            result.merge(l.getUserId(), -countWorkingDays(s, e, hol), Integer::sum);
        }
        result.replaceAll((k, v) -> Math.max(v, 0));
        return result;
    }

    // ------------------------------------------------------------------
    // Employee actions
    // ------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<LeaveDto> myRequests(AuthUser me) {
        return toDtos(leaves.findByUserIdOrderByStartDateDesc(me.id()));
    }

    public LeaveDto request(AuthUser me, LeaveRequestBody b) {
        LocalDate today = LocalDate.now();
        if (b.endDate().isBefore(b.startDate())) throw ApiException.badRequest("End date cannot be before the start date");
        if (b.startDate().isBefore(today) && b.leaveType() != LeaveType.SICK) {
            throw ApiException.badRequest("Leave cannot start in the past (only sick leave can be back-dated)");
        }
        if (b.startDate().isBefore(today.minusDays(30))) throw ApiException.badRequest("Sick leave can be back-dated by 30 days at most");
        if (b.endDate().isAfter(today.plusYears(1))) throw ApiException.badRequest("Leave can be planned up to one year ahead");

        int days = countWorkingDays(b.startDate(), b.endDate(), holidaySet(b.startDate(), b.endDate()));
        if (days == 0) throw ApiException.badRequest("The selected dates are all weekends or holidays");

        List<LeaveRequest> mine = leaves.findByUserIdAndStatusIn(me.id(), ACTIVE);
        for (LeaveRequest o : mine) {
            if (!b.startDate().isAfter(o.getEndDate()) && !b.endDate().isBefore(o.getStartDate())) {
                throw ApiException.conflict("You already have a leave request for some of these dates");
            }
        }
        if (b.leaveType() == LeaveType.ANNUAL) {
            BigDecimal pending = mine.stream()
                    .filter(l -> l.getStatus() == LeaveStatus.REQUESTED && l.getLeaveType() == LeaveType.ANNUAL)
                    .map(LeaveRequest::getDays).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal available = userRepo.findById(me.id()).orElseThrow().getLeaveBalance().subtract(pending);
            if (available.compareTo(BigDecimal.valueOf(days)) < 0) {
                throw ApiException.badRequest("Not enough annual leave balance (available after pending requests: " + available.stripTrailingZeros().toPlainString() + " days)");
            }
        }

        LeaveRequest l = new LeaveRequest();
        l.setUserId(me.id());
        l.setStartDate(b.startDate());
        l.setEndDate(b.endDate());
        l.setDays(BigDecimal.valueOf(days));
        l.setLeaveType(b.leaveType());
        l.setReason(b.reason());
        leaves.save(l);
        audit.log("LEAVE_REQUESTED", "LeaveRequest", l.getId(), b.startDate() + " to " + b.endDate() + " " + b.leaveType());
        Long managerId = userRepo.findById(me.id()).orElseThrow().getManagerId();
        if (managerId != null) {
            notifications.notify(managerId, "Leave request from " + me.fullName(),
                    b.startDate() + " to " + b.endDate() + " (" + days + " working days)", "/leave?tab=approvals");
        }
        return toDtos(List.of(l)).get(0);
    }

    public LeaveDto cancel(AuthUser me, Long id) {
        LeaveRequest l = find(id);
        if (!l.getUserId().equals(me.id())) throw ApiException.forbidden("You can only cancel your own leave");
        boolean pending = l.getStatus() == LeaveStatus.REQUESTED;
        boolean approvedNotOver = l.getStatus() == LeaveStatus.APPROVED && !l.getEndDate().isBefore(LocalDate.now());
        if (!pending && !approvedNotOver) throw ApiException.badRequest("This request can no longer be cancelled");
        if (l.getStatus() == LeaveStatus.APPROVED && l.getLeaveType() == LeaveType.ANNUAL) refund(l);
        l.setStatus(LeaveStatus.CANCELLED);
        leaves.save(l);
        refreshWorkStatus();
        audit.log("LEAVE_CANCELLED", "LeaveRequest", l.getId(), null);
        return toDtos(List.of(l)).get(0);
    }

    // ------------------------------------------------------------------
    // Approvals
    // ------------------------------------------------------------------

    /** Requests from the people this approver may decide on (pending first). */
    @Transactional(readOnly = true)
    public List<LeaveDto> approvals(AuthUser me) {
        Set<Long> ids = new HashSet<>(users.visibleUserIds(me));
        ids.remove(me.id());
        if (ids.isEmpty()) return List.of();
        List<LeaveRequest> list = new ArrayList<>(leaves.findByUserIdInOrderByCreatedAtDesc(ids));
        list.sort(Comparator.comparing((LeaveRequest l) -> l.getStatus() != LeaveStatus.REQUESTED)
                .thenComparing(LeaveRequest::getStartDate));
        return toDtos(list);
    }

    @Transactional(readOnly = true)
    public long pendingApprovalCount(AuthUser me) {
        if (me.role() != Role.ADMIN && me.role() != Role.MANAGER && me.role() != Role.DIRECTOR) return 0;
        Set<Long> ids = new HashSet<>(users.visibleUserIds(me));
        ids.remove(me.id());
        if (ids.isEmpty()) return 0;
        return leaves.findByUserIdInOrderByCreatedAtDesc(ids).stream()
                .filter(l -> l.getStatus() == LeaveStatus.REQUESTED).count();
    }

    public LeaveDto decide(AuthUser me, Long id, DecisionBody d) {
        LeaveRequest l = find(id);
        requireCanDecide(me, l);
        if (l.getStatus() != LeaveStatus.REQUESTED) throw ApiException.conflict("This request has already been decided");
        if (d.approve() && l.getLeaveType() == LeaveType.ANNUAL) {
            User u = userRepo.findById(l.getUserId()).orElseThrow();
            if (u.getLeaveBalance().compareTo(l.getDays()) < 0) {
                throw ApiException.badRequest("The employee does not have enough annual leave balance");
            }
            u.setLeaveBalance(u.getLeaveBalance().subtract(l.getDays()));
            userRepo.save(u);
        }
        l.setStatus(d.approve() ? LeaveStatus.APPROVED : LeaveStatus.REJECTED);
        l.setReviewedBy(me.id());
        l.setReviewComment(d.comment());
        l.setReviewedAt(Instant.now());
        leaves.save(l);
        refreshWorkStatus();
        audit.log(d.approve() ? "LEAVE_APPROVED" : "LEAVE_REJECTED", "LeaveRequest", l.getId(), d.comment());
        notifications.notify(l.getUserId(), d.approve() ? "Your leave was approved" : "Your leave was rejected",
                l.getStartDate() + " to " + l.getEndDate() + (d.comment() == null || d.comment().isBlank() ? "" : " - " + d.comment()), "/leave");
        return toDtos(List.of(l)).get(0);
    }

    private void requireCanDecide(AuthUser me, LeaveRequest l) {
        if (l.getUserId().equals(me.id())) throw ApiException.forbidden("You cannot approve your own leave");
        if (me.role() == Role.ADMIN) return;
        if ((me.role() == Role.MANAGER || me.role() == Role.DIRECTOR) && users.visibleUserIds(me).contains(l.getUserId())) return;
        throw ApiException.forbidden("You cannot decide on this request");
    }

    private void refund(LeaveRequest l) {
        User u = userRepo.findById(l.getUserId()).orElseThrow();
        u.setLeaveBalance(u.getLeaveBalance().add(l.getDays()));
        userRepo.save(u);
    }

    // ------------------------------------------------------------------
    // Calendar & holidays
    // ------------------------------------------------------------------

    @Transactional(readOnly = true)
    public CalendarResponse calendar(AuthUser me, LocalDate from, LocalDate to) {
        if (to.isBefore(from) || from.plusDays(120).isBefore(to)) throw ApiException.badRequest("Invalid date range");
        User self = userRepo.findById(me.id()).orElseThrow();

        Set<Long> visible = users.visibleUserIds(me);
        Set<Long> ids = new HashSet<>(visible);
        if (self.getTeamId() != null) {
            userRepo.findAll().stream().filter(u -> self.getTeamId().equals(u.getTeamId())).forEach(u -> ids.add(u.getId()));
        }
        boolean leader = me.role().isLeadership();
        Map<Long, String> names = userRepo.findAllById(ids).stream().collect(Collectors.toMap(User::getId, User::getFullName));

        List<CalendarLeave> out = leaves.findOverlapping(ids, ACTIVE, from, to).stream()
                .filter(l -> l.getUserId().equals(me.id())
                        || l.getStatus() == LeaveStatus.APPROVED
                        || (leader && visible.contains(l.getUserId())))
                .map(l -> new CalendarLeave(l.getId(), l.getUserId(), names.getOrDefault(l.getUserId(), "Unknown"),
                        l.getStartDate(), l.getEndDate(), l.getLeaveType(), l.getStatus(), l.getUserId().equals(me.id())))
                .toList();
        return new CalendarResponse(holidayDtos(from, to), out);
    }

    @Transactional(readOnly = true)
    public List<HolidayDto> holidayDtos(LocalDate from, LocalDate to) {
        return holidays.findByHolidayDateBetweenOrderByHolidayDate(from, to).stream()
                .map(h -> new HolidayDto(h.getId(), h.getHolidayDate(), h.getName())).toList();
    }

    public HolidayDto addHoliday(HolidayBody b) {
        if (holidays.existsByHolidayDate(b.date())) throw ApiException.conflict("A holiday already exists on this date");
        Holiday h = new Holiday();
        h.setHolidayDate(b.date());
        h.setName(b.name().trim());
        holidays.save(h);
        audit.log("HOLIDAY_ADDED", "Holiday", h.getId(), b.date() + " " + b.name());
        return new HolidayDto(h.getId(), h.getHolidayDate(), h.getName());
    }

    public void deleteHoliday(Long id) {
        if (!holidays.existsById(id)) throw ApiException.notFound("Holiday not found");
        holidays.deleteById(id);
        audit.log("HOLIDAY_DELETED", "Holiday", id, null);
    }

    // ------------------------------------------------------------------
    // Status: Available / Leave / OOO
    // ------------------------------------------------------------------

    @EventListener(ApplicationReadyEvent.class)
    public void onReady() {
        refreshWorkStatus();
    }

    /** Runs every hour, and after every approval/cancellation. */
    @Scheduled(cron = "0 5 * * * *")
    public void scheduledRefresh() {
        refreshWorkStatus();
    }

    public void refreshWorkStatus() {
        try {
            LocalDate today = LocalDate.now();
            Map<Long, LeaveType> onLeave = new HashMap<>();
            leaves.findByStatusAndStartDateLessThanEqualAndEndDateGreaterThanEqual(LeaveStatus.APPROVED, today, today)
                    .forEach(l -> onLeave.put(l.getUserId(), l.getLeaveType()));
            for (User u : userRepo.findAll()) {
                LeaveType t = onLeave.get(u.getId());
                String status = t == null ? "AVAILABLE" : (t == LeaveType.OTHER ? "OOO" : "LEAVE");
                if (!status.equals(u.getWorkStatus())) {
                    u.setWorkStatus(status);
                    userRepo.save(u);
                }
            }
        } catch (Exception e) {
            log.error("Could not refresh work status", e);
        }
    }

    // ------------------------------------------------------------------

    private LeaveRequest find(Long id) {
        return leaves.findById(id).orElseThrow(() -> ApiException.notFound("Leave request not found"));
    }

    private List<LeaveDto> toDtos(List<LeaveRequest> list) {
        Set<Long> ids = new HashSet<>();
        list.forEach(l -> { ids.add(l.getUserId()); if (l.getReviewedBy() != null) ids.add(l.getReviewedBy()); });
        Map<Long, String> names = userRepo.findAllById(ids).stream().collect(Collectors.toMap(User::getId, User::getFullName));
        return list.stream().map(l -> new LeaveDto(l.getId(), l.getUserId(), names.get(l.getUserId()),
                l.getStartDate(), l.getEndDate(), l.getDays(), l.getLeaveType(), l.getReason(), l.getStatus(),
                l.getReviewedBy() == null ? null : names.get(l.getReviewedBy()), l.getReviewComment(),
                l.getReviewedAt(), l.getCreatedAt())).toList();
    }
}
