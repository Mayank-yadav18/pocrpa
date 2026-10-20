package com.pocrpa.innovation;

import com.pocrpa.innovation.IdeaDtos.*;
import com.pocrpa.security.AuthUser;
import jakarta.validation.Valid;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ideas")
public class IdeaController {

    private final IdeaService service;

    public IdeaController(IdeaService service) {
        this.service = service;
    }

    @GetMapping
    public List<IdeaDto> list(@AuthenticationPrincipal AuthUser me, @RequestParam(required = false) String status,
                              @RequestParam(defaultValue = "false") boolean mine) {
        return service.list(status, mine, me);
    }

    @GetMapping("/stats")
    public IdeaStats stats() { return service.stats(); }

    @GetMapping("/{id}")
    public IdeaDto get(@PathVariable Long id) { return service.get(id); }

    @PostMapping
    public IdeaDto create(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody IdeaBody body) { return service.create(me, body); }

    @PutMapping("/{id}")
    public IdeaDto update(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @Valid @RequestBody IdeaBody body) { return service.update(me, id, body); }

    @DeleteMapping("/{id}")
    public void delete(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) { service.delete(me, id); }

    @PostMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER')")
    public IdeaDto status(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @Valid @RequestBody StatusBody body) {
        return service.changeStatus(me, id, body);
    }

    @PostMapping(value = "/{id}/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public IdeaDto attach(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return service.addAttachment(me, id, file);
    }

    @GetMapping("/attachments/{attachmentId}")
    public ResponseEntity<Resource> attachment(@PathVariable Long attachmentId) {
        Map<String, Object> info = service.attachmentInfo(attachmentId);
        String type = (String) info.get("content_type");
        return ResponseEntity.ok()
                .contentType(type == null ? MediaType.APPLICATION_OCTET_STREAM : MediaType.parseMediaType(type))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename((String) info.get("file_name"), StandardCharsets.UTF_8).build().toString())
                .body(new FileSystemResource(service.attachmentPath((String) info.get("stored_file"))));
    }
}
