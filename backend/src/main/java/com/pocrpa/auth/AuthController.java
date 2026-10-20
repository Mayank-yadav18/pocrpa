package com.pocrpa.auth;

import com.pocrpa.auth.AuthDtos.*;
import com.pocrpa.security.AuthUser;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService service;

    public AuthController(AuthService service) {
        this.service = service;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest r) {
        return service.login(r);
    }

    @PostMapping("/register")
    public MessageResponse register(@Valid @RequestBody RegisterRequest r) {
        return service.register(r);
    }

    @PostMapping("/forgot-password")
    public MessageResponse forgot(@Valid @RequestBody ForgotPasswordRequest r) {
        return service.forgotPassword(r);
    }

    @PostMapping("/reset-password")
    public MessageResponse reset(@Valid @RequestBody ResetPasswordRequest r) {
        return service.resetPassword(r);
    }

    @PostMapping("/change-password")
    public MessageResponse change(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody ChangePasswordRequest r) {
        service.changePassword(me.id(), r);
        return new MessageResponse("Password changed");
    }

    /** Logout is handled in the browser (it discards the token). We record it for the audit trail. */
    @PostMapping("/logout")
    public MessageResponse logout(@AuthenticationPrincipal AuthUser me) {
        service.auditLogout(me);
        return new MessageResponse("Logged out");
    }
}
