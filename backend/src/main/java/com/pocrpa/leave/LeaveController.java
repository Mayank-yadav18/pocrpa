package com.pocrpa.leave;

import com.pocrpa.leave.LeaveDtos.*;
import com.pocrpa.security.AuthUser;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api")
public class LeaveController {

    private final LeaveService service;

    public LeaveController(LeaveService service) {
        this.service = service;
    }

    @GetMapping("/leave/my")
    public List<LeaveDto> mine(@AuthenticationPrincipal AuthUser me) {
        return service.myRequests(me);
    }

    @PostMapping("/leave")
    public LeaveDto request(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody LeaveRequestBody body) {
        return service.request(me, body);
    }

    @PostMapping("/leave/{id}/cancel")
    public LeaveDto cancel(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        return service.cancel(me, id);
    }

    @GetMapping("/leave/approvals")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER')")
    public List<LeaveDto> approvals(@AuthenticationPrincipal AuthUser me) {
        return service.approvals(me);
    }

    @PostMapping("/leave/{id}/decision")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER')")
    public LeaveDto decide(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @Valid @RequestBody DecisionBody body) {
        return service.decide(me, id, body);
    }

    @GetMapping("/leave/calendar")
    public CalendarResponse calendar(@AuthenticationPrincipal AuthUser me,
                                     @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                     @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.calendar(me, from, to);
    }

    @GetMapping("/holidays")
    public List<HolidayDto> holidays(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                     @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return service.holidayDtos(from, to);
    }

    @PostMapping("/admin/holidays")
    @PreAuthorize("hasRole('ADMIN')")
    public HolidayDto addHoliday(@Valid @RequestBody HolidayBody body) {
        return service.addHoliday(body);
    }

    @DeleteMapping("/admin/holidays/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public void deleteHoliday(@PathVariable Long id) {
        service.deleteHoliday(id);
    }
}
