package com.pocrpa.dashboard;

import com.pocrpa.attendance.AttendanceService;
import com.pocrpa.certification.CertificationService;
import com.pocrpa.skills.SkillService;
import com.pocrpa.leave.LeaveService;
import com.pocrpa.security.AuthUser;
import com.pocrpa.user.User;
import com.pocrpa.user.UserService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;

/**
 * Dashboard numbers. Each module adds its figures here, so the frontend dashboard keeps one shape.
 * Step 2 added: hours this week and pending leave approvals. Step 3 added: skill score and certification counts.
 */
@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    public record Summary(String workStatus, BigDecimal leaveBalance, int teamSize, int visiblePeople,
                          double hoursThisWeek, long pendingApprovals,
                          int skillScore, int certCount, int certAttention) { }

    private final UserService users;
    private final AttendanceService attendance;
    private final LeaveService leave;
    private final SkillService skills;
    private final CertificationService certs;

    public DashboardController(UserService users, AttendanceService attendance, LeaveService leave,
                               SkillService skills, CertificationService certs) {
        this.users = users;
        this.attendance = attendance;
        this.leave = leave;
        this.skills = skills;
        this.certs = certs;
    }

    @GetMapping("/summary")
    public Summary summary(@AuthenticationPrincipal AuthUser me) {
        User u = users.find(me.id());
        int visible = users.visibleUserIds(me).size();
        LocalDate today = LocalDate.now();
        LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        double hours = Math.round(attendance.productiveHours(me.id(), monday, today) * 10.0) / 10.0;
        return new Summary(u.getWorkStatus(), u.getLeaveBalance(), Math.max(visible - 1, 0), visible,
                hours, leave.pendingApprovalCount(me),
                skills.overallScore(me.id()), certs.count(me.id()), certs.attentionCount(me.id()));
    }
}
