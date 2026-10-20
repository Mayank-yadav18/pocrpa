package com.pocrpa.innovation;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public final class IdeaDtos {
    private IdeaDtos() { }

    public record AttachmentDto(Long id, String fileName) { }

    public record HistoryDto(String fromStatus, String toStatus, String changedByName, String comment, Instant changedAt) { }

    /** history is only filled in on the detail call. */
    public record IdeaDto(Long id, String title, String problem, String solution, String benefits, BigDecimal estimatedSavings,
                          String technology, String status, Long submittedBy, String submittedByName,
                          Instant createdAt, Instant updatedAt, List<AttachmentDto> attachments, List<HistoryDto> history) { }

    public record IdeaBody(@NotBlank @Size(max = 200) String title,
                           @NotBlank @Size(max = 2000) String problem,
                           @NotBlank @Size(max = 2000) String solution,
                           @Size(max = 2000) String benefits,
                           @NotNull @DecimalMin("0") @DecimalMax("999999999999") BigDecimal estimatedSavings,
                           @Size(max = 200) String technology) { }

    public record StatusBody(@NotBlank String status, @Size(max = 500) String comment) { }

    public record StatusCount(String status, long count) { }

    public record IdeaStats(List<StatusCount> byStatus, BigDecimal savingsApproved, BigDecimal savingsImplemented, long total) { }
}
