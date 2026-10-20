package com.pocrpa.audit;

import com.pocrpa.security.AuthUser;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Audit trail. Call audit.log("ACTION", "Entity", id, "details") whenever something
 * important happens. Written to the audit_logs table AND to logs/audit.log.
 * Never throws: a logging problem must not break the user's action.
 */
@Service
public class AuditService {

    private static final Logger AUDIT = LoggerFactory.getLogger("AUDIT");
    private static final Logger log = LoggerFactory.getLogger(AuditService.class);

    private final AuditLogRepository repo;

    public AuditService(AuditLogRepository repo) {
        this.repo = repo;
    }

    /** Logs as the currently logged-in user. */
    public void log(String action, String entity, Object entityId, String details) {
        Long uid = null;
        String email = "anonymous";
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthUser u) {
            uid = u.id();
            email = u.email();
        }
        write(uid, email, action, entity, entityId, details);
    }

    /** Logs on behalf of a known user (e.g. during login, before the security context exists). */
    public void logAs(Long userId, String email, String action, String entity, Object entityId, String details) {
        write(userId, email, action, entity, entityId, details);
    }

    private void write(Long uid, String email, String action, String entity, Object entityId, String details) {
        String ip = clientIp();
        try {
            AuditLog row = new AuditLog();
            row.setUserId(uid);
            row.setUserEmail(email);
            row.setAction(action);
            row.setEntity(entity);
            row.setEntityId(entityId == null ? null : String.valueOf(entityId));
            row.setDetails(details == null ? null : details.substring(0, Math.min(details.length(), 1000)));
            row.setIpAddress(ip);
            repo.save(row);
        } catch (Exception e) {
            log.error("Could not save audit row", e);
        }
        AUDIT.info("user={} action={} entity={} id={} ip={} details={}", email, action, entity, entityId, ip, details);
    }

    private String clientIp() {
        try {
            var attrs = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
            return attrs == null ? null : attrs.getRequest().getRemoteAddr();
        } catch (Exception e) {
            return null;
        }
    }
}
