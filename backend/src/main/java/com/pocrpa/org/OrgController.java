package com.pocrpa.org;

import com.pocrpa.security.Role;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** The team tree. Every logged-in person can see who is who (name, role, team, photo) but no private details. */
@RestController
@RequestMapping("/api/org")
public class OrgController {

    public record OrgNode(Long id, String fullName, String designation, Role role, Long managerId, String teamName, String photoUrl) { }

    private final JdbcTemplate jdbc;

    public OrgController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @GetMapping("/tree")
    public List<OrgNode> tree() {
        return jdbc.query("""
                select u.id, u.full_name, u.designation, u.role, u.manager_id, t.name, u.photo_file
                from users u left join teams t on t.id = u.team_id
                where u.status = 'ACTIVE' and u.role <> 'ADMIN'
                order by u.full_name
                """, (rs, i) -> {
            long m = rs.getLong(5);
            Long manager = rs.wasNull() ? null : m;
            return new OrgNode(rs.getLong(1), rs.getString(2), rs.getString(3), Role.valueOf(rs.getString(4)), manager, rs.getString(6),
                    rs.getString(7) == null ? null : "/api/public/photos/" + rs.getString(7));
        });
    }
}
