package com.pocrpa.auth;

import com.pocrpa.user.UserDtos.UserDto;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthDtos {

    private AuthDtos() { }

    /** "login" can be the email or the employee ID. */
    public record LoginRequest(@NotBlank String login, @NotBlank String password) { }

    public record LoginResponse(String token, long expiresInSeconds, UserDto user) { }

    public record RegisterRequest(
            @NotBlank @Size(max = 30) String employeeId,
            @NotBlank @Size(max = 150) String fullName,
            @NotBlank @Email @Size(max = 190) String email,
            @NotBlank String password,
            @Size(max = 100) String designation) { }

    public record ForgotPasswordRequest(@NotBlank @Email String email) { }

    public record ResetPasswordRequest(@NotBlank String token, @NotBlank String newPassword) { }

    public record ChangePasswordRequest(@NotBlank String currentPassword, @NotBlank String newPassword) { }

    public record MessageResponse(String message) { }
}
