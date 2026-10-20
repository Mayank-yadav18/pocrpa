package com.pocrpa.projects;

import com.pocrpa.audit.AuditService;
import com.pocrpa.common.ApiException;
import com.pocrpa.notification.NotificationService;
import com.pocrpa.projects.ProjectDtos.*;
import com.pocrpa.security.AuthUser;
import com.pocrpa.security.Role;
import com.pocrpa.user.UserService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Date;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Projects, their delivery stage / health, and who is allocated to them.
 *
 * Who sees what: Admin and Director see every project. Everyone else sees the projects that
 * they (or anyone in their reporting line) are allocated to or own. Leaders (Admin, Director, Manager, Lead)
 * can create and edit projects and allocate people; any team member on a project can post progress notes.
 */
@Service
@Transactional
public class ProjectService {

    public static final Set<String> STAGES = new LinkedHashSet<>(List.of("INTAKE", "DESIGN", "BUILD", "UAT", "LIVE"));
    public static final Set<String> STATUSES = Set.of("ACTIVE", "ON_HOLD", "COMPLETED", "CANCELLED");
    public static final Set<String> HEALTHS = Set.of("GREEN", "AMBER", "RED");
    public static final Set<String> PRIORITIES = Set.of("LOW", "MEDIUM", "HIGH", "CRITICAL");
    public static final Set<String> REPORT_KINDS = Set.of("STATUS", "DEV");
    public static final Set<String> DEV_SUBSTAGES = Set.of("PLANNING", "CODING", "REVIEW", "TESTING", "READY");
    public static final Set<String> ISSUE_KINDS = Set.of("BLOCKER", "CHALLENGE");
    public static final Set<String> ISSUE_STATUSES = Set.of("OPEN", "MITIGATING", "RESOLVED");

    private static final String SELECT = """
            select p.id, p.code, p.name, p.client, p.description, p.owner_id, o.full_name as owner_name, om.full_name as owner_manager,
                   p.status, p.stage, p.health, p.priority, p.start_date, p.target_date, p.progress_pct,
                   p.primary_developer_id, d.full_name as dev_name, d.role as dev_role, d.photo_file as dev_photo,
                   p.dev_substage, p.last_report_at,
                   (select count(*) from project_issues i where i.project_id = p.id and i.kind = 'BLOCKER' and i.status <> 'RESOLVED') as open_blockers,
                   (select count(*) from project_issues i where i.project_id = p.id and i.kind = 'CHALLENGE' and i.status <> 'RESOLVED') as open_challenges,
                   (select max(case i.criticality when 'CRITICAL' then 4 when 'HIGH' then 3 when 'MEDIUM' then 2 else 1 end)
                      from project_issues i where i.project_id = p.id and i.status <> 'RESOLVED') as top_crit
            from projects p
              left join users o on o.id = p.owner_id
              left join users om on om.id = o.manager_id
              left join users d on d.id = p.primary_developer_id
            """;

    private final JdbcTemplate jdbc;
    private final UserService users;
    private final NotificationService notifications;
    private final AuditService audit;

    public ProjectService(JdbcTemplate jdbc, UserService users, NotificationService notifications, AuditService audit) {
        this.jdbc = jdbc;
        this.users = users;
        this.notifications = notifications;
        this.audit = audit;
    }

    // ------------------------------------------------------------------ visibility

    private static boolean isLeader(AuthUser me) { return me.role() != Role.INDIVIDUAL_CONTRIBUTOR; }
    private static boolean seesAll(AuthUser me) { return me.role() == Role.ADMIN || me.role() == Role.DIRECTOR; }

    /** Comma separated ids for an SQL IN (...) list. Ids are numbers from our own database, never user text. */
    private static String idList(Collection<Long> ids) {
        return ids.isEmpty() ? "-1" : ids.stream().map(String::valueOf).collect(Collectors.joining(","));
    }

    private String visibleWhere(AuthUser me) {
        if (seesAll(me)) return "1 = 1";
        String ids = idList(users.visibleUserIds(me));
        return "(p.id in (select project_id from project_allocations where user_id in (" + ids + "))"
                + " or p.owner_id in (" + ids + ") or p.created_by = " + me.id() + ")";
    }

