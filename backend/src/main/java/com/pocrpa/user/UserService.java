package com.pocrpa.user;

import com.pocrpa.audit.AuditService;
import com.pocrpa.common.ApiException;
import com.pocrpa.common.FileStorageService;
import com.pocrpa.common.PasswordPolicy;
import com.pocrpa.security.AuthUser;
import com.pocrpa.security.Role;
import com.pocrpa.user.UserDtos.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional
public class UserService {

    private final UserRepository users;
    private final TeamRepository teams;
    private final PasswordEncoder encoder;
    private final AuditService audit;
    private final FileStorageService storage;

    public UserService(UserRepository users, TeamRepository teams, PasswordEncoder encoder,
                       AuditService audit, FileStorageService storage) {
        this.users = users;
        this.teams = teams;
        this.encoder = encoder;
        this.audit = audit;
        this.storage = storage;
    }

    // ------------------------------------------------------------------
    // Visibility: who may I look at?  (reused by every module later)
    // ------------------------------------------------------------------

    /** Ids of the people the current user is allowed to see (always includes themselves). */
    @Transactional(readOnly = true)
    public Set<Long> visibleUserIds(AuthUser me) {
        Set<Long> ids = new HashSet<>();
        ids.add(me.id());
        switch (me.role()) {
            case ADMIN -> users.findAll().forEach(u -> ids.add(u.getId()));
            case DIRECTOR, MANAGER, LEAD -> ids.addAll(users.findAllSubordinateIds(me.id()));
            default -> { }
        }
        return ids;
    }

    /** Throws 403 unless the current user may view data belonging to targetUserId. */
    @Transactional(readOnly = true)
    public void requireCanView(AuthUser me, Long targetUserId) {
        if (!visibleUserIds(me).contains(targetUserId)) {
            throw ApiException.forbidden("You cannot view this person's data");
        }
    }

    // ------------------------------------------------------------------
    // Queries
    // ------------------------------------------------------------------

    @Transactional(readOnly = true)
    public UserDto getMe(AuthUser me) {
        return toDto(find(me.id()));
    }

    @Transactional(readOnly = true)
    public List<UserDto> listVisible(AuthUser me) {
        Set<Long> ids = visibleUserIds(me);
        return toDtos(users.findAllById(ids).stream()
                .sorted(Comparator.comparing(User::getFullName, String.CASE_INSENSITIVE_ORDER)).toList());
    }

    /** Light list used by dropdowns (manager picker). Admin only. */
    @Transactional(readOnly = true)
    public List<UserDto> listAll() {
        return toDtos(users.findAll().stream()
                .sorted(Comparator.comparing(User::getFullName, String.CASE_INSENSITIVE_ORDER)).toList());
    }

    @Transactional(readOnly = true)
    public UserDto getVisible(AuthUser me, Long id) {
        requireCanView(me, id);
        return toDto(find(id));
    }

    // ------------------------------------------------------------------
    // Commands
    // ------------------------------------------------------------------

    public UserDto create(CreateUserRequest r) {
        PasswordPolicy.check(r.password());
        assertUnique(r.email(), r.employeeId());
        validateRefs(r.teamId(), r.managerId(), null);
        User u = new User();
        u.setEmployeeId(r.employeeId().trim());
        u.setFullName(r.fullName().trim());
        u.setEmail(r.email().trim().toLowerCase());
        u.setPasswordHash(encoder.encode(r.password()));
        u.setRole(r.role());
        u.setDesignation(r.designation());
        u.setTeamId(r.teamId());
        u.setManagerId(r.managerId());
        users.save(u);
        audit.log("USER_CREATED", "User", u.getId(), "email=" + u.getEmail() + " role=" + u.getRole());
        return toDto(u);
    }

    public UserDto adminUpdate(Long id, AdminUpdateRequest r, AuthUser me) {
        User u = find(id);
        if (r.fullName() != null && !r.fullName().isBlank()) u.setFullName(r.fullName().trim());
        if (r.designation() != null) u.setDesignation(r.designation());
        if (r.role() != null) {
            if (u.getId().equals(me.id()) && r.role() != Role.ADMIN) {
                throw ApiException.badRequest("You cannot remove your own admin role");
            }
            u.setRole(r.role());
        }
        if (Boolean.TRUE.equals(r.clearTeam())) u.setTeamId(null);
        else if (r.teamId() != null) u.setTeamId(r.teamId());
        if (Boolean.TRUE.equals(r.clearManager())) u.setManagerId(null);
        else if (r.managerId() != null) u.setManagerId(r.managerId());
        if (r.status() != null) {
            if (!Set.of("ACTIVE", "INACTIVE").contains(r.status())) throw ApiException.badRequest("Invalid status");
            if (u.getId().equals(me.id()) && "INACTIVE".equals(r.status())) {
                throw ApiException.badRequest("You cannot deactivate yourself");
            }
            u.setStatus(r.status());
        }
        if (r.leaveBalance() != null) u.setLeaveBalance(r.leaveBalance());
        validateRefs(u.getTeamId(), u.getManagerId(), u.getId());
        users.save(u);
        audit.log("USER_UPDATED", "User", u.getId(), "role=" + u.getRole() + " status=" + u.getStatus());
        return toDto(u);
    }

