package com.pocrpa.reports;

import com.pocrpa.reports.ReportDtos.ReportData;
import com.pocrpa.reports.ReportDtos.ReportInfo;
import com.pocrpa.security.AuthUser;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/reports")
@PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
public class ReportController {

    private final ReportService reports;
    private final ExportService export;

    public ReportController(ReportService reports, ExportService export) {
        this.reports = reports;
        this.export = export;
    }

    @GetMapping
    public List<ReportInfo> catalogue() { return reports.catalogue(); }

    @GetMapping("/{type}")
    public ReportData run(@AuthenticationPrincipal AuthUser me, @PathVariable String type,
                          @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                          @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return reports.build(me, type, from == null ? LocalDate.now().withDayOfMonth(1) : from, to == null ? LocalDate.now() : to);
    }

    @GetMapping("/{type}/export")
    public ResponseEntity<byte[]> download(@AuthenticationPrincipal AuthUser me, @PathVariable String type,
                                           @RequestParam(defaultValue = "xlsx") String format,
                                           @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                           @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) throws IOException {
        ReportData data = reports.build(me, type, from == null ? LocalDate.now().withDayOfMonth(1) : from, to == null ? LocalDate.now() : to);
        boolean pdf = "pdf".equalsIgnoreCase(format);
        byte[] bytes = pdf ? export.toPdf(data) : export.toExcel(data);
        String name = "pocrpa-" + type + "-" + LocalDate.now() + (pdf ? ".pdf" : ".xlsx");
        return ResponseEntity.ok()
                .contentType(pdf ? MediaType.APPLICATION_PDF : MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(name).build().toString())
                .body(bytes);
    }
}