    private void requireVisible(AuthUser me, Long id) {
        Integer n = jdbc.queryForObject("select count(*) from projects p where p.id = ? and " + visibleWhere(me), Integer.class, id);
        if (n == null || n == 0) throw ApiException.notFound("Project not found");
    }

    private void requireLeader(AuthUser me) {
        if (!isLeader(me)) throw ApiException.forbidden("Only team leaders can do that");
    }

    // ------------------------------------------------------------------ projects

    @Transactional(readOnly = true)
    public List<ProjectDto> list(AuthUser me) {
        List<ProjectDto> base = jdbc.query(SELECT + " where " + visibleWhere(me) + " order by p.updated_at desc",
                (rs, i) -> map(rs, me));
        Map<Long, List<MemberDto>> teams = teamsFor(base.stream().map(ProjectDto::id).toList());
        return base.stream().map(p -> withTeam(p, teams.getOrDefault(p.id(), List.of()))).toList();
    }

    @Transactional(readOnly = true)
    public ProjectDetailDto detail(AuthUser me, Long id) {
        requireVisible(me, id);
        ProjectDto p = one(me, id);
        List<UpdateDto> updates = jdbc.query("""
                select u.id, a.full_name, u.note, u.progress_pct, u.health, u.stage, u.created_at
                from project_updates u left join users a on a.id = u.author_id
                where u.project_id = ? order by u.created_at desc limit 50
                """, (rs, i) -> new UpdateDto(rs.getLong(1), rs.getString(2), rs.getString(3),
                (Integer) rs.getObject(4), rs.getString(5), rs.getString(6), rs.getTimestamp(7).toInstant()), id);
        List<ReportDto> reports = jdbc.query("""
                select r.id, r.kind, a.full_name, r.created_at, r.stage, r.dev_substage, r.health, r.progress_pct, r.summary, r.accomplishments, r.next_steps
                from project_reports r left join users a on a.id = r.author_id
                where r.project_id = ? order by r.created_at desc limit 30
                """, (rs, i) -> new ReportDto(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getTimestamp(4).toInstant(),
                rs.getString(5), rs.getString(6), rs.getString(7), rs.getInt(8), rs.getString(9), rs.getString(10), rs.getString(11)), id);
        return new ProjectDetailDto(p, updates, chainOf(p.ownerId()), reports, issuesFor(" where i.project_id = ?", id));
    }

    public ProjectDto create(AuthUser me, ProjectBody b) {
        requireLeader(me);
        validate(b);
        Long id = jdbc.queryForObject("""
                insert into projects (code, name, client, description, owner_id, status, stage, health, priority,
                                      start_date, target_date, progress_pct, primary_developer_id, created_by)
                values ('PRJ-' || lpad(nextval('project_code_seq')::text, 3, '0'), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) returning id
                """, Long.class, b.name().trim(), blank(b.client()), blank(b.description()),
                b.ownerId() == null ? me.id() : b.ownerId(), b.status(), b.stage(), b.health(), b.priority(),
                date(b.startDate()), date(b.targetDate()), b.progressPct(), b.primaryDeveloperId(), me.id());
        audit.log("PROJECT_CREATED", "project", id, b.name());
        return one(me, id);
    }

    public ProjectDto update(AuthUser me, Long id, ProjectBody b) {
        requireLeader(me);
        requireVisible(me, id);
        validate(b);
        ProjectDto before = one(me, id);
        jdbc.update("""
                update projects set name = ?, client = ?, description = ?, owner_id = ?, status = ?, stage = ?, health = ?,
                       priority = ?, start_date = ?, target_date = ?, progress_pct = ?, primary_developer_id = ?, updated_at = now() where id = ?
                """, b.name().trim(), blank(b.client()), blank(b.description()), b.ownerId(), b.status(), b.stage(), b.health(),
                b.priority(), date(b.startDate()), date(b.targetDate()), b.progressPct(), b.primaryDeveloperId(), id);
        if (!before.stage().equals(b.stage()) || !before.health().equals(b.health()) || before.progressPct() != b.progressPct()) {
            jdbc.update("insert into project_updates (project_id, author_id, note, progress_pct, health, stage) values (?, ?, ?, ?, ?, ?)",
                    id, me.id(), null, b.progressPct(), b.health(), b.stage());
        }
        notifyTeam(id, me.id(), "Project updated: " + b.name().trim(), "Stage " + label(b.stage()) + ", progress " + b.progressPct() + "%.");
        audit.log("PROJECT_UPDATED", "project", id, b.name());
        return one(me, id);
    }

