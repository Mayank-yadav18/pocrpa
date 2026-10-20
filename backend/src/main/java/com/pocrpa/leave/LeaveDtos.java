package com.pocrpa.leave;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class LeaveDtos {

    private LeaveDtos() { }

    public record LeaveRequestBody(
            @NotNull LocalDate startDate,
            @NotNull LocalDate endDate,
            @NotNull LeaveType leaveType,
            @Size(max = 500) String reason) { }

    public record DecisionBody(boolean approve, @Size(max = 500) String comment) { }

    public record LeaveDto(Long id, Long userId, String userName, LocalDate startDate, LocalDate endDate,
                           BigDecimal days, LeaveType leaveType, String reason, LeaveStatus status,
                           String reviewedByName, String reviewComment, Instant reviewedAt, Instant createdAt) { }

    public record HolidayBody(@NotNull LocalDate date, @NotNull @Size(min = 1, max = 150) String name) { }

    public record HolidayDto(Long id, LocalDate date, String name) { }

    /** One bar on the leave calendar. Reason is deliberately not included. */
    public record CalendarLeave(Long id, Long userId, String userName, LocalDate startDate, LocalDate endDate,
                                LeaveType leaveType, LeaveStatus status, boolean mine) { }

    public record CalendarResponse(List<HolidayDto> holidays, List<CalendarLeave> leaves) { }
}
