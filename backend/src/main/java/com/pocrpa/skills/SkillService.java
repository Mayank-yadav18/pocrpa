package com.pocrpa.skills;

import com.pocrpa.audit.AuditService;
import com.pocrpa.common.ApiException;
import com.pocrpa.security.AuthUser;
import com.pocrpa.skills.SkillDtos.*;
import com.pocrpa.user.UserService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Skill catalogue, personal skill levels, team targets and the team matrix.
 * Written with plain SQL (JdbcTemplate) because these screens are mostly read-only joins and
 * the SQL is easier to follow than entity graphs.
 * Level scale: 1 Beginner, 2 Intermediate, 3 Advanced, 4 Expert (0 means "not rated").
 * Scores are percentages: average level of the RATED skills divided by 4.
 */
@Service
@Transactional
public class SkillService {

    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate named;
    private final UserService users;
    private final AuditService audit;

    public SkillService(JdbcTemplate jdbc, NamedParameterJdbcTemplate named, UserService users, AuditService audit) {
        this.jdbc = jdbc;
        this.named = named;
        this.users = users;
        this.audit = audit;
    }

    // ---------------- catalogue ----------------

    @Transactional(readOnly = true)
    public List<CategoryDto> catalog() {
        Map<Long, CategoryDto> byId = new LinkedHashMap<>();
        jdbc.query("select id, name, kind from skill_categories order by name", rs -> {
            byId.put(rs.getLong("id"), new CategoryDto(rs.getLong("id"), rs.getString("name"), rs.getString("kind"), new ArrayList<>()));
        });
        jdbc.query("select id, category_id, name from skills order by name", rs -> {
            CategoryDto c = byId.get(rs.getLong("category_id"));
            if (c != null) c.skills().add(new SkillDto(rs.getLong("id"), rs.getString("name")));
        });
        return new ArrayList<>(byId.values());
    }

    // ---------------- one person's skills ----------------

    @Transactional(readOnly = true)
    public SkillProfile profile(AuthUser me, Long userId) {
        if (!me.id().equals(userId)) users.requireCanView(me, userId);
        String name = jdbc.query("select full_name from users where id = ?", rs -> rs.next() ? rs.getString(1) : null, userId);
        if (name == null) throw ApiException.notFound("User not found");

        List<SkillRow> rows = jdbc.query("""
                select s.id as skill_id, s.name as skill_name, c.id as cat_id, c.name as cat_name,
                       coalesce(us.level, 0) as level, us.updated_at, st.target_level
                from skills s
                join skill_categories c on c.id = s.category_id
                left join user_skills us on us.skill_id = s.id and us.user_id = ?
                left join users u on u.id = ?
                left join skill_targets st on st.skill_id = s.id and st.team_id = u.team_id
                order by c.name, s.name
                """, (rs, i) -> new SkillRow(rs.getLong("skill_id"), rs.getString("skill_name"),
                rs.getLong("cat_id"), rs.getString("cat_name"), rs.getInt("level"),
                rs.getObject("target_level") == null ? null : rs.getInt("target_level"),
                rs.getTimestamp("updated_at") == null ? null : rs.getTimestamp("updated_at").toInstant()), userId, userId);

        // category scores (all categories, so the radar always has the same axes)
        Map<Long, int[]> sums = new LinkedHashMap<>();   // categoryId -> {sumOfLevels, ratedCount}
        Map<Long, String> names = new LinkedHashMap<>();
        int total = 0, count = 0;
        for (SkillRow r : rows) {
            names.putIfAbsent(r.categoryId(), r.categoryName());
            int[] a = sums.computeIfAbsent(r.categoryId(), k -> new int[2]);
            if (r.level() > 0) { a[0] += r.level(); a[1]++; total += r.level(); count++; }
        }
        List<CategoryScore> cats = new ArrayList<>();
        sums.forEach((id, a) -> cats.add(new CategoryScore(id, names.get(id), a[1] == 0 ? 0 : (int) Math.round(a[0] * 100.0 / (4 * a[1])))));
        int overall = count == 0 ? 0 : (int) Math.round(total * 100.0 / (4 * count));
        return new SkillProfile(userId, name, rows, cats, overall);
    }

