package com.pocrpa.user;

import com.pocrpa.common.FileStorageService;
import com.pocrpa.security.AuthUser;
import com.pocrpa.user.UserDtos.*;
import jakarta.validation.Valid;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;

@RestController
@RequestMapping("/api")
public class UserController {

    private final UserService service;
    private final FileStorageService storage;

    public UserController(UserService service, FileStorageService storage) {
        this.service = service;
        this.storage = storage;
    }

    // ---- my own profile (every logged-in user) ------------------------

    @GetMapping("/me")
    public UserDto me(@AuthenticationPrincipal AuthUser me) {
        return service.getMe(me);
    }

    @PutMapping("/me")
    public UserDto updateMe(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody ProfileUpdateRequest r) {
        return service.updateProfile(me, r);
    }

    @PostMapping(value = "/me/photo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public UserDto uploadPhoto(@AuthenticationPrincipal AuthUser me, @RequestParam("file") MultipartFile file) {
        return service.uploadPhoto(me, file);
    }

    /** Profile photos are not secret, and <img> tags cannot send a token, so this URL is public. */
    @GetMapping("/public/photos/{name}")
    public ResponseEntity<Resource> photo(@PathVariable String name) throws java.io.IOException {
        Path p = storage.load("photos", name);
        String type = Files.probeContentType(p);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic())
                .contentType(type == null ? MediaType.APPLICATION_OCTET_STREAM : MediaType.parseMediaType(type))
                .body(new FileSystemResource(p));
    }

    // ---- people I may look at (leadership roles) ----------------------

    @GetMapping("/users")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public List<UserDto> list(@AuthenticationPrincipal AuthUser me) {
        return service.listVisible(me);
    }

    @GetMapping("/users/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public UserDto get(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        return service.getVisible(me, id);
    }

    // ---- administration (ADMIN only) ----------------------------------

    @GetMapping("/admin/users")
    @PreAuthorize("hasRole('ADMIN')")
    public List<UserDto> adminList() {
        return service.listAll();
    }

    @PostMapping("/admin/users")
    @PreAuthorize("hasRole('ADMIN')")
    public UserDto create(@Valid @RequestBody CreateUserRequest r) {
        return service.create(r);
    }

    @PutMapping("/admin/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public UserDto adminUpdate(@AuthenticationPrincipal AuthUser me, @PathVariable Long id,
                               @Valid @RequestBody AdminUpdateRequest r) {
        return service.adminUpdate(id, r, me);
    }

    @DeleteMapping("/admin/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public void adminDelete(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        service.adminDelete(id, me);
    }

    @PostMapping("/admin/users/{id}/reset-password")
    @PreAuthorize("hasRole('ADMIN')")
    public void adminReset(@PathVariable Long id, @Valid @RequestBody AdminResetPasswordRequest r) {
        service.adminResetPassword(id, r.newPassword());
    }

    // ---- teams ---------------------------------------------------------

    @GetMapping("/teams")
    public List<TeamDto> teams() {
        return service.listTeams();
    }

    @PostMapping("/admin/teams")
    @PreAuthorize("hasRole('ADMIN')")
    public TeamDto createTeam(@Valid @RequestBody TeamRequest r) {
        return service.createTeam(r);
    }
}
