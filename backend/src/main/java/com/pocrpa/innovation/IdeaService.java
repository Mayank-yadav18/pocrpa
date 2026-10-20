package com.pocrpa.innovation;

import com.pocrpa.audit.AuditService;
import com.pocrpa.common.ApiException;
import com.pocrpa.common.FileStorageService;
import com.pocrpa.innovation.IdeaDtos.*;
import com.pocrpa.notification.NotificationService;
import com.pocrpa.security.AuthUser;
import com.pocrpa.security.Role;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.nio.file.Path;
import java.util.*;

/**
 * Innovation bank. Everyone can read all ideas (it is a team-wide board); only the author edits an idea, and only
 * while it is still SUBMITTED. Reviewers (Admin / Director / Manager) move it through the workflow:
 * SUBMITTED -> UNDER_REVIEW -> APPROVED -> IMPLEMENTED, with REJECTED possible before IMPLEMENTED.
 */
@Service
@Transactional
public class IdeaService {

    private static final String FOLDER = "ideas";
    private static final int MAX_ATTACHMENTS = 5;

    private static final Map<String, Set<String>> FLOW = Map.of(
            "SUBMITTED", Set.of("UNDER_REVIEW", "REJECTED"),
            "UNDER_REVIEW", Set.of("APPROVED", "REJECTED"),
            "APPROVED", Set.of("IMPLEMENTED", "REJECTED"),
            "IMPLEMENTED", Set.of(),
            "REJECTED", Set.of("UNDER_REVIEW"));

    private static final String SELECT = """
            select i.id, i.title, i.problem, i.solution, i.benefits, i.estimated_savings, i.technology, i.status,
                   i.submitted_by, u.full_name, i.created_at, i.updated_at
            from ideas i join users u on u.id = i.submitted_by
            """;

    private final JdbcTemplate jdbc;
    private final FileStorageService storage;
    private final NotificationService notifications;
    private final AuditService audit;

