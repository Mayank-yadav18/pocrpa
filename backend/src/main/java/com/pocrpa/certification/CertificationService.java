package com.pocrpa.certification;

import com.pocrpa.audit.AuditService;
import com.pocrpa.certification.CertificationDtos.*;
import com.pocrpa.common.ApiException;
import com.pocrpa.common.FileStorageService;
import com.pocrpa.security.AuthUser;
import com.pocrpa.security.Role;
import com.pocrpa.user.UserService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Path;
import java.sql.Date;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Certifications with optional certificate upload (PDF or image) and expiry tracking. */
@Service
@Transactional
public class CertificationService {

    public static final int EXPIRING_DAYS = 60;
    private static final String FOLDER = "certificates";

    private static final String SELECT = """
            select c.id, c.user_id, u.full_name, c.name, c.provider, c.completion_date, c.expiry_date,
                   c.category_id, k.name as category_name, c.file_name, c.stored_file
            from certifications c
            join users u on u.id = c.user_id
            left join skill_categories k on k.id = c.category_id
            """;

    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate named;
    private final FileStorageService storage;
    private final UserService users;
    private final AuditService audit;

    public CertificationService(JdbcTemplate jdbc, NamedParameterJdbcTemplate named, FileStorageService storage,
                                UserService users, AuditService audit) {
        this.jdbc = jdbc;
        this.named = named;
        this.storage = storage;
        this.users = users;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<CertDto> listFor(AuthUser me, Long userId) {
        Long target = userId == null ? me.id() : userId;
        if (!target.equals(me.id())) users.requireCanView(me, target);
        return jdbc.query(SELECT + " where c.user_id = ? order by c.completion_date desc", (rs, i) -> map(rs), target);
    }

    /** Everyone in my reporting line (leaders): expiring and expired first. */
    @Transactional(readOnly = true)
    public List<CertDto> team(AuthUser me) {
        Set<Long> ids = users.visibleUserIds(me);
        return named.query(SELECT + " where c.user_id in (:ids) order by c.expiry_date asc nulls last, u.full_name",
                new MapSqlParameterSource("ids", ids), (rs, i) -> map(rs));
    }

    @Transactional(readOnly = true)
    public int attentionCount(Long userId) {
        Integer n = jdbc.queryForObject("select count(*) from certifications where user_id = ? and expiry_date is not null and expiry_date <= ?",
                Integer.class, userId, Date.valueOf(LocalDate.now().plusDays(EXPIRING_DAYS)));
        return n == null ? 0 : n;
    }

    @Transactional(readOnly = true)
    public int count(Long userId) {
        Integer n = jdbc.queryForObject("select count(*) from certifications where user_id = ?", Integer.class, userId);
        return n == null ? 0 : n;
    }

    public CertDto create(AuthUser me, CertBody b, MultipartFile file) {
        validate(b);
        String stored = null, original = null;
        if (file != null && !file.isEmpty()) {
            stored = storage.save(FOLDER, file, FileStorageService.IMAGES_AND_PDF);
            original = safeName(file.getOriginalFilename());
        }
        Long id = jdbc.queryForObject("""
                insert into certifications (user_id, name, provider, completion_date, expiry_date, category_id, file_name, stored_file, content_type)
                values (?, ?, ?, ?, ?, ?, ?, ?, ?) returning id
                """, Long.class, me.id(), b.name().trim(), b.provider().trim(), Date.valueOf(b.completionDate()),
                b.expiryDate() == null ? null : Date.valueOf(b.expiryDate()), b.categoryId(), original, stored,
                file == null ? null : file.getContentType());
        audit.log("CERT_ADDED", "certification", id, b.name());
        return one(id);
    }

    public CertDto update(AuthUser me, Long id, CertBody b) {
        validate(b);
        requireOwner(me, id);
        jdbc.update("update certifications set name = ?, provider = ?, completion_date = ?, expiry_date = ?, category_id = ? where id = ?",
                b.name().trim(), b.provider().trim(), Date.valueOf(b.completionDate()),
                b.expiryDate() == null ? null : Date.valueOf(b.expiryDate()), b.categoryId(), id);
        audit.log("CERT_UPDATED", "certification", id, b.name());
        return one(id);
    }

    /** Replace or add the certificate file of an existing certification. */
    public CertDto replaceFile(AuthUser me, Long id, MultipartFile file) {
        requireOwner(me, id);
        String old = jdbc.queryForObject("select stored_file from certifications where id = ?", String.class, id);
        String stored = storage.save(FOLDER, file, FileStorageService.IMAGES_AND_PDF);
        jdbc.update("update certifications set file_name = ?, stored_file = ?, content_type = ? where id = ?",
                safeName(file.getOriginalFilename()), stored, file.getContentType(), id);
        storage.deleteQuietly(FOLDER, old);
        return one(id);
    }

    public void delete(AuthUser me, Long id) {
        Long owner = requireOwner(me, id);
        String stored = jdbc.queryForObject("select stored_file from certifications where id = ?", String.class, id);
        jdbc.update("delete from certifications where id = ?", id);
        storage.deleteQuietly(FOLDER, stored);
        audit.log("CERT_DELETED", "certification", id, "owner=" + owner);
    }

    /** The file may be opened by its owner and by people above them in the reporting line. */
    @Transactional(readOnly = true)
    public Map<String, Object> fileInfo(AuthUser me, Long id) {
        Map<String, Object> row;
        try {
            row = jdbc.queryForMap("select user_id, file_name, stored_file, content_type from certifications where id = ?", id);
        } catch (org.springframework.dao.EmptyResultDataAccessException e) {
            throw ApiException.notFound("Certification not found");
        }
        Long owner = ((Number) row.get("user_id")).longValue();
        if (!owner.equals(me.id())) users.requireCanView(me, owner);
        if (row.get("stored_file") == null) throw ApiException.notFound("No certificate file was uploaded");
        return row;
    }

    public Path filePath(String stored) { return storage.load(FOLDER, stored); }

    // ---------------- helpers ----------------

    private Long requireOwner(AuthUser me, Long id) {
        Long owner = jdbc.query("select user_id from certifications where id = ?", rs -> rs.next() ? rs.getLong(1) : null, id);
        if (owner == null) throw ApiException.notFound("Certification not found");
        if (!owner.equals(me.id()) && me.role() != Role.ADMIN) throw ApiException.forbidden("You can only change your own certifications");
        return owner;
    }

    private void validate(CertBody b) {
        if (b.completionDate().isAfter(LocalDate.now())) throw ApiException.badRequest("Completion date cannot be in the future");
        if (b.expiryDate() != null && b.expiryDate().isBefore(b.completionDate())) throw ApiException.badRequest("Expiry date must be after the completion date");
        if (b.categoryId() != null) {
            Integer n = jdbc.queryForObject("select count(*) from skill_categories where id = ?", Integer.class, b.categoryId());
            if (n == null || n == 0) throw ApiException.badRequest("Unknown skill category");
        }
    }

    private CertDto one(Long id) {
        return jdbc.queryForObject(SELECT + " where c.id = ?", (rs, i) -> map(rs), id);
    }

    private static CertDto map(java.sql.ResultSet rs) throws java.sql.SQLException {
        LocalDate expiry = rs.getDate("expiry_date") == null ? null : rs.getDate("expiry_date").toLocalDate();
        Integer days = expiry == null ? null : (int) ChronoUnit.DAYS.between(LocalDate.now(), expiry);
        String status = expiry == null ? "NO_EXPIRY" : days < 0 ? "EXPIRED" : days <= EXPIRING_DAYS ? "EXPIRING" : "ACTIVE";
        long category = rs.getLong("category_id");
        Long categoryId = rs.wasNull() ? null : category;
        return new CertDto(rs.getLong("id"), rs.getLong("user_id"), rs.getString("full_name"), rs.getString("name"),
                rs.getString("provider"), rs.getDate("completion_date").toLocalDate(), expiry, categoryId,
                rs.getString("category_name"), rs.getString("stored_file") != null, rs.getString("file_name"), status, days);
    }

    private static String safeName(String name) {
        if (name == null) return "certificate";
        String n = name.replaceAll("[\\\\/\\r\\n]", "_");
        return n.length() > 200 ? n.substring(n.length() - 200) : n;
    }
}
