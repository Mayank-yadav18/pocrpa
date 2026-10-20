package com.pocrpa.leave;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface LeaveRepository extends JpaRepository<LeaveRequest, Long> {

    List<LeaveRequest> findByUserIdOrderByStartDateDesc(Long userId);

    List<LeaveRequest> findByUserIdAndStatusIn(Long userId, Collection<LeaveStatus> statuses);

    List<LeaveRequest> findByUserIdInOrderByCreatedAtDesc(Collection<Long> userIds);

    List<LeaveRequest> findByStatusAndStartDateLessThanEqualAndEndDateGreaterThanEqual(
            LeaveStatus status, LocalDate to, LocalDate from);

    /** Leaves of the given people that touch the date range [from, to]. */
    @Query("select l from LeaveRequest l where l.userId in :ids and l.status in :statuses "
            + "and l.startDate <= :to and l.endDate >= :from")
    List<LeaveRequest> findOverlapping(@Param("ids") Collection<Long> ids,
                                       @Param("statuses") Collection<LeaveStatus> statuses,
                                       @Param("from") LocalDate from, @Param("to") LocalDate to);
}