    /** Quick move on the board: change only the stage. */
    public ProjectDto moveStage(AuthUser me, Long id, String stage) {
        requireLeader(me);
        requireVisible(me, id);
        if (!STAGES.contains(stage)) throw ApiException.badRequest("Unknown stage");
        ProjectDto p = one(me, id);
        jdbc.update("update projects set stage = ?, updated_at = now() where id = ?", stage, id);
        jdbc.update("insert into project_updates (project_id, author_id, note, progress_pct, health, stage) values (?, ?, ?, ?, ?, ?)",
                id, me.id(), "Moved to " + label(stage), p.progressPct(), p.health(), stage);
        notifyTeam(id, me.id(), "Project moved: " + p.name(), "Now in " + label(stage) + ".");
        audit.log("PROJECT_STAGE", "project", id, stage);
        return one(me, id);
    }

    public void delete(AuthUser me, Long id) {
        requireLeader(me);
        requireVisible(me, id);
        Integer mine = jdbc.queryForObject("select count(*) from projects where id = ? and (owner_id = ? or created_by = ?)", Integer.class, id, me.id(), me.id());
        if (!seesAll(me) && (mine == null || mine == 0)) throw ApiException.forbidden("Only the project owner, a director or an admin can delete a project");
        String name = jdbc.queryForObject("select name from projects where id = ?", String.class, id);
        jdbc.update("delete from projects where id = ?", id);
        audit.log("PROJECT_DELETED", "project", id, name);
    }

    // ------------------------------------------------------------------ progress notes

    public ProjectDetailDto addUpdate(AuthUser me, Long id, UpdateBody b) {
        requireVisible(me, id);
        boolean changes = b.progressPct() != null || b.health() != null || b.stage() != null;
        boolean hasNote = b.note() != null && !b.note().isBlank();
        if (!hasNote && !changes) throw ApiException.badRequest("Write a note or change the progress");
        if (changes && !isLeader(me)) throw ApiException.forbidden("Only team leaders can change progress, health or stage");
        if (b.health() != null && !HEALTHS.contains(b.health())) throw ApiException.badRequest("Unknown health");
        if (b.stage() != null && !STAGES.contains(b.stage())) throw ApiException.badRequest("Unknown stage");
        jdbc.update("""
                update projects set progress_pct = coalesce(?, progress_pct), health = coalesce(?, health),
                       stage = coalesce(?, stage), updated_at = now() where id = ?
                """, b.progressPct(), b.health(), b.stage(), id);
        jdbc.update("insert into project_updates (project_id, author_id, note, progress_pct, health, stage) values (?, ?, ?, ?, ?, ?)",
                id, me.id(), hasNote ? b.note().trim() : null, b.progressPct(), b.health(), b.stage());
        return detail(me, id);
    }

    // ------------------------------------------------------------------ allocation

    public ProjectDto allocate(AuthUser me, Long projectId, AllocationBody b) {
        requireLeader(me);
        requireVisible(me, projectId);
        checkDates(b);
        requireCanAllocate(me, b.userId());
        jdbc.update("""
                insert into project_allocations (project_id, user_id, role_on_project, allocation_pct, start_date, end_date)
                values (?, ?, ?, ?, ?, ?)
                on conflict (project_id, user_id) do update set role_on_project = excluded.role_on_project,
                    allocation_pct = excluded.allocation_pct, start_date = excluded.start_date, end_date = excluded.end_date
                """, projectId, b.userId(), blank(b.roleOnProject()), b.allocationPct(), date(b.startDate()), date(b.endDate()));
        String name = jdbc.queryForObject("select name from projects where id = ?", String.class, projectId);
        if (!b.userId().equals(me.id())) {
            notifications.notify(b.userId(), "You were added to " + name, b.allocationPct() + "% allocation"
                    + (b.roleOnProject() == null || b.roleOnProject().isBlank() ? "" : " as " + b.roleOnProject().trim()), "/projects");
        }
        audit.log("PROJECT_ALLOCATED", "project", projectId, "user=" + b.userId() + " pct=" + b.allocationPct());
        return one(me, projectId);
    }

