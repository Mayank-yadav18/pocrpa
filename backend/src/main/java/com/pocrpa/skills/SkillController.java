package com.pocrpa.skills;

import com.pocrpa.security.AuthUser;
import com.pocrpa.skills.SkillDtos.*;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class SkillController {

    private final SkillService skills;
    private final AssessmentService assessments;

    public SkillController(SkillService skills, AssessmentService assessments) {
        this.skills = skills;
        this.assessments = assessments;
    }

    // ---- skills ----
    @GetMapping("/skills/catalog")
    public List<CategoryDto> catalog() { return skills.catalog(); }

    @GetMapping("/skills/my")
    public SkillProfile mine(@AuthenticationPrincipal AuthUser me) { return skills.profile(me, me.id()); }

    @GetMapping("/skills/user/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public SkillProfile user(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) { return skills.profile(me, id); }

    @PutMapping("/skills/my")
    public SkillProfile setLevel(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody SetLevelBody body) {
        skills.setMyLevel(me, body);
        return skills.profile(me, me.id());
    }

    @GetMapping("/skills/matrix")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public Matrix matrix(@AuthenticationPrincipal AuthUser me) { return skills.matrix(me); }

    // ---- admin: catalogue and targets ----
    @PostMapping("/admin/skills/categories")
    @PreAuthorize("hasRole('ADMIN')")
    public CategoryDto addCategory(@Valid @RequestBody CategoryBody b) { return skills.addCategory(b); }

    @PostMapping("/admin/skills")
    @PreAuthorize("hasRole('ADMIN')")
    public SkillDto addSkill(@Valid @RequestBody SkillBody b) { return skills.addSkill(b); }

    @DeleteMapping("/admin/skills/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public void deleteSkill(@PathVariable Long id) { skills.deleteSkill(id); }

    @GetMapping("/skills/targets")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public List<TargetDto> targets() { return skills.targets(); }

    @PutMapping("/admin/skills/targets")
    @PreAuthorize("hasRole('ADMIN')")
    public void setTarget(@Valid @RequestBody TargetBody b) { skills.setTarget(b); }

    // ---- assessments ----
    @GetMapping("/assessments")
    public List<AssessmentSummary> listAssessments(@AuthenticationPrincipal AuthUser me) { return assessments.list(me); }

    @GetMapping("/assessments/{id}")
    public AssessmentView paper(@PathVariable Long id) { return assessments.paper(id); }

    @PostMapping("/assessments/{id}/submit")
    public AttemptResult submit(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @Valid @RequestBody SubmitBody body) {
        return assessments.submit(me, id, body);
    }

    @PostMapping("/assessments")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public AssessmentSummary create(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody AssessmentBody body) {
        return assessments.create(me, body);
    }

    @DeleteMapping("/assessments/{id}")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public void remove(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) { assessments.deactivate(me, id); }

    @GetMapping("/assessments/results")
    @PreAuthorize("hasAnyRole('ADMIN','DIRECTOR','MANAGER','LEAD')")
    public List<AttemptRow> results(@AuthenticationPrincipal AuthUser me) { return assessments.results(me); }
}
