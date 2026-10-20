package com.pocrpa.skills;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.Instant;
import java.util.List;
import java.util.Map;

/** Request / response shapes for the Skill Matrix and Assessments. Levels: 0 = not rated, 1 Beginner ... 4 Expert. */
public final class SkillDtos {
    private SkillDtos() { }

    public record SkillDto(Long id, String name) { }

    public record CategoryDto(Long id, String name, String kind, List<SkillDto> skills) { }

    /** One line of "my skills": every skill in the catalogue, with my level (0 if not rated) and my team's target. */
    public record SkillRow(Long skillId, String skillName, Long categoryId, String categoryName,
                           int level, Integer targetLevel, Instant updatedAt) { }

    public record CategoryScore(Long categoryId, String category, int score) { }

    public record SkillProfile(Long userId, String fullName, List<SkillRow> skills,
                               List<CategoryScore> categories, int overallScore) { }

    public record MatrixPerson(Long userId, String fullName, String designation, Map<Long, Integer> levels, int overallScore) { }

    /** Per skill: how many people are below the team target. */
    public record GapDto(Long skillId, String skillName, String categoryName, int targetLevel,
                         int peopleBelow, int peopleTotal, double averageLevel) { }

    public record Matrix(List<CategoryDto> catalog, List<MatrixPerson> people, List<GapDto> gaps) { }

    public record SetLevelBody(@NotNull Long skillId, @Min(0) @Max(4) int level) { }

    public record CategoryBody(@NotBlank @Size(max = 100) String name, String kind) { }

    public record SkillBody(@NotNull Long categoryId, @NotBlank @Size(max = 100) String name) { }

    public record TargetBody(@NotNull Long teamId, @NotNull Long skillId, @Min(0) @Max(4) int targetLevel) { }

    public record TargetDto(Long teamId, String teamName, Long skillId, String skillName, int targetLevel) { }

    // ---------------- assessments ----------------

    public record AssessmentSummary(Long id, String title, String description, Long skillId, String skillName,
                                    int questionCount, int passPercent, int durationMinutes,
                                    Integer bestScore, boolean passed, Instant lastTaken, String createdByName) { }

    public record OptionView(Long id, String text) { }

    public record QuestionView(Long id, String text, List<OptionView> options) { }

    public record AssessmentView(Long id, String title, String description, String skillName,
                                 int passPercent, int durationMinutes, List<QuestionView> questions) { }

    public record SubmitBody(@NotNull Map<Long, Long> answers) { }

    public record AttemptResult(int scorePercent, boolean passed, int correct, int total, int passPercent,
                                int newLevel, boolean levelRaised) { }

    public record OptionBody(@NotBlank @Size(max = 500) String text, boolean correct) { }

    public record QuestionBody(@NotBlank @Size(max = 1000) String text, @NotNull @Size(min = 2, max = 6) List<@Valid OptionBody> options) { }

    public record AssessmentBody(@NotNull Long skillId, @NotBlank @Size(max = 200) String title,
                                 @Size(max = 500) String description,
                                 @Min(1) @Max(100) int passPercent, @Min(1) @Max(240) int durationMinutes,
                                 @NotNull @Size(min = 1, max = 50) List<@Valid QuestionBody> questions) { }

    public record AttemptRow(Long attemptId, Long userId, String userName, String assessmentTitle, String skillName,
                             int scorePercent, boolean passed, Instant takenAt) { }
}
