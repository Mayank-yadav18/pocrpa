package com.pocrpa.certification;

import com.pocrpa.certification.CertificationDtos.*;
import com.pocrpa.security.AuthUser;
import jakarta.validation.Valid;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/certifications")
public class CertificationController {

    private final CertificationService service;

    public CertificationController(CertificationService service) {
        this.service = service;
    }

    @GetMapping
    public List<CertDto> list(@AuthenticationPrincipal AuthUser me, @RequestParam(required = false) Long userId) {
        return service.listFor(me, userId);
    }

    @GetMapping("/team")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public List<CertDto> team(@AuthenticationPrincipal AuthUser me) {
        return service.team(me);
    }

    /** Multipart form: text fields plus an optional "file". */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public CertDto create(@AuthenticationPrincipal AuthUser me,
                          @RequestParam String name, @RequestParam String provider,
                          @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate completionDate,
                          @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate expiryDate,
                          @RequestParam(required = false) Long categoryId,
                          @RequestParam(value = "file", required = false) MultipartFile file) {
        if (name.isBlank() || name.length() > 200) throw com.pocrpa.common.ApiException.badRequest("Certification name is required (max 200 characters)");
        if (provider.isBlank() || provider.length() > 150) throw com.pocrpa.common.ApiException.badRequest("Provider is required (max 150 characters)");
        return service.create(me, new CertBody(name, provider, completionDate, expiryDate, categoryId), file);
    }

    @PutMapping("/{id}")
    public CertDto update(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @Valid @RequestBody CertBody body) {
        return service.update(me, id, body);
    }

    @PostMapping(value = "/{id}/file", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public CertDto replaceFile(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @RequestParam("file") MultipartFile file) {
        return service.replaceFile(me, id, file);
    }

    @DeleteMapping("/{id}")
    public void delete(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        service.delete(me, id);
    }

    /** Needs the login token, so the browser fetches it with the token and opens the result as a blob. */
    @GetMapping("/{id}/file")
    public ResponseEntity<Resource> file(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        Map<String, Object> info = service.fileInfo(me, id);
        Path p = service.filePath((String) info.get("stored_file"));
        String type = (String) info.get("content_type");
        return ResponseEntity.ok()
                .contentType(type == null ? MediaType.APPLICATION_OCTET_STREAM : MediaType.parseMediaType(type))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline()
                        .filename((String) info.get("file_name"), StandardCharsets.UTF_8).build().toString())
                .body(new FileSystemResource(p));
    }
}