    public IdeaService(JdbcTemplate jdbc, FileStorageService storage, NotificationService notifications, AuditService audit) {
        this.jdbc = jdbc;
        this.storage = storage;
        this.notifications = notifications;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<IdeaDto> list(String status, boolean mineOnly, AuthUser me) {
        StringBuilder sql = new StringBuilder(SELECT).append(" where 1=1");
        List<Object> args = new ArrayList<>();
        if (status != null && !status.isBlank()) { sql.append(" and i.status = ?"); args.add(status); }
        if (mineOnly) { sql.append(" and i.submitted_by = ?"); args.add(me.id()); }
        sql.append(" order by i.created_at desc");
        List<IdeaDto> ideas = jdbc.query(sql.toString(), (rs, i) -> map(rs), args.toArray());
        return withAttachments(ideas);
    }

    @Transactional(readOnly = true)
    public IdeaDto get(Long id) {
        IdeaDto idea = one(id);
        List<HistoryDto> history = jdbc.query("""
                select h.from_status, h.to_status, u.full_name, h.comment, h.changed_at
                from idea_status_history h left join users u on u.id = h.changed_by
                where h.idea_id = ? order by h.changed_at, h.id
                """, (rs, i) -> new HistoryDto(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getTimestamp(5).toInstant()), id);
        IdeaDto withA = withAttachments(List.of(idea)).get(0);
        return new IdeaDto(withA.id(), withA.title(), withA.problem(), withA.solution(), withA.benefits(), withA.estimatedSavings(),
                withA.technology(), withA.status(), withA.submittedBy(), withA.submittedByName(), withA.createdAt(), withA.updatedAt(),
                withA.attachments(), history);
    }

    public IdeaDto create(AuthUser me, IdeaBody b) {
        Long id = jdbc.queryForObject("""
                insert into ideas (submitted_by, title, problem, solution, benefits, estimated_savings, technology)
                values (?, ?, ?, ?, ?, ?, ?) returning id
                """, Long.class, me.id(), b.title().trim(), b.problem().trim(), b.solution().trim(), blankToNull(b.benefits()), b.estimatedSavings(), blankToNull(b.technology()));
        jdbc.update("insert into idea_status_history (idea_id, from_status, to_status, changed_by) values (?, null, 'SUBMITTED', ?)", id, me.id());
        audit.log("IDEA_SUBMITTED", "idea", id, b.title());
        // let the reviewers know
        List<Long> reviewers = jdbc.queryForList("select id from users where role in ('ADMIN','DIRECTOR','MANAGER') and status = 'ACTIVE' and id <> ?", Long.class, me.id());
        notifications.notifyAll(reviewers, "New idea: " + b.title(), "Submitted by " + me.fullName(), "/innovation");
        return get(id);
    }

    public IdeaDto update(AuthUser me, Long id, IdeaBody b) {
        IdeaDto idea = one(id);
        if (!idea.submittedBy().equals(me.id())) throw ApiException.forbidden("Only the author can edit an idea");
        if (!"SUBMITTED".equals(idea.status())) throw ApiException.conflict("An idea can only be edited before review starts");
        jdbc.update("update ideas set title = ?, problem = ?, solution = ?, benefits = ?, estimated_savings = ?, technology = ?, updated_at = now() where id = ?",
                b.title().trim(), b.problem().trim(), b.solution().trim(), blankToNull(b.benefits()), b.estimatedSavings(), blankToNull(b.technology()), id);
        audit.log("IDEA_UPDATED", "idea", id, b.title());
        return get(id);
    }

    public void delete(AuthUser me, Long id) {
        IdeaDto idea = one(id);
        boolean owner = idea.submittedBy().equals(me.id());
        if (me.role() != Role.ADMIN && !(owner && "SUBMITTED".equals(idea.status()))) {
            throw ApiException.forbidden("Only the author (before review) or an admin can delete an idea");
        }
        List<String> files = jdbc.queryForList("select stored_file from idea_attachments where idea_id = ?", String.class, id);
        jdbc.update("delete from ideas where id = ?", id);
        files.forEach(f -> storage.deleteQuietly(FOLDER, f));
        audit.log("IDEA_DELETED", "idea", id, idea.title());
    }

    public IdeaDto changeStatus(AuthUser me, Long id, StatusBody b) {
        IdeaDto idea = one(id);
        String to = b.status().toUpperCase();
        if (!FLOW.containsKey(to)) throw ApiException.badRequest("Unknown status");
        if (!FLOW.get(idea.status()).contains(to)) throw ApiException.conflict("An idea cannot move from " + idea.status() + " to " + to);
        if ("REJECTED".equals(to) && (b.comment() == null || b.comment().isBlank())) throw ApiException.badRequest("Please give a reason when rejecting an idea");
        if (idea.submittedBy().equals(me.id()) && me.role() != Role.ADMIN) throw ApiException.forbidden("You cannot review your own idea");
        jdbc.update("update ideas set status = ?, updated_at = now() where id = ?", to, id);
        jdbc.update("insert into idea_status_history (idea_id, from_status, to_status, changed_by, comment) values (?, ?, ?, ?, ?)",
                id, idea.status(), to, me.id(), blankToNull(b.comment()));
        notifications.notify(idea.submittedBy(), "Your idea is now " + to.replace('_', ' ').toLowerCase(),
                idea.title() + (b.comment() == null || b.comment().isBlank() ? "" : " - " + b.comment()), "/innovation");
        audit.log("IDEA_STATUS", "idea", id, idea.status() + " -> " + to);
        return get(id);
    }

    // ---------------- attachments ----------------

    public IdeaDto addAttachment(AuthUser me, Long id, MultipartFile file) {
        IdeaDto idea = one(id);
        if (!idea.submittedBy().equals(me.id()) && me.role() != Role.ADMIN) throw ApiException.forbidden("Only the author can attach files");
        Integer n = jdbc.queryForObject("select count(*) from idea_attachments where idea_id = ?", Integer.class, id);
        if (n != null && n >= MAX_ATTACHMENTS) throw ApiException.badRequest("An idea can have at most " + MAX_ATTACHMENTS + " attachments");
        String stored = storage.save(FOLDER, file, FileStorageService.IMAGES_AND_PDF);
        String name = file.getOriginalFilename() == null ? "attachment" : file.getOriginalFilename().replaceAll("[\\\\/\\r\\n]", "_");
        jdbc.update("insert into idea_attachments (idea_id, file_name, stored_file, content_type) values (?, ?, ?, ?)", id, name, stored, file.getContentType());
        return get(id);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> attachmentInfo(Long attachmentId) {
        try {
            return jdbc.queryForMap("select file_name, stored_file, content_type from idea_attachments where id = ?", attachmentId);
        } catch (org.springframework.dao.EmptyResultDataAccessException e) {
            throw ApiException.notFound("Attachment not found");
        }
    }

    public Path attachmentPath(String stored) { return storage.load(FOLDER, stored); }

    // ---------------- stats ----------------

    @Transactional(readOnly = true)
    public IdeaStats stats() {
        List<StatusCount> counts = jdbc.query("select status, count(*) from ideas group by status", (rs, i) -> new StatusCount(rs.getString(1), rs.getLong(2)));
        BigDecimal approved = sum("APPROVED"), implemented = sum("IMPLEMENTED");
        long total = counts.stream().mapToLong(StatusCount::count).sum();
        return new IdeaStats(counts, approved, implemented, total);
    }

    private BigDecimal sum(String status) {
        BigDecimal v = jdbc.queryForObject("select coalesce(sum(estimated_savings), 0) from ideas where status = ?", BigDecimal.class, status);
        return v == null ? BigDecimal.ZERO : v;
    }

    // ---------------- helpers ----------------

    private IdeaDto one(Long id) {
        List<IdeaDto> l = jdbc.query(SELECT + " where i.id = ?", (rs, i) -> map(rs), id);
        if (l.isEmpty()) throw ApiException.notFound("Idea not found");
        return l.get(0);
    }

    private List<IdeaDto> withAttachments(List<IdeaDto> ideas) {
        if (ideas.isEmpty()) return ideas;
        Map<Long, List<AttachmentDto>> byIdea = new HashMap<>();
        jdbc.query("select id, idea_id, file_name from idea_attachments order by id", rs -> {
            byIdea.computeIfAbsent(rs.getLong("idea_id"), k -> new ArrayList<>()).add(new AttachmentDto(rs.getLong("id"), rs.getString("file_name")));
        });
        List<IdeaDto> out = new ArrayList<>();
        for (IdeaDto i : ideas) {
            out.add(new IdeaDto(i.id(), i.title(), i.problem(), i.solution(), i.benefits(), i.estimatedSavings(), i.technology(), i.status(),
                    i.submittedBy(), i.submittedByName(), i.createdAt(), i.updatedAt(), byIdea.getOrDefault(i.id(), List.of()), i.history()));
        }
        return out;
    }

    private static IdeaDto map(java.sql.ResultSet rs) throws java.sql.SQLException {
        return new IdeaDto(rs.getLong("id"), rs.getString("title"), rs.getString("problem"), rs.getString("solution"), rs.getString("benefits"),
                rs.getBigDecimal("estimated_savings"), rs.getString("technology"), rs.getString("status"), rs.getLong("submitted_by"),
                rs.getString("full_name"), rs.getTimestamp("created_at").toInstant(), rs.getTimestamp("updated_at").toInstant(), List.of(), null);
    }

    private static String blankToNull(String s) { return s == null || s.isBlank() ? null : s.trim(); }
}
