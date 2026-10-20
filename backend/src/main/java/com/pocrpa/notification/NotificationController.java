package com.pocrpa.notification;

import com.pocrpa.notification.NotificationService.NotificationDto;
import com.pocrpa.security.AuthUser;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService service;

    public NotificationController(NotificationService service) {
        this.service = service;
    }

    @GetMapping
    public List<NotificationDto> list(@AuthenticationPrincipal AuthUser me) { return service.latest(me.id()); }

    @GetMapping("/unread-count")
    public Map<String, Integer> unread(@AuthenticationPrincipal AuthUser me) { return Map.of("count", service.unread(me.id())); }

    @PostMapping("/{id}/read")
    public void read(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) { service.markRead(me.id(), id); }

    @PostMapping("/read-all")
    public void readAll(@AuthenticationPrincipal AuthUser me) { service.markAllRead(me.id()); }
}
