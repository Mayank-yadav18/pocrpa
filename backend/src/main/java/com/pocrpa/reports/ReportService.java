package com.pocrpa.reports;

import com.pocrpa.attendance.AttendanceDtos.TeamResponse;
import com.pocrpa.attendance.AttendanceDtos.TeamRow;
import com.pocrpa.attendance.AttendanceService;
import com.pocrpa.audit.AuditService;
import com.pocrpa.certification.CertificationDtos.CertDto;
import com.pocrpa.certification.CertificationService;
import com.pocrpa.common.ApiException;
import com.pocrpa.innovation.IdeaDtos.IdeaDto;
import com.pocrpa.innovation.IdeaService;
import com.pocrpa.reports.ReportDtos.*;
import com.pocrpa.security.AuthUser;
import com.pocrpa.skills.SkillDtos.*;
import com.pocrpa.skills.SkillService;
import com.pocrpa.user.UserService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Builds every report as a ReportData table. Only leadership roles may run reports and they only ever see people in
 * their own reporting line (the same visibility rule used everywhere else).
 * To add a report: add a case in build(), a method below, and an entry in catalogue().
 */
@Service
@Transactional(readOnly = true)
public class ReportService {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);

    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate named;
    private final AttendanceService attendance;
    private final SkillService skills;
    private final CertificationService certs;
    private final IdeaService ideas;
    private final UserService users;
    private final AuditService audit;

    public ReportService(JdbcTemplate jdbc, NamedParameterJdbcTemplate named, AttendanceService attendance, SkillService skills,
                         CertificationService certs, IdeaService ideas, UserService users, AuditService audit) {
        this.jdbc = jdbc;
        this.named = named;
        this.attendance = attendance;
        this.skills = skills;
        this.certs = certs;
        this.ideas = ideas;
        this.users = users;
        this.audit = audit;
    }

    public List<ReportInfo> catalogue() {
        return List.of(
                new ReportInfo("attendance", "Attendance and utilisation", "Productive hours against expected hours for each person.", true),
                new ReportInfo("daily", "Daily team report", "One row per person per day: hours by activity, first start, last finish and work mode.", true),
                new ReportInfo("leave", "Leave summary", "Leave requests and approved days for the selected period.", true),
                new ReportInfo("skills", "Skill matrix", "Everyone's skill levels side by side.", false),
                new ReportInfo("certifications", "Certification status", "All certifications with expiry status.", false),
                new ReportInfo("innovation", "Innovation pipeline", "All ideas with status and estimated savings.", false),
                new ReportInfo("events", "Event participation", "Responses for events in the selected period.", true));
    }

    /** Not read-only: the audit row is written inside this transaction. */
    @Transactional
    public ReportData build(AuthUser me, String type, LocalDate from, LocalDate to) {
        if (to.isBefore(from)) throw ApiException.badRequest("The end date is before the start date");
        if (ChronoUnit.DAYS.between(from, to) > 366) throw ApiException.badRequest("Please choose a period of at most one year");
        ReportData data = switch (type) {
            case "attendance" -> attendanceReport(me, from, to);
            case "daily" -> dailyReport(me, from, to);
            case "leave" -> leaveReport(me, from, to);
            case "skills" -> skillsReport(me);
            case "certifications" -> certificationReport(me);
            case "innovation" -> innovationReport();
            case "events" -> eventsReport(from, to);
            default -> throw ApiException.notFound("Unknown report");
        };
        audit.log("REPORT_RUN", "report", type, from + " to " + to);
        return data;
    }

    // ---------------- individual reports ----------------

    private ReportData attendanceReport(AuthUser me, LocalDate from, LocalDate to) {
        TeamResponse t = attendance.team(me, from, to);
        List<List<String>> rows = new ArrayList<>();
        List<String> labels = new ArrayList<>();
        List<Double> values = new ArrayList<>();
        for (TeamRow r : t.rows()) {
            rows.add(List.of(r.fullName(), nz(r.designation()), h(r.workHours()), h(r.meetingHours()), h(r.trainingHours()), h(r.breakHours()),
                    h(r.productiveHours()), h(r.expectedHours()), pct(r.utilizationPercent())));
            labels.add(first(r.fullName()));
            values.add(round1(r.utilizationPercent()));
        }
        return new ReportData("attendance", "Attendance and utilisation", period(from, to),
                List.of(new Kpi("Team utilisation", pct(t.teamUtilizationPercent())), new Kpi("Productive hours", h(t.teamProductiveHours())),
                        new Kpi("Expected hours", h(t.teamExpectedHours())), new Kpi("People", String.valueOf(t.rows().size()))),
                new Chart("Utilisation by person (%)", labels, values),
                List.of("Person", "Designation", "Work (h)", "Meetings (h)", "Training (h)", "Breaks (h)", "Productive (h)", "Expected (h)", "Utilisation"), rows);
    }

    private ReportData dailyReport(AuthUser me, LocalDate from, LocalDate to) {
        Set<Long> ids = users.visibleUserIds(me);
        List<Map<String, Object>> list = named.queryForList("""
                select u.full_name, a.work_date,
                  coalesce(sum(case when a.activity_type = 'WORK' then extract(epoch from (a.end_time - a.start_time)) end), 0) / 3600.0 as work_h,
                  coalesce(sum(case when a.activity_type = 'MEETING' then extract(epoch from (a.end_time - a.start_time)) end), 0) / 3600.0 as meeting_h,
                  coalesce(sum(case when a.activity_type = 'TRAINING' then extract(epoch from (a.end_time - a.start_time)) end), 0) / 3600.0 as training_h,
                  coalesce(sum(case when a.activity_type = 'BREAK' then extract(epoch from (a.end_time - a.start_time)) end), 0) / 3600.0 as break_h,
                  min(a.start_time) as first_in, max(a.end_time) as last_out,
                  case when count(distinct a.work_mode) > 1 then 'MIXED' else min(a.work_mode) end as mode
                from attendance_entries a join users u on u.id = a.user_id
                where a.user_id in (:ids) and u.status = 'ACTIVE' and a.work_date between :from and :to
                group by u.full_name, a.work_date
                order by a.work_date desc, u.full_name
                """, new MapSqlParameterSource("ids", ids).addValue("from", Date.valueOf(from)).addValue("to", Date.valueOf(to)));
        List<List<String>> rows = new ArrayList<>();
        Map<String, Double> perDay = new TreeMap<>();
        double total = 0;
        Set<Object> people = new HashSet<>();
        for (Map<String, Object> m : list) {
            double w = ((Number) m.get("work_h")).doubleValue(), me2 = ((Number) m.get("meeting_h")).doubleValue(), t = ((Number) m.get("training_h")).doubleValue();
            double brk = ((Number) m.get("break_h")).doubleValue(), prod = w + me2 + t;
            total += prod;
            people.add(m.get("full_name"));
            perDay.merge(date(m.get("work_date")), prod, Double::sum);
            rows.add(List.of(date(m.get("work_date")), (String) m.get("full_name"), h(w), h(me2), h(t), h(brk), h(prod),
                    m.get("first_in").toString().substring(0, 5), m.get("last_out").toString().substring(0, 5), label((String) m.get("mode"))));
        }
        List<String> labels = new ArrayList<>(perDay.keySet());
        List<Double> values = new ArrayList<>();
        labels.forEach(l -> values.add(round1(perDay.get(l))));
        return new ReportData("daily", "Daily team report", period(from, to),
                List.of(new Kpi("People logged", String.valueOf(people.size())), new Kpi("Productive hours", h(total)), new Kpi("Rows", String.valueOf(rows.size()))),
                labels.size() > 1 ? new Chart("Productive hours per day", labels, values) : null,
                List.of("Date", "Person", "Work (h)", "Meetings (h)", "Training (h)", "Breaks (h)", "Productive (h)", "First start", "Last finish", "Work mode"), rows);
    }

    private ReportData leaveReport(AuthUser me, LocalDate from, LocalDate to) {
        Set<Long> ids = users.visibleUserIds(me);
        List<Map<String, Object>> list = named.queryForList("""
                select u.full_name, l.leave_type, l.start_date, l.end_date, l.days, l.status, r.full_name as reviewer
                from leave_requests l join users u on u.id = l.user_id left join users r on r.id = l.reviewed_by
                where l.user_id in (:ids) and l.start_date <= :to and l.end_date >= :from and l.status <> 'CANCELLED'
                order by u.full_name, l.start_date
                """, new MapSqlParameterSource("ids", ids).addValue("from", Date.valueOf(from)).addValue("to", Date.valueOf(to)));
        List<List<String>> rows = new ArrayList<>();
        Map<String, Double> approvedDays = new TreeMap<>();
        double approved = 0;
        long pending = 0;
        for (Map<String, Object> m : list) {
            double days = ((Number) m.get("days")).doubleValue();
            String status = (String) m.get("status");
            rows.add(List.of((String) m.get("full_name"), label((String) m.get("leave_type")), date(m.get("start_date")), date(m.get("end_date")),
                    trim(days), label(status), nz((String) m.get("reviewer"))));
            if ("APPROVED".equals(status)) { approved += days; approvedDays.merge(first((String) m.get("full_name")), days, Double::sum); }
            if ("REQUESTED".equals(status)) pending++;
        }
        return new ReportData("leave", "Leave summary", period(from, to),
                List.of(new Kpi("Requests", String.valueOf(list.size())), new Kpi("Approved days", trim(approved)), new Kpi("Pending", String.valueOf(pending))),
                new Chart("Approved leave days by person", new ArrayList<>(approvedDays.keySet()), new ArrayList<>(approvedDays.values())),
                List.of("Person", "Type", "From", "To", "Days", "Status", "Reviewed by"), rows);
    }

    private ReportData skillsReport(AuthUser me) {
        Matrix m = skills.matrix(me);
        List<SkillDto> all = new ArrayList<>();
        m.catalog().forEach(c -> all.addAll(c.skills()));
        List<String> columns = new ArrayList<>(List.of("Person"));
        all.forEach(s -> columns.add(s.name()));
        columns.add("Score");
        List<List<String>> rows = new ArrayList<>();
        List<String> labels = new ArrayList<>();
        List<Double> values = new ArrayList<>();
        for (MatrixPerson p : m.people()) {
            List<String> row = new ArrayList<>();
            row.add(p.fullName());
            all.forEach(s -> { Integer l = p.levels().get(s.id()); row.add(l == null ? "" : String.valueOf(l)); });
            row.add(p.overallScore() + "%");
            rows.add(row);
            labels.add(first(p.fullName()));
            values.add((double) p.overallScore());
        }
        double avg = m.people().stream().mapToInt(MatrixPerson::overallScore).average().orElse(0);
        List<Kpi> kpis = new ArrayList<>(List.of(new Kpi("People", String.valueOf(m.people().size())), new Kpi("Average score", Math.round(avg) + "%")));
        if (!m.gaps().isEmpty()) {
            GapDto g = m.gaps().get(0);
            kpis.add(new Kpi("Biggest gap", g.skillName() + " (" + g.peopleBelow() + " below target)"));
        }
        return new ReportData("skills", "Skill matrix", "Levels: 1 Beginner, 2 Intermediate, 3 Advanced, 4 Expert. Blank = not rated.",
                kpis, new Chart("Overall skill score (%)", labels, values), columns, rows);
    }

    private ReportData certificationReport(AuthUser me) {
        List<CertDto> list = certs.team(me);
        List<List<String>> rows = new ArrayList<>();
        Map<String, Double> byStatus = new LinkedHashMap<>();
        for (String s : List.of("Active", "Expiring soon", "Expired", "No expiry")) byStatus.put(s, 0.0);
        for (CertDto c : list) {
            String status = switch (c.status()) { case "EXPIRING" -> "Expiring soon"; case "EXPIRED" -> "Expired"; case "NO_EXPIRY" -> "No expiry"; default -> "Active"; };
            byStatus.merge(status, 1.0, Double::sum);
            rows.add(List.of(c.userName(), c.name(), c.provider(), nz(c.categoryName()), c.completionDate().format(DAY),
                    c.expiryDate() == null ? "" : c.expiryDate().format(DAY), status));
        }
        return new ReportData("certifications", "Certification status", "All certifications in your reporting line.",
                List.of(new Kpi("Total", String.valueOf(list.size())), new Kpi("Expiring soon", trim(byStatus.get("Expiring soon"))), new Kpi("Expired", trim(byStatus.get("Expired")))),
                new Chart("Certifications by status", new ArrayList<>(byStatus.keySet()), new ArrayList<>(byStatus.values())),
                List.of("Person", "Certification", "Provider", "Skill category", "Completed", "Expires", "Status"), rows);
    }

    private ReportData innovationReport() {
        List<IdeaDto> list = ideas.list(null, false, null);
        List<List<String>> rows = new ArrayList<>();
        Map<String, Double> byStatus = new LinkedHashMap<>();
        BigDecimal approved = BigDecimal.ZERO, implemented = BigDecimal.ZERO;
        for (IdeaDto i : list) {
            String s = label(i.status());
            byStatus.merge(s, 1.0, Double::sum);
            if ("APPROVED".equals(i.status())) approved = approved.add(i.estimatedSavings());
            if ("IMPLEMENTED".equals(i.status())) implemented = implemented.add(i.estimatedSavings());
            rows.add(List.of(i.title(), i.submittedByName(), nz(i.technology()), s, "Rs " + i.estimatedSavings().setScale(0, java.math.RoundingMode.HALF_UP).toPlainString(),
                    java.time.LocalDate.ofInstant(i.createdAt(), java.time.ZoneId.systemDefault()).format(DAY)));
        }
        return new ReportData("innovation", "Innovation pipeline", "All ideas in the innovation bank.",
                List.of(new Kpi("Ideas", String.valueOf(list.size())), new Kpi("Approved savings / yr", "Rs " + approved.setScale(0, java.math.RoundingMode.HALF_UP).toPlainString()),
                        new Kpi("Implemented savings / yr", "Rs " + implemented.setScale(0, java.math.RoundingMode.HALF_UP).toPlainString())),
                new Chart("Ideas by status", new ArrayList<>(byStatus.keySet()), new ArrayList<>(byStatus.values())),
                List.of("Idea", "Submitted by", "Technology", "Status", "Estimated savings / yr", "Submitted on"), rows);
    }

    private ReportData eventsReport(LocalDate from, LocalDate to) {
        List<Map<String, Object>> list = jdbc.queryForList("""
                select e.title, e.category, e.start_at, e.location,
                  (select count(*) from event_rsvps r where r.event_id = e.id and r.response = 'GOING') as going,
                  (select count(*) from event_rsvps r where r.event_id = e.id and r.response = 'MAYBE') as maybe,
                  (select count(*) from event_rsvps r where r.event_id = e.id and r.response = 'NOT_GOING') as not_going
                from events e
                where e.start_at >= ? and e.start_at < ?
                order by e.start_at
                """, Date.valueOf(from), Date.valueOf(to.plusDays(1)));
        List<List<String>> rows = new ArrayList<>();
        List<String> labels = new ArrayList<>();
        List<Double> values = new ArrayList<>();
        long going = 0;
        for (Map<String, Object> m : list) {
            long g = ((Number) m.get("going")).longValue();
            going += g;
            java.sql.Timestamp ts = (java.sql.Timestamp) m.get("start_at");
            rows.add(List.of((String) m.get("title"), label((String) m.get("category")), ts.toLocalDateTime().format(DateTimeFormatter.ofPattern("dd MMM yyyy HH:mm", Locale.ENGLISH)),
                    nz((String) m.get("location")), String.valueOf(g), String.valueOf(m.get("maybe")), String.valueOf(m.get("not_going"))));
            labels.add(String.valueOf(m.get("title")).length() > 18 ? String.valueOf(m.get("title")).substring(0, 16) + ".." : String.valueOf(m.get("title")));
            values.add((double) g);
        }
        return new ReportData("events", "Event participation", period(from, to),
                List.of(new Kpi("Events", String.valueOf(list.size())), new Kpi("Total 'going' answers", String.valueOf(going))),
                new Chart("Going per event", labels, values),
                List.of("Event", "Category", "When", "Location", "Going", "Maybe", "Not going"), rows);
    }

    // ---------------- formatting helpers ----------------

    private static String period(LocalDate from, LocalDate to) { return from.format(DAY) + " to " + to.format(DAY); }
    private static String h(double v) { return trim(Math.round(v * 10.0) / 10.0); }
    private static String pct(double v) { return trim(round1(v)) + "%"; }
    private static double round1(double v) { return Math.round(v * 10.0) / 10.0; }
    private static String trim(double v) { return v == Math.floor(v) ? String.valueOf((long) v) : String.valueOf(v); }
    private static String nz(String s) { return s == null ? "" : s; }
    private static String first(String name) { int i = name.indexOf(' '); return i > 0 ? name.substring(0, i) : name; }
    private static String date(Object o) { return o == null ? "" : ((Date) o).toLocalDate().format(DAY); }
    private static String label(String enumName) {
        String s = enumName.toLowerCase(Locale.ENGLISH).replace('_', ' ');
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }
}
