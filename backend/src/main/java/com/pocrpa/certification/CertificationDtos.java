package com.pocrpa.certification;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public final class CertificationDtos {
    private CertificationDtos() { }

    /** status: ACTIVE, EXPIRING (within 60 days), EXPIRED or NO_EXPIRY. */
    public record CertDto(Long id, Long userId, String userName, String name, String provider,
                          LocalDate completionDate, LocalDate expiryDate, Long categoryId, String categoryName,
                          boolean hasFile, String fileName, String status, Integer daysToExpiry) { }

    public record CertBody(@NotBlank @Size(max = 200) String name, @NotBlank @Size(max = 150) String provider,
                           @NotNull LocalDate completionDate, LocalDate expiryDate, Long categoryId) { }
}
