package com.pocrpa.projects;

import com.pocrpa.projects.ProjectDtos.*;
import com.pocrpa.security.AuthUser;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/** Role rules live in ProjectService (it knows whose projects are whose). */
@RestController
@RequestMapping("/api/projects")
public class ProjectController {

    private final ProjectService service;

    public ProjectController(ProjectService service) { this.service = service; }

    @GetMapping
    public List<ProjectDto> list(@AuthenticationPrincipal AuthUser me) { return service.list(me); }

    @GetMapping("/resources")
    public List<ResourceDto> resources(@AuthenticationPrincipal AuthUser me) { return service.resources(me); }

    @GetMapping("/issues")
    public List<IssueDto> openIssues(@AuthenticationPrincipal AuthUser me) { return service.openIssues(me); }

    @GetMapping("/{id}")
    public ProjectDetailDto detail(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) { return service.detail(me, id); }

    @PostMapping
    public ProjectDto create(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody ProjectBody b) { return service.create(me, b); }

    @PutMapping("/{id}")
    public ProjectDto update(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @Valid @RequestBody ProjectBody b) { return service.update(me, id, b); }

    @PutMapping("/{id}/stage")
    public ProjectDto stage(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @RequestBody Map<String, String> body) {
        return service.moveStage(me, id, body.get("stage"));
    }

    @DeleteMapping("/{id}")
    public void delete(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) { service.delete(me, id); }

    @PostMapping("/{id}/updates")
    public ProjectDetailDto addUpdate(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @Valid @RequestBody UpdateBody b) {
        return service.addUpdate(me, id, b);
    }

    @PostMapping("/{id}/allocations")
    public ProjectDto allocate(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @Valid @RequestBody AllocationBody b) {
        return service.allocate(me, id, b);
    }

    @DeleteMapping("/{id}/allocations/{allocationId}")
    public ProjectDto removeAllocation(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @PathVariable Long allocationId) {
        return service.removeAllocation(me, id, allocationId);
    }

    @PostMapping("/{id}/reports")
    public ProjectDetailDto addReport(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @Valid @RequestBody ReportBody b) {
        return service.addReport(me, id, b);
    }

    @PostMapping("/{id}/issues")
    public ProjectDetailDto addIssue(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @Valid @RequestBody IssueBody b) {
        return service.addIssue(me, id, b);
    }

    @PutMapping("/{id}/issues/{issueId}")
    public ProjectDetailDto updateIssue(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @PathVariable Long issueId,
                                        @Valid @RequestBody IssueUpdateBody b) {
        return service.updateIssue(me, id, issueId, b);
    }
}
