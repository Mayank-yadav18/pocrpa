package com.pocrpa.events;

import jakarta.validation.constraints.*;

import java.time.Instant;

public final class EventDtos {
    private EventDtos() { }

    public record EventDto(Long id, String title, String category, String description, String location,
                           Instant startAt, Instant endAt, int remindMinutesBefore, Long createdBy, String createdByName,
                           int going, int maybe, String myResponse, String posterUrl) { }

    public record EventBody(@NotBlank @Size(max = 200) String title, @NotBlank String category,
                            @Size(max = 1000) String description, @Size(max = 200) String location,
                            @NotNull Instant startAt, @NotNull Instant endAt,
                            @Min(0) @Max(10080) int remindMinutesBefore) { }

    public record RsvpBody(@NotBlank String response) { }

    public record AttendeeDto(Long userId, String fullName, String response) { }
}
