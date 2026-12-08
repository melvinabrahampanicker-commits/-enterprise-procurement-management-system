package com.procurement.repository;

import com.procurement.entity.ApprovalRecord;
import com.procurement.enums.ApprovalDecision;
import com.procurement.enums.ApprovalStage;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ApprovalRecordRepository extends JpaRepository<ApprovalRecord, Long> {
    List<ApprovalRecord> findByRequisition_IdOrderByDecidedAtAscIdAsc(Long requisitionId);

    Page<ApprovalRecord> findByReviewer_IdAndStage(Long reviewerId, ApprovalStage stage, Pageable pageable);

    long countByReviewer_IdAndStageAndDecision(Long reviewerId, ApprovalStage stage, ApprovalDecision decision);

    boolean existsByRequisition_IdAndReviewer_Id(Long requisitionId, Long reviewerId);
}
