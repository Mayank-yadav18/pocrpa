package com.pocrpa.skills;

import com.pocrpa.audit.AuditService;
import com.pocrpa.common.ApiException;
import com.pocrpa.security.AuthUser;
import com.pocrpa.security.Role;
import com.pocrpa.skills.SkillDtos.*;
import com.pocrpa.user.UserService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Multiple-choice skill assessments.
 * Passing raises the person's level for that skill (never lowers it): 90%+ Expert, 80%+ Advanced, otherwise Intermediate.
 * The correct answers are never sent to the browser; scoring happens here.
 */
@Service
@Transactional
public class AssessmentService {

    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate named;
    private final SkillService skills;
    private final UserService users;
    private final AuditService audit;

    public AssessmentService(JdbcTemplate jdbc, NamedParameterJdbcTemplate named, SkillService skills,
                             UserService users, AuditService audit) {
        this.jdbc = jdbc;
        this.named = named;
        this.skills = skills;
        this.users = users;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<AssessmentSummary> list(AuthUser me) {
        return jdbc.query("""
                select a.id, a.title, a.description, a.skill_id, s.name as skill_name, a.pass_percent, a.duration_minutes,
                       (select count(*) from assessment_questions q where q.assessment_id = a.id) as qcount,
                       (select max(t.score_percent) from assessment_attempts t where t.assessment_id = a.id and t.user_id = ?) as best,
                       (select bool_or(t.passed) from assessment_attempts t where t.assessment_id = a.id and t.user_id = ?) as passed,
                       (select max(t.taken_at) from assessment_attempts t where t.assessment_id = a.id and t.user_id = ?) as last_taken,
                       u.full_name as creator
                from assessments a
                join skills s on s.id = a.skill_id
                left join users u on u.id = a.created_by
                where a.active = true
                order by s.name, a.title
                """, (rs, i) -> new AssessmentSummary(rs.getLong("id"), rs.getString("title"), rs.getString("description"),
                rs.getLong("skill_id"), rs.getString("skill_name"), rs.getInt("qcount"), rs.getInt("pass_percent"),
                rs.getInt("duration_minutes"),
                rs.getObject("best") == null ? null : rs.getInt("best"),
                rs.getBoolean("passed"),
                rs.getTimestamp("last_taken") == null ? null : rs.getTimestamp("last_taken").toInstant(),
                rs.getString("creator")), me.id(), me.id(), me.id());
    }

    /** The paper to answer: questions and options, WITHOUT the correct flags. */
    @Transactional(readOnly = true)
    public AssessmentView paper(Long id) {
        Map<String, Object> a;
        try {
            a = jdbc.queryForMap("""
                    select a.title, a.description, s.name as skill_name, a.pass_percent, a.duration_minutes
                    from assessments a join skills s on s.id = a.skill_id where a.id = ? and a.active = true
                    """, id);
        } catch (org.springframework.dao.EmptyResultDataAccessException e) {
            throw ApiException.notFound("Assessment not found");
        }
        Map<Long, QuestionView> questions = new LinkedHashMap<>();
        jdbc.query("select id, question_text from assessment_questions where assessment_id = ? order by sort_order, id", rs -> {
            questions.put(rs.getLong("id"), new QuestionView(rs.getLong("id"), rs.getString("question_text"), new ArrayList<>()));
        }, id);
        jdbc.query("""
                select o.id, o.question_id, o.option_text from assessment_options o
                join assessment_questions q on q.id = o.question_id where q.assessment_id = ? order by o.id
                """, rs -> {
            QuestionView q = questions.get(rs.getLong("question_id"));
            if (q != null) q.options().add(new OptionView(rs.getLong("id"), rs.getString("option_text")));
        }, id);
        return new AssessmentView(id, (String) a.get("title"), (String) a.get("description"), (String) a.get("skill_name"),
                ((Number) a.get("pass_percent")).intValue(), ((Number) a.get("duration_minutes")).intValue(),
                new ArrayList<>(questions.values()));
    }

    public AttemptResult submit(AuthUser me, Long id, SubmitBody body) {
        Map<String, Object> a;
        try {
            a = jdbc.queryForMap("select skill_id, pass_percent from assessments where id = ? and active = true", id);
        } catch (org.springframework.dao.EmptyResultDataAccessException e) {
            throw ApiException.notFound("Assessment not found");
        }
        Long skillId = ((Number) a.get("skill_id")).longValue();
        int passPercent = ((Number) a.get("pass_percent")).intValue();

        // correct option per question
        Map<Long, Long> correct = new HashMap<>();
        jdbc.query("""
                select o.question_id, o.id from assessment_options o
                join assessment_questions q on q.id = o.question_id
                where q.assessment_id = ? and o.is_correct = true
                """, rs -> { correct.put(rs.getLong(1), rs.getLong(2)); }, id);
        int total = jdbc.queryForObject("select count(*) from assessment_questions where assessment_id = ?", Integer.class, id);
        if (total == 0) throw ApiException.badRequest("This assessment has no questions");
        int right = 0;
        for (Map.Entry<Long, Long> c : correct.entrySet()) {
            if (c.getValue().equals(body.answers().get(c.getKey()))) right++;
        }
        int score = (int) Math.round(right * 100.0 / total);
        boolean passed = score >= passPercent;
        jdbc.update("insert into assessment_attempts (assessment_id, user_id, score_percent, passed) values (?, ?, ?, ?)",
                id, me.id(), score, passed);

        int newLevel = 0;
        boolean raised = false;
        if (passed) {
            newLevel = score >= 90 ? 4 : score >= 80 ? 3 : 2;
            raised = skills.raiseLevel(me.id(), skillId, newLevel);
        }
        audit.log("ASSESSMENT_TAKEN", "assessment", id, "score=" + score + (passed ? " passed" : " failed"));
        return new AttemptResult(score, passed, right, total, passPercent, newLevel, raised);
    }

    // ---------------- authoring (leaders) ----------------

    public AssessmentSummary create(AuthUser me, AssessmentBody b) {
        Integer skill = jdbc.queryForObject("select count(*) from skills where id = ?", Integer.class, b.skillId());
        if (skill == null || skill == 0) throw ApiException.notFound("Skill not found");
        for (QuestionBody q : b.questions()) {
            long ok = q.options().stream().filter(OptionBody::correct).count();
            if (ok != 1) throw ApiException.badRequest("Each question needs exactly one correct answer: \"" + shorten(q.text()) + "\"");
        }
        Long id = jdbc.queryForObject("""
                insert into assessments (skill_id, title, description, pass_percent, duration_minutes, created_by)
                values (?, ?, ?, ?, ?, ?) returning id
                """, Long.class, b.skillId(), b.title().trim(), b.description(), b.passPercent(), b.durationMinutes(), me.id());
        int order = 0;
        for (QuestionBody q : b.questions()) {
            Long qid = jdbc.queryForObject("insert into assessment_questions (assessment_id, question_text, sort_order) values (?, ?, ?) returning id",
                    Long.class, id, q.text().trim(), order++);
            for (OptionBody o : q.options()) {
                jdbc.update("insert into assessment_options (question_id, option_text, is_correct) values (?, ?, ?)", qid, o.text().trim(), o.correct());
            }
        }
        audit.log("ASSESSMENT_CREATED", "assessment", id, b.title());
        return list(me).stream().filter(x -> x.id().equals(id)).findFirst().orElseThrow();
    }

    /** "Deleting" only hides it, so earlier results stay in the history. */
    public void deactivate(AuthUser me, Long id) {
        Long creator = jdbc.query("select created_by from assessments where id = ?", rs -> rs.next() ? rs.getLong(1) : null, id);
        if (creator == null && jdbc.queryForObject("select count(*) from assessments where id = ?", Integer.class, id) == 0) {
            throw ApiException.notFound("Assessment not found");
        }
        if (me.role() != Role.ADMIN && !me.id().equals(creator)) throw ApiException.forbidden("Only the author or an admin can remove this assessment");
        jdbc.update("update assessments set active = false where id = ?", id);
        audit.log("ASSESSMENT_REMOVED", "assessment", id, null);
    }

    @Transactional(readOnly = true)
    public List<AttemptRow> results(AuthUser me) {
        Set<Long> ids = users.visibleUserIds(me);
        return named.query("""
                select t.id, t.user_id, u.full_name, a.title, s.name as skill_name, t.score_percent, t.passed, t.taken_at
                from assessment_attempts t
                join users u on u.id = t.user_id
                join assessments a on a.id = t.assessment_id
                join skills s on s.id = a.skill_id
                where t.user_id in (:ids)
                order by t.taken_at desc limit 200
                """, new MapSqlParameterSource("ids", ids), (rs, i) -> new AttemptRow(rs.getLong("id"), rs.getLong("user_id"),
                rs.getString("full_name"), rs.getString("title"), rs.getString("skill_name"), rs.getInt("score_percent"),
                rs.getBoolean("passed"), rs.getTimestamp("taken_at").toInstant()));
    }

    private static String shorten(String s) { return s.length() > 40 ? s.substring(0, 40) + "..." : s; }
}
