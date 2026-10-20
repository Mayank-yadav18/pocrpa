package com.pocrpa.auth;

import com.pocrpa.audit.AuditService;
import com.pocrpa.common.ApiException;
import com.pocrpa.common.PasswordPolicy;
import com.pocrpa.config.AppProperties;
import com.pocrpa.security.JwtService;
import com.pocrpa.security.Role;
import com.pocrpa.auth.AuthDtos.*;
import com.pocrpa.user.User;
import com.pocrpa.user.UserRepository;
import com.pocrpa.user.UserService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

@Service
// noRollbackFor: a failed login throws ApiException, but we still must SAVE the failed-attempt counter and audit row.
@Transactional(noRollbackFor = ApiException.class)
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository users;
    private final UserService userService;
    private final PasswordResetTokenRepository resetTokens;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final AuditService audit;
    private final AppProperties props;

    public AuthService(UserRepository users, UserService userService, PasswordResetTokenRepository resetTokens,
                       PasswordEncoder encoder, JwtService jwt, AuditService audit, AppProperties props) {
        this.users = users;
        this.userService = userService;
        this.resetTokens = resetTokens;
        this.encoder = encoder;
        this.jwt = jwt;
        this.audit = audit;
        this.props = props;
    }

    public LoginResponse login(LoginRequest r) {
        String login = r.login().trim();
        User u = users.findByEmailIgnoreCase(login)
                .or(() -> users.findByEmployeeIdIgnoreCase(login))
                .orElse(null);

        // Same message for "unknown user" and "wrong password" so attackers cannot probe for accounts.
        if (u == null) {
            audit.logAs(null, login, "LOGIN_FAILED", "User", null, "unknown account");
            throw ApiException.unauthorized("Invalid login or password");
        }
        if (!"ACTIVE".equals(u.getStatus())) {
            audit.logAs(u.getId(), u.getEmail(), "LOGIN_FAILED", "User", u.getId(), "inactive account");
            throw ApiException.unauthorized("This account is inactive. Please contact an administrator.");
        }
        if (u.getLockedUntil() != null && u.getLockedUntil().isAfter(Instant.now())) {
            throw ApiException.unauthorized("Too many failed attempts. Try again in a few minutes.");
        }
        if (!encoder.matches(r.password(), u.getPasswordHash())) {
            int attempts = u.getFailedAttempts() + 1;
            u.setFailedAttempts(attempts);
            if (attempts >= props.getMaxFailedLogins()) {
                u.setLockedUntil(Instant.now().plus(Duration.ofMinutes(props.getLockoutMinutes())));
                u.setFailedAttempts(0);
                audit.logAs(u.getId(), u.getEmail(), "ACCOUNT_LOCKED", "User", u.getId(), "too many failed logins");
            }
            users.save(u);
            audit.logAs(u.getId(), u.getEmail(), "LOGIN_FAILED", "User", u.getId(), "wrong password");
            throw ApiException.unauthorized("Invalid login or password");
        }

        u.setFailedAttempts(0);
        u.setLockedUntil(null);
        u.setLastLoginAt(Instant.now());
        users.save(u);
        audit.logAs(u.getId(), u.getEmail(), "LOGIN_SUCCESS", "User", u.getId(), null);
        return new LoginResponse(jwt.createToken(u.getId(), u.getEmail(), u.getRole()),
                jwt.expirySeconds(), userService.toDto(u));
    }

    /** Self-registration: always creates an Individual Contributor. An admin can promote them later. */
    public MessageResponse register(RegisterRequest r) {
        if (!props.isRegistrationEnabled()) {
            throw ApiException.forbidden("Self-registration is disabled. Please ask an administrator.");
        }
        PasswordPolicy.check(r.password());
        if (users.existsByEmailIgnoreCase(r.email().trim())) throw ApiException.conflict("This email is already registered");
        if (users.existsByEmployeeIdIgnoreCase(r.employeeId().trim())) throw ApiException.conflict("This employee ID is already registered");
        User u = new User();
        u.setEmployeeId(r.employeeId().trim());
        u.setFullName(r.fullName().trim());
        u.setEmail(r.email().trim().toLowerCase());
        u.setPasswordHash(encoder.encode(r.password()));
        u.setRole(Role.INDIVIDUAL_CONTRIBUTOR);
        u.setDesignation(r.designation());
        users.save(u);
        audit.logAs(u.getId(), u.getEmail(), "USER_REGISTERED", "User", u.getId(), null);
        return new MessageResponse("Account created. You can log in now.");
    }

    public void changePassword(Long userId, ChangePasswordRequest r) {
        User u = userService.find(userId);
        if (!encoder.matches(r.currentPassword(), u.getPasswordHash())) {
            throw ApiException.badRequest("Current password is incorrect");
        }
        PasswordPolicy.check(r.newPassword());
        u.setPasswordHash(encoder.encode(r.newPassword()));
        users.save(u);
        audit.logAs(u.getId(), u.getEmail(), "PASSWORD_CHANGED", "User", u.getId(), null);
    }

    /**
     * Forgot password. There is no email server on a private intranet by default, so the reset
     * link is written to the application log (and the admin can also set a new password from the
     * Users screen). The answer is always the same, whether the email exists or not.
     */
    public MessageResponse forgotPassword(ForgotPasswordRequest r) {
        users.findByEmailIgnoreCase(r.email().trim()).filter(u -> "ACTIVE".equals(u.getStatus())).ifPresent(u -> {
            byte[] raw = new byte[32];
            RANDOM.nextBytes(raw);
            String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
            PasswordResetToken t = new PasswordResetToken();
            t.setUserId(u.getId());
            t.setTokenHash(sha256(token));
            t.setExpiresAt(Instant.now().plus(Duration.ofMinutes(30)));
            resetTokens.save(t);
            audit.logAs(u.getId(), u.getEmail(), "PASSWORD_RESET_REQUESTED", "User", u.getId(), null);
            log.info("PASSWORD RESET LINK for {} : {}/reset-password?token={}", u.getEmail(), props.getBaseUrl(), token);
        });
        return new MessageResponse("If that email is registered, a reset link has been generated. Contact your administrator to receive it.");
    }

    public MessageResponse resetPassword(ResetPasswordRequest r) {
        PasswordPolicy.check(r.newPassword());
        PasswordResetToken t = resetTokens.findByTokenHash(sha256(r.token()))
                .filter(x -> !x.isUsed() && x.getExpiresAt().isAfter(Instant.now()))
                .orElseThrow(() -> ApiException.badRequest("This reset link is invalid or has expired"));
        User u = userService.find(t.getUserId());
        u.setPasswordHash(encoder.encode(r.newPassword()));
        u.setFailedAttempts(0);
        u.setLockedUntil(null);
        users.save(u);
        t.setUsed(true);
        resetTokens.save(t);
        audit.logAs(u.getId(), u.getEmail(), "PASSWORD_RESET_DONE", "User", u.getId(), null);
        return new MessageResponse("Password updated. You can log in now.");
    }

    public void auditLogout(com.pocrpa.security.AuthUser me) {
        audit.logAs(me.id(), me.email(), "LOGOUT", "User", me.id(), null);
    }

    private static String sha256(String s) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
