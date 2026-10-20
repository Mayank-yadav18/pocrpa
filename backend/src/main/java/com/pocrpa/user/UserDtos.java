package com.pocrpa.user;

import com.pocrpa.security.Role;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;

/** Request/response shapes for the user endpoints (what the browser sends and receives). */
public final class UserDtos {

    private UserDtos() { }

    /** What the browser sees about a user. Never contains the password. */
    public record UserDto(Long id, String employeeId, String fullName, String email, Role role,
                          String designation, Long teamId, String teamName,
                          Long managerId, String managerName, String aboutMe, String photoUrl,
                          String status, String workStatus, BigDecimal leaveBalance) { }

    public record CreateUserRequest(
            @NotBlank @Size(max = 30) String employeeId,
            @NotBlank @Size(max = 150) String fullName,
            @NotBlank @Email @Size(max = 190) String email,
            @NotBlank String password,
            @NotNull Role role,
            @Size(max = 100) String designation,
            Long teamId,
            Long managerId) { }

    /** Admin edit: every field optional, only the ones sent are changed. */
    public record AdminUpdateRequest(
            @Size(max = 150) String fullName,
            Role role,
            @Size(max = 100) String designation,
            Long teamId,
            Long managerId,
            String status,
            BigDecimal leaveBalance,
            Boolean clearTeam,
            Boolean clearManager) { }

    /** Self-service profile edit. */
    public record ProfileUpdateRequest(
            @NotBlank @Size(max = 150) String fullName,
            @Size(max = 100) String designation,
            @Size(max = 1000) String aboutMe) { }

    public record AdminResetPasswordRequest(@NotBlank String newPassword) { }

    public record TeamRequest(@NotBlank @Size(max = 100) String name, @Size(max = 500) String description) { }

    public record TeamDto(Long id, String name, String description, long memberCount) { }
}