    public ProjectDto removeAllocation(AuthUser me, Long projectId, Long allocationId) {
        requireLeader(me);
        requireVisible(me, projectId);
        List<Long> who = jdbc.queryForList("select user_id from project_allocations where id = ? and project_id = ?", Long.class, allocationId, projectId);
        if (who.isEmpty()) throw ApiException.notFound("Allocation not found");
        requireCanAllocate(me, who.get(0));
        jdbc.update("delete from project_allocations where id = ? and project_id = ?", allocationId, projectId);
        audit.log("PROJECT_DEALLOCATED", "project", projectId, "user=" + who.get(0));
        return one(me, projectId);
    }

    /** Capacity view: how much of each person's time is booked today. Leaders see their reporting line; others see themselves. */
    @Transactional(readOnly = true)
    public List<ResourceDto> resources(AuthUser me) {
        Set<Long> ids = isLeader(me) ? users.visibleUserIds(me) : Set.of(me.id());
        Map<Long, List<AssignmentDto>> byUser = new HashMap<>();
        jdbc.query("""
                select a.user_id, p.id, p.code, p.name, a.allocation_pct, a.role_on_project
                from project_allocations a join projects p on p.id = a.project_id
                where a.user_id in (""" + idList(ids) + """
                ) and p.status = 'ACTIVE' and a.start_date <= current_date and (a.end_date is null or a.end_date >= current_date)
                order by p.name
                """, rs -> {
            byUser.computeIfAbsent(rs.getLong(1), k -> new ArrayList<>())
                    .add(new AssignmentDto(rs.getLong(2), rs.getString(3), rs.getString(4), rs.getInt(5), rs.getString(6)));
        });
        return jdbc.query("""
                select id, full_name, photo_file, designation, role from users
                where status = 'ACTIVE' and id in (""" + idList(ids) + """
                ) order by full_name
                """, (rs, i) -> {
            Long uid = rs.getLong(1);
            List<AssignmentDto> as = byUser.getOrDefault(uid, List.of());
            String photo = rs.getString(3);
            return new ResourceDto(uid, rs.getString(2), photo == null ? null : "/api/public/photos/" + photo,
                    rs.getString(4), rs.getString(5), as.stream().mapToInt(AssignmentDto::allocationPct).sum(), as);
        });
    }

    // ------------------------------------------------------------------ reports and issues

    /** Who may write reports: team leaders, and the project's primary developer for development progress reports. */
    private boolean mayReport(AuthUser me, Long projectId, String kind) {
        if (isLeader(me)) return true;
        Integer dev = jdbc.queryForObject("select count(*) from projects where id = ? and primary_developer_id = ?", Integer.class, projectId, me.id());
        return "DEV".equals(kind) && dev != null && dev > 0;
    }

    public ProjectDetailDto addReport(AuthUser me, Long id, ReportBody b) {
        requireVisible(me, id);
        if (!REPORT_KINDS.contains(b.kind())) throw ApiException.badRequest("Unknown report type");
        if (!mayReport(me, id, b.kind())) throw ApiException.forbidden("Only team leaders (or the primary developer, for development reports) can post reports");
        if (!HEALTHS.contains(b.health())) throw ApiException.badRequest("Unknown health");
        ProjectDto before = one(me, id);
        String stage = b.stage() == null || b.stage().isBlank() ? before.stage() : b.stage();
        if (!STAGES.contains(stage)) throw ApiException.badRequest("Unknown stage");
        String sub = blank(b.devSubstage());
        if (sub != null && !DEV_SUBSTAGES.contains(sub)) throw ApiException.badRequest("Unknown development step");
        if ("DEV".equals(b.kind()) && sub == null) throw ApiException.badRequest("Choose the development step this report is about");
        if (!"DEV".equals(b.kind()) && !"BUILD".equals(stage)) sub = null;
        boolean empty = blank(b.summary()) == null && blank(b.accomplishments()) == null && blank(b.nextSteps()) == null
                && (b.issues() == null || b.issues().isEmpty());
        if (empty) throw ApiException.badRequest("Write a summary, next steps, or add a blocker or challenge");

        Long reportId = jdbc.queryForObject("""
                insert into project_reports (project_id, author_id, kind, stage, dev_substage, health, progress_pct, summary, accomplishments, next_steps)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) returning id
                """, Long.class, id, me.id(), b.kind(), stage, sub, b.health(), b.progressPct(), blank(b.summary()), blank(b.accomplishments()), blank(b.nextSteps()));
        // the report is also the project's current position
        jdbc.update("""
                update projects set stage = ?, dev_substage = ?, health = ?, progress_pct = ?, last_report_at = now(), updated_at = now() where id = ?
                """, stage, sub, b.health(), b.progressPct(), id);

        boolean critical = "RED".equals(b.health());
        if (b.issues() != null) {
            for (IssueBody ib : b.issues()) {
                validateIssue(ib);
                jdbc.update("""
                        insert into project_issues (project_id, report_id, kind, title, description, criticality, owner_id, ask, raised_by)
                        values (?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """, id, reportId, ib.kind(), ib.title().trim(), blank(ib.description()), ib.criticality(), ib.ownerId(), blank(ib.ask()), me.id());
                if ("CRITICAL".equals(ib.criticality()) || ("HIGH".equals(ib.criticality()) && "BLOCKER".equals(ib.kind()))) critical = true;
            }
        }
        String label = "DEV".equals(b.kind()) ? "Development progress report" : "Status report";
        notifyChain(before.ownerId(), me.id(), (critical ? "Escalation: " : label + ": ") + before.name(),
                (critical ? "Needs attention (" + b.health() + "). " : "") + "Stage " + stage + ", " + b.progressPct() + "% complete.");
        audit.log("PROJECT_REPORT", "project", id, b.kind() + " health=" + b.health());
        return detail(me, id);
    }

