package com.procurement.service;

import com.procurement.dto.ProcurementDtos.*;
import com.procurement.enums.ApprovalStage;
import com.procurement.security.AppUserPrincipal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface ApprovalService {
    Page<RequisitionSummaryDto> pendingQueue(AppUserPrincipal actor, ApprovalStage stage, Pageable pageable);

    Page<ApprovalHistoryDto> history(AppUserPrincipal actor, ApprovalStage stage, Pageable pageable);

    RequisitionDto decide(AppUserPrincipal actor, Long requisitionId, ApprovalStage stage, DecisionRequest request);
}