    /** Permanently removes a user and everything that belongs to them (attendance, leave, skills...). Admin only. */
    public void adminDelete(Long id, AuthUser me) {
        User u = find(id);
        if (u.getId().equals(me.id())) throw ApiException.badRequest("You cannot delete your own account");
        if (u.getRole() == Role.ADMIN && users.countByRole(Role.ADMIN) <= 1) {
            throw ApiException.badRequest("You cannot delete the last administrator");
        }
        String email = u.getEmail();
        String photo = u.getPhotoFile();
        users.delete(u);
        users.flush();
        storage.deleteQuietly("photos", photo);
        audit.log("USER_DELETED", "User", id, "email=" + email);
    }

    public UserDto updateProfile(AuthUser me, ProfileUpdateRequest r) {
        User u = find(me.id());
        u.setFullName(r.fullName().trim());
        u.setDesignation(r.designation());
        u.setAboutMe(r.aboutMe());
        users.save(u);
        audit.log("PROFILE_UPDATED", "User", u.getId(), null);
        return toDto(u);
    }

    public UserDto uploadPhoto(AuthUser me, MultipartFile file) {
        User u = find(me.id());
        String stored = storage.save("photos", file, FileStorageService.IMAGES);
        storage.deleteQuietly("photos", u.getPhotoFile());
        u.setPhotoFile(stored);
        users.save(u);
        audit.log("PHOTO_UPDATED", "User", u.getId(), null);
        return toDto(u);
    }

    public void adminResetPassword(Long id, String newPassword) {
        PasswordPolicy.check(newPassword);
        User u = find(id);
        u.setPasswordHash(encoder.encode(newPassword));
        u.setFailedAttempts(0);
        u.setLockedUntil(null);
        users.save(u);
        audit.log("PASSWORD_RESET_BY_ADMIN", "User", id, null);
    }

    // ---------------- teams -------------------------------------------

    @Transactional(readOnly = true)
    public List<TeamDto> listTeams() {
        Map<Long, Long> counts = users.findAll().stream().filter(u -> u.getTeamId() != null)
                .collect(Collectors.groupingBy(User::getTeamId, Collectors.counting()));
        return teams.findAll().stream()
                .sorted(Comparator.comparing(Team::getName, String.CASE_INSENSITIVE_ORDER))
                .map(t -> new TeamDto(t.getId(), t.getName(), t.getDescription(), counts.getOrDefault(t.getId(), 0L)))
                .toList();
    }

    public TeamDto createTeam(TeamRequest r) {
        if (teams.findByNameIgnoreCase(r.name().trim()).isPresent()) {
            throw ApiException.conflict("A team with this name already exists");
        }
        Team t = new Team();
        t.setName(r.name().trim());
        t.setDescription(r.description());
        teams.save(t);
        audit.log("TEAM_CREATED", "Team", t.getId(), t.getName());
        return new TeamDto(t.getId(), t.getName(), t.getDescription(), 0);
    }

    // ------------------------------------------------------------------
    // helpers
    // ------------------------------------------------------------------

    public User find(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User not found"));
    }

    private void assertUnique(String email, String employeeId) {
        if (users.existsByEmailIgnoreCase(email.trim())) throw ApiException.conflict("This email is already registered");
        if (users.existsByEmployeeIdIgnoreCase(employeeId.trim())) throw ApiException.conflict("This employee ID is already registered");
    }

    private void validateRefs(Long teamId, Long managerId, Long selfId) {
        if (teamId != null && !teams.existsById(teamId)) throw ApiException.badRequest("Team does not exist");
        if (managerId != null) {
            if (!users.existsById(managerId)) throw ApiException.badRequest("Manager does not exist");
            if (managerId.equals(selfId)) throw ApiException.badRequest("A person cannot be their own manager");
            // prevent loops: the chosen manager must not already report (indirectly) to this user
            if (selfId != null && users.findAllSubordinateIds(selfId).contains(managerId)) {
                throw ApiException.badRequest("This would create a reporting loop");
            }
        }
    }

    public UserDto toDto(User u) {
        return toDtos(List.of(u)).get(0);
    }

    public List<UserDto> toDtos(Collection<User> list) {
        Map<Long, String> teamNames = teams.findAll().stream().collect(Collectors.toMap(Team::getId, Team::getName));
        Map<Long, String> userNames = users.findAll().stream().collect(Collectors.toMap(User::getId, User::getFullName));
        return list.stream().map(u -> new UserDto(
                u.getId(), u.getEmployeeId(), u.getFullName(), u.getEmail(), u.getRole(),
                u.getDesignation(), u.getTeamId(), teamNames.get(u.getTeamId()),
                u.getManagerId(), userNames.get(u.getManagerId()), u.getAboutMe(),
                u.getPhotoFile() == null ? null : "/api/public/photos/" + u.getPhotoFile(),
                u.getStatus(), u.getWorkStatus(), u.getLeaveBalance())).toList();
    }
}