    public ProjectDetailDto addIssue(AuthUser me, Long id, IssueBody ib) {
        requireVisible(me, id);
        if (!mayReport(me, id, "DEV")) throw ApiException.forbidden("Only team leaders or the primary developer can log blockers and challenges");
        validateIssue(ib);
        jdbc.update("""
                insert into project_issues (project_id, kind, title, description, criticality, owner_id, ask, raised_by)
                values (?, ?, ?, ?, ?, ?, ?, ?)
                """, id, ib.kind(), ib.title().trim(), blank(ib.description()), ib.criticality(), ib.ownerId(), blank(ib.ask()), me.id());
        ProjectDto p = one(me, id);
        if ("CRITICAL".equals(ib.criticality())) notifyChain(p.ownerId(), me.id(), "Escalation: " + p.name(), "New critical " + ib.kind().toLowerCase() + ": " + ib.title().trim());
        audit.log("PROJECT_ISSUE_ADDED", "project", id, ib.kind() + " " + ib.criticality());
        return detail(me, id);
    }

    public ProjectDetailDto updateIssue(AuthUser me, Long id, Long issueId, IssueUpdateBody b) {
        requireVisible(me, id);
        if (!mayReport(me, id, "DEV")) throw ApiException.forbidden("Only team leaders or the primary developer can update blockers and challenges");
        Integer exists = jdbc.queryForObject("select count(*) from project_issues where id = ? and project_id = ?", Integer.class, issueId, id);
        if (exists == null || exists == 0) throw ApiException.notFound("Issue not found");
        if (b.status() != null && !ISSUE_STATUSES.contains(b.status())) throw ApiException.badRequest("Unknown status");
        if (b.criticality() != null && !PRIORITIES.contains(b.criticality())) throw ApiException.badRequest("Unknown criticality");
        jdbc.update("""
                update project_issues set status = coalesce(?, status), criticality = coalesce(?, criticality), owner_id = coalesce(?, owner_id),
                       ask = coalesce(?, ask), resolution_note = coalesce(?, resolution_note),
                       resolved_at = case when coalesce(?, status) = 'RESOLVED' then coalesce(resolved_at, now()) else null end
                where id = ?
                """, b.status(), b.criticality(), b.ownerId(), blank(b.ask()), blank(b.resolutionNote()), b.status(), issueId);
        audit.log("PROJECT_ISSUE_UPDATED", "project", id, "issue=" + issueId + " status=" + b.status());
        return detail(me, id);
    }

    /** Every open blocker and challenge across the projects I can see, most critical first (the executive "needs attention" list). */
    @Transactional(readOnly = true)
    public List<IssueDto> openIssues(AuthUser me) {
        return issuesFor(" where i.status <> 'RESOLVED' and " + visibleWhere(me));
    }