    public void setMyLevel(AuthUser me, SetLevelBody body) {
        Integer exists = jdbc.queryForObject("select count(*) from skills where id = ?", Integer.class, body.skillId());
        if (exists == null || exists == 0) throw ApiException.notFound("Skill not found");
        if (body.level() == 0) {
            jdbc.update("delete from user_skills where user_id = ? and skill_id = ?", me.id(), body.skillId());
        } else {
            upsertLevel(me.id(), body.skillId(), body.level());
        }
        audit.log("SKILL_LEVEL", "skill", body.skillId(), "level=" + body.level());
    }

    /** Used by assessments too: sets the level only if it is higher than the current one. */
    public boolean raiseLevel(Long userId, Long skillId, int level) {
        Integer current = jdbc.query("select level from user_skills where user_id = ? and skill_id = ?",
                rs -> rs.next() ? rs.getInt(1) : 0, userId, skillId);
        if (current != null && current >= level) return false;
        upsertLevel(userId, skillId, level);
        return true;
    }

    private void upsertLevel(Long userId, Long skillId, int level) {
        jdbc.update("""
                insert into user_skills (user_id, skill_id, level, updated_at) values (?, ?, ?, now())
                on conflict (user_id, skill_id) do update set level = excluded.level, updated_at = now()
                """, userId, skillId, level);
    }

    /** Average score of the person, used by the dashboard KPI. */
    @Transactional(readOnly = true)
    public int overallScore(Long userId) {
        Double avg = jdbc.queryForObject("select avg(level) from user_skills where user_id = ?", Double.class, userId);
        return avg == null ? 0 : (int) Math.round(avg * 100.0 / 4);
    }

    // ---------------- team matrix (leaders) ----------------

    @Transactional(readOnly = true)
    public Matrix matrix(AuthUser me) {
        Set<Long> ids = users.visibleUserIds(me);
        List<CategoryDto> catalog = catalog();
        Map<Long, String> skillNames = new HashMap<>();
        Map<Long, String> skillCategory = new HashMap<>();
        catalog.forEach(c -> c.skills().forEach(s -> { skillNames.put(s.id(), s.name()); skillCategory.put(s.id(), c.name()); }));

        MapSqlParameterSource p = new MapSqlParameterSource("ids", ids);
        Map<Long, MatrixPerson> people = new LinkedHashMap<>();
        Map<Long, Long> teamOf = new HashMap<>();
        named.query("select id, full_name, designation, team_id from users where id in (:ids) and status = 'ACTIVE' order by full_name", p, rs -> {
            long id = rs.getLong("id");
            people.put(id, new MatrixPerson(id, rs.getString("full_name"), rs.getString("designation"), new HashMap<>(), 0));
            long team = rs.getLong("team_id");
            if (!rs.wasNull()) teamOf.put(id, team);
        });
        if (people.isEmpty()) return new Matrix(catalog, List.of(), List.of());

        Map<Long, int[]> totals = new HashMap<>();  // user -> {sum, count}
        named.query("select user_id, skill_id, level from user_skills where user_id in (:ids)", p, rs -> {
            MatrixPerson mp = people.get(rs.getLong("user_id"));
            if (mp == null) return;
            int level = rs.getInt("level");
            mp.levels().put(rs.getLong("skill_id"), level);
            int[] t = totals.computeIfAbsent(mp.userId(), k -> new int[2]);
            t[0] += level; t[1]++;
        });
        List<MatrixPerson> list = new ArrayList<>();
        for (MatrixPerson mp : people.values()) {
            int[] t = totals.get(mp.userId());
            int score = t == null || t[1] == 0 ? 0 : (int) Math.round(t[0] * 100.0 / (4 * t[1]));
            list.add(new MatrixPerson(mp.userId(), mp.fullName(), mp.designation(), mp.levels(), score));
        }

        // gaps: for every skill that has a target on someone's team
        Map<Long, Map<Long, Integer>> targets = new HashMap<>();   // team -> skill -> target
        jdbc.query("select team_id, skill_id, target_level from skill_targets", rs -> {
            targets.computeIfAbsent(rs.getLong("team_id"), k -> new HashMap<>()).put(rs.getLong("skill_id"), rs.getInt("target_level"));
        });
        Map<Long, int[]> gapAgg = new HashMap<>();   // skill -> {target(max), below, total, sumLevel}
        for (MatrixPerson mp : list) {
            Long team = teamOf.get(mp.userId());
            if (team == null || !targets.containsKey(team)) continue;
            for (Map.Entry<Long, Integer> t : targets.get(team).entrySet()) {
                int[] g = gapAgg.computeIfAbsent(t.getKey(), k -> new int[4]);
                int level = mp.levels().getOrDefault(t.getKey(), 0);
                g[0] = Math.max(g[0], t.getValue());
                g[2]++;
                g[3] += level;
                if (level < t.getValue()) g[1]++;
            }
        }
        List<GapDto> gaps = new ArrayList<>();
        gapAgg.forEach((skillId, g) -> gaps.add(new GapDto(skillId, skillNames.getOrDefault(skillId, "?"),
                skillCategory.getOrDefault(skillId, ""), g[0], g[1], g[2], Math.round(g[3] * 10.0 / g[2]) / 10.0)));
        gaps.sort(Comparator.comparingInt(GapDto::peopleBelow).reversed());
        return new Matrix(catalog, list, gaps);
    }

