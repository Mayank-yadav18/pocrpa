package com.pocrpa.projects;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/** Request/response shapes for the Projects module. */
public final class ProjectDtos {

    private ProjectDtos() { }

    public record MemberDto(Long allocationId, Long userId, String fullName, String photoUrl,
                            String roleOnProject, int allocationPct, LocalDate startDate, LocalDate endDate) { }

    public record PersonRef(Long id, String fullName, String role, String photoUrl) { }

    public record ProjectDto(Long id, String code, String name, String client, String description,
                             Long ownerId, String ownerName, String ownerManagerName,
                             String status, String stage, String health, String priority,
                             LocalDate startDate, LocalDate targetDate, int progressPct,
                             PersonRef primaryDeveloper, String devSubstage,
                             int openBlockers, int openChallenges, String topCriticality, Instant lastReportAt,
                             List<MemberDto> team, boolean canEdit) { }

    public record UpdateDto(Long id, String authorName, String note, Integer progressPct, String health, String stage, Instant createdAt) { }

    public record ReportDto(Long id, String kind, String authorName, Instant createdAt, String stage, String devSubstage,
                            String health, int progressPct, String summary, String accomplishments, String nextSteps) { }

    public record IssueDto(Long id, Long projectId, String projectCode, String projectName, String kind, String title, String description,
                           String criticality, String status, Long ownerId, String ownerName, String ask,
                           String raisedByName, Instant raisedAt, Instant resolvedAt, String resolutionNote) { }

    /** Everything on the project page: details, escalation path (owner and the people above them), reports and issues. */
    public record ProjectDetailDto(ProjectDto project, List<UpdateDto> updates, List<PersonRef> chain,
                                   List<ReportDto> reports, List<IssueDto> issues) { }

    public record ProjectBody(
            @NotBlank @Size(max = 200) String name,
            @Size(max = 150) String client,
            @Size(max = 2000) String description,
            Long ownerId,
            @NotBlank String status,
            @NotBlank String stage,
            @NotBlank String health,
            @NotBlank String priority,
            Long primaryDeveloperId,
            LocalDate startDate,
            LocalDate targetDate,
            @Min(0) @Max(100) int progressPct) { }

    public record AllocationBody(
            @NotNull Long userId,
            @Size(max = 60) String roleOnProject,
            @Min(1) @Max(100) int allocationPct,
            @NotNull LocalDate startDate,
            LocalDate endDate) { }

    public record UpdateBody(
            @Size(max = 1000) String note,
            @Min(0) @Max(100) Integer progressPct,
            String health,
            String stage) { }

    /** One row of the allocation (capacity) view. */
    public record AssignmentDto(Long projectId, String projectCode, String projectName, int allocationPct, String roleOnProject) { }

    public record ResourceDto(Long userId, String fullName, String photoUrl, String designation, String role,
                              int totalPct, List<AssignmentDto> assignments) { }

    public record IssueBody(
            @NotBlank String kind,
            @NotBlank @Size(max = 200) String title,
            @Size(max = 1000) String description,
            @NotBlank String criticality,
            Long ownerId,
            @Size(max = 500) String ask) { }

    public record IssueUpdateBody(
            String status,
            String criticality,
            Long ownerId,
            @Size(max = 500) String ask,
            @Size(max = 500) String resolutionNote) { }

    /** A weekly status report (STATUS) or a development progress report (DEV), optionally logging new blockers and challenges. */
    public record ReportBody(
            @NotBlank String kind,
            String stage,
            String devSubstage,
            @NotBlank String health,
            @Min(0) @Max(100) int progressPct,
            @Size(max = 2000) String summary,
            @Size(max = 2000) String accomplishments,
            @Size(max = 2000) String nextSteps,
            @Valid List<IssueBody> issues) { }
}