    private List<IssueDto> issuesFor(String where, Object... args) {
        return jdbc.query("""
                select i.id, i.project_id, p.code, p.name, i.kind, i.title, i.description, i.criticality, i.status, i.owner_id, ow.full_name,
                       i.ask, rb.full_name, i.raised_at, i.resolved_at, i.resolution_note
                from project_issues i
                  join projects p on p.id = i.project_id
                  left join users ow on ow.id = i.owner_id
                  left join users rb on rb.id = i.raised_by
                """ + where + """
                 order by case when i.status = 'RESOLVED' then 1 else 0 end,
                          case i.criticality when 'CRITICAL' then 0 when 'HIGH' then 1 when 'MEDIUM' then 2 else 3 end, i.raised_at
                """, (rs, n) -> new IssueDto(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4), rs.getString(5), rs.getString(6),
                rs.getString(7), rs.getString(8), rs.getString(9), (Long) rs.getObject(10), rs.getString(11), rs.getString(12),
                rs.getString(13), rs.getTimestamp(14).toInstant(), rs.getTimestamp(15) == null ? null : rs.getTimestamp(15).toInstant(), rs.getString(16)), args);
    }

    private void validateIssue(IssueBody ib) {
        if (!ISSUE_KINDS.contains(ib.kind())) throw ApiException.badRequest("An issue must be a BLOCKER or a CHALLENGE");
        if (!PRIORITIES.contains(ib.criticality())) throw ApiException.badRequest("Unknown criticality");
    }

    /** The project owner followed by each person above them (manager, director...), nearest first. This is who sees the escalation. */
    private List<PersonRef> chainOf(Long ownerId) {
        List<PersonRef> out = new ArrayList<>();
        Set<Long> seen = new HashSet<>();
        Long cur = ownerId;
        while (cur != null && seen.add(cur) && out.size() < 6) {
            List<Object[]> row = jdbc.query("select id, full_name, role, photo_file, manager_id from users where id = ?",
                    (rs, i) -> new Object[]{rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getObject(5)}, cur);
            if (row.isEmpty()) break;
            Object[] r = row.get(0);
            out.add(new PersonRef((Long) r[0], (String) r[1], (String) r[2], r[3] == null ? null : "/api/public/photos/" + r[3]));
            cur = (Long) r[4];
        }
        return out;
    }

    private void notifyChain(Long ownerId, Long exceptUserId, String title, String message) {
        List<Long> ids = chainOf(ownerId).stream().map(PersonRef::id).filter(x -> !x.equals(exceptUserId)).toList();
        notifications.notifyAll(ids, title, message, "/projects");
    }

    // ------------------------------------------------------------------ helpers

    private void requireCanAllocate(AuthUser me, Long userId) {
        Integer active = jdbc.queryForObject("select count(*) from users where id = ? and status = 'ACTIVE'", Integer.class, userId);
        if (active == null || active == 0) throw ApiException.badRequest("That person is not an active user");
        if (me.role() != Role.ADMIN && !users.visibleUserIds(me).contains(userId)) {
            throw ApiException.forbidden("You can only allocate people in your reporting line");
        }
    }

    private void notifyTeam(Long projectId, Long exceptUserId, String title, String message) {
        List<Long> team = jdbc.queryForList("select user_id from project_allocations where project_id = ? and user_id <> ?", Long.class, projectId, exceptUserId);
        notifications.notifyAll(team, title, message, "/projects");
    }

    private ProjectDto one(AuthUser me, Long id) {
        List<ProjectDto> rows = jdbc.query(SELECT + " where p.id = ?", (rs, i) -> map(rs, me), id);
        if (rows.isEmpty()) throw ApiException.notFound("Project not found");
        return withTeam(rows.get(0), teamsFor(List.of(id)).getOrDefault(id, List.of()));
    }

    private Map<Long, List<MemberDto>> teamsFor(List<Long> projectIds) {
        Map<Long, List<MemberDto>> out = new HashMap<>();
        if (projectIds.isEmpty()) return out;
        jdbc.query("""
                select a.project_id, a.id, a.user_id, u.full_name, u.photo_file, a.role_on_project, a.allocation_pct, a.start_date, a.end_date
                from project_allocations a join users u on u.id = a.user_id
                where a.project_id in (""" + idList(projectIds) + """
                ) order by a.allocation_pct desc, u.full_name
                """, rs -> {
            String photo = rs.getString(5);
            out.computeIfAbsent(rs.getLong(1), k -> new ArrayList<>()).add(new MemberDto(
                    rs.getLong(2), rs.getLong(3), rs.getString(4), photo == null ? null : "/api/public/photos/" + photo,
                    rs.getString(6), rs.getInt(7), rs.getDate(8).toLocalDate(),
                    rs.getDate(9) == null ? null : rs.getDate(9).toLocalDate()));
        });
        return out;
    }

    private ProjectDto map(java.sql.ResultSet rs, AuthUser me) throws java.sql.SQLException {
        Long devId = (Long) rs.getObject("primary_developer_id");
        String devPhoto = rs.getString("dev_photo");
        PersonRef dev = devId == null ? null : new PersonRef(devId, rs.getString("dev_name"), rs.getString("dev_role"),
                devPhoto == null ? null : "/api/public/photos/" + devPhoto);
        Integer top = (Integer) rs.getObject("top_crit");
        java.sql.Timestamp last = rs.getTimestamp("last_report_at");
        return new ProjectDto(rs.getLong("id"), rs.getString("code"), rs.getString("name"), rs.getString("client"),
                rs.getString("description"), (Long) rs.getObject("owner_id"), rs.getString("owner_name"), rs.getString("owner_manager"),
                rs.getString("status"), rs.getString("stage"), rs.getString("health"), rs.getString("priority"),
                rs.getDate("start_date") == null ? null : rs.getDate("start_date").toLocalDate(),
                rs.getDate("target_date") == null ? null : rs.getDate("target_date").toLocalDate(),
                rs.getInt("progress_pct"), dev, rs.getString("dev_substage"),
                rs.getInt("open_blockers"), rs.getInt("open_challenges"),
                top == null ? null : switch (top) { case 4 -> "CRITICAL"; case 3 -> "HIGH"; case 2 -> "MEDIUM"; default -> "LOW"; },
                last == null ? null : last.toInstant(), List.of(), isLeader(me));
    }

    private static ProjectDto withTeam(ProjectDto p, List<MemberDto> team) {
        return new ProjectDto(p.id(), p.code(), p.name(), p.client(), p.description(), p.ownerId(), p.ownerName(), p.ownerManagerName(),
                p.status(), p.stage(), p.health(), p.priority(), p.startDate(), p.targetDate(), p.progressPct(),
                p.primaryDeveloper(), p.devSubstage(), p.openBlockers(), p.openChallenges(), p.topCriticality(), p.lastReportAt(),
                team, p.canEdit());
    }

    private void validate(ProjectBody b) {
        if (!STATUSES.contains(b.status())) throw ApiException.badRequest("Unknown status");
        if (!STAGES.contains(b.stage())) throw ApiException.badRequest("Unknown stage");
        if (!HEALTHS.contains(b.health())) throw ApiException.badRequest("Unknown health");
        if (!PRIORITIES.contains(b.priority())) throw ApiException.badRequest("Unknown priority");
        if (b.startDate() != null && b.targetDate() != null && b.targetDate().isBefore(b.startDate())) {
            throw ApiException.badRequest("The target date is before the start date");
        }
        if (b.ownerId() != null) {
            Integer n = jdbc.queryForObject("select count(*) from users where id = ?", Integer.class, b.ownerId());
            if (n == null || n == 0) throw ApiException.badRequest("Owner does not exist");
        }
        if (b.primaryDeveloperId() != null) {
            Integer n = jdbc.queryForObject("select count(*) from users where id = ?", Integer.class, b.primaryDeveloperId());
            if (n == null || n == 0) throw ApiException.badRequest("Primary developer does not exist");
        }
    }

    private static void checkDates(AllocationBody b) {
        if (b.endDate() != null && b.endDate().isBefore(b.startDate())) throw ApiException.badRequest("The end date is before the start date");
    }

    private static Date date(LocalDate d) { return d == null ? null : Date.valueOf(d); }
    private static String blank(String s) { return s == null || s.isBlank() ? null : s.trim(); }
    private static String label(String stage) {
        return switch (stage) { case "UAT" -> "UAT"; case "LIVE" -> "Live"; default -> stage.charAt(0) + stage.substring(1).toLowerCase(); };
    }
}
