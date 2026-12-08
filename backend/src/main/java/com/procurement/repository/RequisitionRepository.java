package com.procurement.repository;

import com.procurement.entity.Requisition;
import com.procurement.enums.RequisitionStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

public interface RequisitionRepository extends JpaRepository<Requisition, Long>, JpaSpecificationExecutor<Requisition> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Requisition r where r.id = :id")
    java.util.Optional<Requisition> findByIdForUpdate(@Param("id") Long id);

    @Query(value = "select nextval('requisition_ref_seq')", nativeQuery = true)
    long nextReferenceNumber();

    @Query("select r.status, count(r) from Requisition r where r.requester.id = :uid group by r.status")
    List<Object[]> countByStatusForRequester(@Param("uid") Long uid);

    Page<Requisition> findByAssignedApprover_IdAndStatus(Long approverId, RequisitionStatus status, Pageable pageable);

    Page<Requisition> findByAssignedFinance_IdAndStatus(Long financeId, RequisitionStatus status, Pageable pageable);

    long countByAssignedApprover_IdAndStatus(Long approverId, RequisitionStatus status);

    long countByAssignedApprover_IdAndStatusAndSubmittedAtBefore(Long approverId, RequisitionStatus status, Instant before);

    long countByAssignedFinance_IdAndStatus(Long financeId, RequisitionStatus status);

    long countByStatus(RequisitionStatus status);

    Page<Requisition> findByStatus(RequisitionStatus status, Pageable pageable);

    List<Requisition> findTop5ByStatusOrderByUpdatedAtDesc(RequisitionStatus status);

    List<Requisition> findTop5ByRequester_IdOrderByUpdatedAtDesc(Long requesterId);

    List<Requisition> findTop5ByAssignedApprover_IdAndStatusOrderBySubmittedAtAsc(Long approverId, RequisitionStatus status);

    List<Requisition> findTop5ByAssignedFinance_IdAndStatusOrderBySubmittedAtAsc(Long financeId, RequisitionStatus status);

    @Query("select coalesce(d.name, 'Unassigned'), coalesce(sum(r.totalAmount), 0) from Requisition r "
            + "left join r.department d where r.status in :statuses group by d.name order by d.name")
    List<Object[]> spendingByDepartment(@Param("statuses") Collection<RequisitionStatus> statuses);

    @Query("select r.totalAmount from Requisition r where r.assignedFinance.id = :uid "
            + "and r.status in :statuses")
    List<java.math.BigDecimal> amountsForFinanceReviewer(@Param("uid") Long uid,
                                                          @Param("statuses") Collection<RequisitionStatus> statuses);
}
