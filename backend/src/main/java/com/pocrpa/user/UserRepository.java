package com.pocrpa.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmailIgnoreCase(String email);

    Optional<User> findByEmployeeIdIgnoreCase(String employeeId);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByEmployeeIdIgnoreCase(String employeeId);

    long countByRole(com.pocrpa.security.Role role);

    /**
     * Everyone who reports to :rootId, directly or through other managers
     * (the whole reporting tree below that person). Used for "my team" visibility.
     * Parameters are bound, never concatenated, so this is safe from SQL injection.
     */
    @Query(value = """
            WITH RECURSIVE tree AS (
                SELECT id FROM users WHERE manager_id = :rootId
                UNION
                SELECT u.id FROM users u JOIN tree t ON u.manager_id = t.id
            )
            SELECT id FROM tree
            """, nativeQuery = true)
    List<Long> findAllSubordinateIds(@Param("rootId") Long rootId);
}
