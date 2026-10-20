package com.pocrpa.attendance;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface AttendanceRepository extends JpaRepository<AttendanceEntry, Long> {

    List<AttendanceEntry> findByUserIdAndWorkDateBetweenOrderByWorkDateAscStartTimeAsc(Long userId, LocalDate from, LocalDate to);

    List<AttendanceEntry> findByUserIdInAndWorkDateBetween(Collection<Long> userIds, LocalDate from, LocalDate to);

    List<AttendanceEntry> findByUserIdAndWorkDate(Long userId, LocalDate workDate);
}
