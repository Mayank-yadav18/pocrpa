package com.pocrpa.attendance;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;

public final class AttendanceDtos {

    private AttendanceDtos() { }

    public record EntryRequest(
            @NotNull LocalDate workDate,
            @NotNull LocalTime startTime,
            @NotNull LocalTime endTime,
            @NotNull ActivityType activityType,
            WorkMode workMode,
            @Size(max = 500) String remarks) { }

    public record EntryDto(Long id, Long userId, LocalDate workDate, LocalTime startTime, LocalTime endTime,
                           ActivityType activityType, WorkMode workMode, String remarks, double hours) { }

    /** One row of the manager's team table. Utilisation = (work + meeting + training) / expected hours. */
    public record TeamRow(Long userId, String fullName, String designation,
                          double workHours, double meetingHours, double trainingHours, double breakHours,
                          double productiveHours, double expectedHours, double utilizationPercent) { }

    public record DayTotal(LocalDate date, double hours) { }

    public record TeamResponse(LocalDate from, LocalDate to, List<TeamRow> rows, List<DayTotal> daily,
                               double teamProductiveHours, double teamExpectedHours, double teamUtilizationPercent) { }
}
