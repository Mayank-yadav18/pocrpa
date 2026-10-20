package com.pocrpa.events;

import com.pocrpa.common.FileStorageService;
import com.pocrpa.events.EventDtos.*;
import com.pocrpa.security.AuthUser;
import jakarta.validation.Valid;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api")
public class EventController {

    private final EventService service;
    private final FileStorageService storage;

    public EventController(EventService service, FileStorageService storage) {
        this.service = service;
        this.storage = storage;
    }

    /** from / to are exact moments, e.g. 2026-10-01T00:00:00.000Z (the browser converts its local month to these). */
    @GetMapping("/events")
    public List<EventDto> list(@AuthenticationPrincipal AuthUser me,
                               @RequestParam Instant from,
                               @RequestParam Instant to) {
        return service.between(me, from, to);
    }

    @GetMapping("/events/upcoming")
    public List<EventDto> upcoming(@AuthenticationPrincipal AuthUser me, @RequestParam(defaultValue = "5") int limit) {
        return service.upcoming(me, limit);
    }

    @PostMapping("/events")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public EventDto create(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody EventBody body) { return service.create(me, body); }

    @PutMapping("/events/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public EventDto update(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @Valid @RequestBody EventBody body) { return service.update(me, id, body); }

    @DeleteMapping("/events/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public void delete(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) { service.delete(me, id); }

    @PostMapping("/events/{id}/rsvp")
    public EventDto rsvp(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @Valid @RequestBody RsvpBody body) { return service.rsvp(me, id, body); }

    @GetMapping("/events/{id}/attendees")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public List<AttendeeDto> attendees(@PathVariable Long id) { return service.attendees(id); }

    @PostMapping(value = "/events/{id}/poster", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public EventDto setPoster(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @RequestParam("file") MultipartFile file) { return service.setPoster(me, id, file); }

    @DeleteMapping("/events/{id}/poster")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public EventDto removePoster(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) { return service.removePoster(me, id); }

    /** Posters are public pictures (an <img> tag cannot send a login token), like profile photos. */
    @GetMapping("/public/event-posters/{name}")
    public ResponseEntity<Resource> poster(@PathVariable String name) throws java.io.IOException {
        Path p = storage.load("posters", name);
        String type = Files.probeContentType(p);
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePublic())
                .contentType(type == null ? MediaType.APPLICATION_OCTET_STREAM : MediaType.parseMediaType(type)).body(new FileSystemResource(p));
    }
}
