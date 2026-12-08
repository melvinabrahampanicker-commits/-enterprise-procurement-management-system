package com.procurement.service.impl;

import com.procurement.audit.AuditService;
import com.procurement.dto.ProcurementDtos.*;
import com.procurement.entity.ApprovalPolicy;
import com.procurement.entity.ApprovalRecord;
import com.procurement.entity.Requisition;
import com.procurement.enums.ApprovalDecision;
import com.procurement.enums.ApprovalStage;
import com.procurement.enums.RequisitionStatus;
import com.procurement.enums.RoleName;
import com.procurement.exception.ApiException;
import com.procurement.mapper.ProcurementMapper;
import com.procurement.repository.*;
import com.procurement.security.AppUserPrincipal;
import com.procurement.service.ApprovalService;
import com.procurement.service.RequisitionService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

@Service
@Transactional
public class ApprovalServiceImpl implements ApprovalService {
    private final RequisitionRepository requisitions;
    private final ApprovalRecordRepository records;
    private final ApprovalPolicyRepository policies;
    private final UserRepository users;
    private final RequisitionService requisitionService;
    private final AuditService audit;

    public ApprovalServiceImpl(RequisitionRepository requisitions, ApprovalRecordRepository records,
                               ApprovalPolicyRepository policies, UserRepository users,
                               RequisitionService requisitionService, AuditService audit) {
        this.requisitions = requisitions;
        this.records = records;
        this.policies = policies;
        this.users = users;
        this.requisitionService = requisitionService;
        this.audit = audit;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<RequisitionSummaryDto> pendingQueue(AppUserPrincipal actor, ApprovalStage stage, Pageable pageable) {
        requireRole(actor, stage);
        Page<Requisition> page = stage == ApprovalStage.MANAGER
                ? requisitions.findByAssignedApprover_IdAndStatus(actor.getId(), RequisitionStatus.PENDING_APPROVAL, pageable)
                : requisitions.findByAssignedFinance_IdAndStatus(actor.getId(), RequisitionStatus.PENDING_FINANCE, pageable);
        return page.map(ProcurementMapper::toSummary);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ApprovalHistoryDto> history(AppUserPrincipal actor, ApprovalStage stage, Pageable pageable) {
        requireRole(actor, stage);
        return records.findByReviewer_IdAndStage(actor.getId(), stage, pageable).map(a -> {
            Requisition r = a.getRequisition();
            return new ApprovalHistoryDto(r.getId(), r.getReference(), r.getTitle(), r.getRequester().getFullName(),
                    r.getDepartment() == null ? null : r.getDepartment().getName(), r.getTotalAmount(),
                    r.getCurrency(), a.getDecision(), a.getComment(), a.getDecidedAt());
        });
    }

    @Override
    public RequisitionDto decide(AppUserPrincipal actor, Long requisitionId, ApprovalStage stage, DecisionRequest req) {
        requireRole(actor, stage);
        Requisition r = requisitions.findByIdForUpdate(requisitionId)
                .orElseThrow(() -> ApiException.notFound("Requisition not found."));
        ApprovalPolicy policy = policies.findFirstByActiveTrueOrderByIdAsc().orElse(null);
        boolean allowSelf = policy != null && policy.isAllowSelfApproval();

        RequisitionStatus expected = stage == ApprovalStage.MANAGER
                ? RequisitionStatus.PENDING_APPROVAL : RequisitionStatus.PENDING_FINANCE;
        var assigned = stage == ApprovalStage.MANAGER ? r.getAssignedApprover() : r.getAssignedFinance();

        if (assigned == null || !assigned.getId().equals(actor.getId())) {
            deny(r, actor, stage, "not-assigned");
            throw ApiException.forbidden("This requisition is not assigned to you.");
        }
        if (r.getRequester().getId().equals(actor.getId()) && !allowSelf) {
            deny(r, actor, stage, "self-approval");
            throw ApiException.forbidden("You cannot decide on your own requisition.");
        }
        if (r.getStatus() != expected) {
            throw ApiException.conflict("This requisition is not awaiting your decision.");
        }
        if (req.decision() == ApprovalDecision.REJECTED && (req.comment() == null || req.comment().isBlank())) {
            throw ApiException.badRequest("A comment is required when rejecting a requisition.");
        }

        ApprovalRecord rec = new ApprovalRecord();
        rec.setRequisition(r);
        rec.setStage(stage);
        rec.setDecision(req.decision());
        rec.setReviewer(users.getReferenceById(actor.getId()));
        rec.setComment(req.comment() == null ? null : req.comment().trim());
        records.save(rec);

        if (req.decision() == ApprovalDecision.REJECTED) {
            r.setStatus(RequisitionStatus.REJECTED);
        } else if (stage == ApprovalStage.MANAGER && r.isNeedsFinanceReview()) {
            r.setStatus(RequisitionStatus.PENDING_FINANCE);
        } else {
            r.setStatus(RequisitionStatus.APPROVED);
        }
        requisitions.save(r);
        audit.record("APPROVAL_" + req.decision(), "REQUISITION", r.getId(),
                Map.of("stage", stage.name(), "reference", r.getReference(), "resultingStatus", r.getStatus().name()));
        return requisitionService.get(actor, requisitionId);
    }

    private void requireRole(AppUserPrincipal actor, ApprovalStage stage) {
        RoleName needed = stage == ApprovalStage.MANAGER ? RoleName.APPROVER : RoleName.FINANCE_CONTROLLER;
        if (!actor.hasRole(needed)) {
            throw ApiException.forbidden("You do not have permission to perform this action.");
        }
    }

    private void deny(Requisition r, AppUserPrincipal actor, ApprovalStage stage, String reason) {
        audit.record("APPROVAL_DENIED", "REQUISITION", r.getId(), Map.of("stage", stage.name(), "reason", reason));
    }
}
