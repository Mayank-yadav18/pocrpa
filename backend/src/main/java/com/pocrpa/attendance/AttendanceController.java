package com.pocrpa.attendance;

import com.pocrpa.attendance.AttendanceDtos.*;
import com.pocrpa.security.AuthUser;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/attendance")
public class AttendanceController {

    private final AttendanceService service;

    public AttendanceController(AttendanceService service) {
        this.service = service;
    }

    /** Own entries by default. Leaders may pass userId of someone in their reporting tree. */
    @GetMapping
    public List<EntryDto> list(@AuthenticationPrincipal AuthUser me,
                               @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                               @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                               @RequestParam(required = false) Long userId) {
        return service.list(me, userId, from, to);
    }

    @PostMapping
    public EntryDto create(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody EntryRequest body) {
        return service.create(me, body);
    }

    @PutMapping("/{id}")
    public EntryDto update(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @Valid @RequestBody EntryRequest body) {
        return service.update(me, id, body);
    }

    @DeleteMapping("/{id}")
    public void delete(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        service.delete(me, id);
    }

    @GetMapping("/team")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public TeamResponse team(@AuthenticationPrincipal AuthUser me,
                             @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                             @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.team(me, from, to);
    }
}
