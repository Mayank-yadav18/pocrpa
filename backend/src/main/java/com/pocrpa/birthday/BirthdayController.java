package com.pocrpa.birthday;

import com.pocrpa.birthday.BirthdayService.*;
import com.pocrpa.security.AuthUser;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class BirthdayController {

    private final BirthdayService service;

    public BirthdayController(BirthdayService service) { this.service = service; }

    @GetMapping("/birthdays")
    public List<BirthdayDto> all() { return service.all(); }

    @GetMapping("/birthdays/me")
    public MyBirthday mine(@AuthenticationPrincipal AuthUser me) { return service.mine(me); }

    @PutMapping("/birthdays/me")
    public MyBirthday set(@AuthenticationPrincipal AuthUser me, @RequestBody BirthdayBody body) { return service.set(me, body); }

    @DeleteMapping("/birthdays/me")
    public void clear(@AuthenticationPrincipal AuthUser me) { service.clear(me); }

    // ---- the name list (admin only) ----

    @GetMapping("/admin/birthdays")
    @PreAuthorize("hasRole('ADMIN')")
    public List<ListEntry> listEntries() { return service.listEntries(); }

    @PostMapping("/admin/birthdays")
    @PreAuthorize("hasRole('ADMIN')")
    public ListEntry addEntry(@RequestBody ListEntryBody body) { return service.addEntry(body); }

    @DeleteMapping("/admin/birthdays/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public void deleteEntry(@PathVariable Long id) { service.deleteEntry(id); }
}