    // ---------------- admin: catalogue + targets ----------------

    public CategoryDto addCategory(CategoryBody b) {
        String kind = "BEHAVIORAL".equalsIgnoreCase(b.kind()) ? "BEHAVIORAL" : "TECHNICAL";
        Integer dup = jdbc.queryForObject("select count(*) from skill_categories where lower(name) = lower(?)", Integer.class, b.name().trim());
        if (dup != null && dup > 0) throw ApiException.conflict("A category with this name already exists");
        Long id = jdbc.queryForObject("insert into skill_categories (name, kind) values (?, ?) returning id", Long.class, b.name().trim(), kind);
        audit.log("CATEGORY_ADDED", "skill_category", id, b.name());
        return new CategoryDto(id, b.name().trim(), kind, new ArrayList<>());
    }

    public SkillDto addSkill(SkillBody b) {
        Integer cat = jdbc.queryForObject("select count(*) from skill_categories where id = ?", Integer.class, b.categoryId());
        if (cat == null || cat == 0) throw ApiException.notFound("Category not found");
        Integer dup = jdbc.queryForObject("select count(*) from skills where category_id = ? and lower(name) = lower(?)", Integer.class, b.categoryId(), b.name().trim());
        if (dup != null && dup > 0) throw ApiException.conflict("This skill already exists in the category");
        Long id = jdbc.queryForObject("insert into skills (category_id, name) values (?, ?) returning id", Long.class, b.categoryId(), b.name().trim());
        audit.log("SKILL_ADDED", "skill", id, b.name());
        return new SkillDto(id, b.name().trim());
    }

    public void deleteSkill(Long id) {
        jdbc.update("delete from skills where id = ?", id);   // cascades to levels, targets, assessments
        audit.log("SKILL_DELETED", "skill", id, null);
    }

    @Transactional(readOnly = true)
    public List<TargetDto> targets() {
        return jdbc.query("""
                select t.team_id, tm.name as team_name, t.skill_id, s.name as skill_name, t.target_level
                from skill_targets t join teams tm on tm.id = t.team_id join skills s on s.id = t.skill_id
                order by tm.name, s.name
                """, (rs, i) -> new TargetDto(rs.getLong("team_id"), rs.getString("team_name"),
                rs.getLong("skill_id"), rs.getString("skill_name"), rs.getInt("target_level")));
    }

    public void setTarget(TargetBody b) {
        if (b.targetLevel() == 0) {
            jdbc.update("delete from skill_targets where team_id = ? and skill_id = ?", b.teamId(), b.skillId());
        } else {
            jdbc.update("""
                    insert into skill_targets (team_id, skill_id, target_level) values (?, ?, ?)
                    on conflict (team_id, skill_id) do update set target_level = excluded.target_level
                    """, b.teamId(), b.skillId(), b.targetLevel());
        }
        audit.log("SKILL_TARGET", "skill", b.skillId(), "team=" + b.teamId() + " level=" + b.targetLevel());
    }
}
