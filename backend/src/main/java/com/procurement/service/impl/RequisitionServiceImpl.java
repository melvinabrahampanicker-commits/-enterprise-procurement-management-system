package com.procurement.service.impl;

import com.procurement.audit.AuditService;
import com.procurement.dto.ProcurementDtos.*;
import com.procurement.entity.*;
import com.procurement.enums.RequisitionStatus;
import com.procurement.enums.RoleName;
import com.procurement.exception.ApiException;
import com.procurement.mapper.ProcurementMapper;
import com.procurement.repository.*;
import com.procurement.security.AppUserPrincipal;
import com.procurement.service.RequisitionService;
import com.procurement.specification.RequisitionSpecifications;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@Transactional
public class RequisitionServiceImpl implements RequisitionService {
    private static final Set<RequisitionStatus> EDITABLE = EnumSet.of(RequisitionStatus.DRAFT, RequisitionStatus.REJECTED);
    private static final Set<RequisitionStatus> CANCELLABLE =
            EnumSet.of(RequisitionStatus.DRAFT, RequisitionStatus.REJECTED, RequisitionStatus.PENDING_APPROVAL);

    private final RequisitionRepository requisitions;
    private final UserRepository users;
    private final ApprovalPolicyRepository policies;
    private final ApprovalRecordRepository approvals;
    private final PurchaseOrderRepository orders;
    private final AuditService audit;

    public RequisitionServiceImpl(RequisitionRepository requisitions, UserRepository users,
                                  ApprovalPolicyRepository policies, ApprovalRecordRepository approvals,
                                  PurchaseOrderRepository orders, AuditService audit) {
        this.requisitions = requisitions;
        this.users = users;
        this.policies = policies;
        this.approvals = approvals;
        this.orders = orders;
        this.audit = audit;
    }

    @Override
    public RequisitionDto create(AppUserPrincipal actor, RequisitionRequest req) {
        AppUser requester = users.findById(actor.getId()).orElseThrow(() -> ApiException.notFound("User not found."));
        Requisition r = new Requisition();
        r.setReference("REQ-" + requisitions.nextReferenceNumber());
        r.setRequester(requester);
        r.setDepartment(requester.getDepartment());
        apply(r, req);
        r.setStatus(RequisitionStatus.DRAFT);
        r = requisitions.save(r);
        audit.record("REQUISITION_CREATED", "REQUISITION", r.getId(), Map.of("reference", r.getReference()));
        return view(r, actor);
    }

    @Override
    public RequisitionDto update(AppUserPrincipal actor, Long id, RequisitionRequest req) {
        Requisition r = findOwned(actor, id);
        if (!EDITABLE.contains(r.getStatus())) {
            throw ApiException.conflict("Only draft or rejected requisitions can be edited.");
        }
        apply(r, req);
        // Revising a rejected requisition returns it to draft for resubmission.
        r.setStatus(RequisitionStatus.DRAFT);
        r.setAssignedApprover(null);
        r.setAssignedFinance(null);
        r.setNeedsFinanceReview(false);
        requisitions.save(r);
        audit.record("REQUISITION_UPDATED", "REQUISITION", id, Map.of("reference", r.getReference()));
        return view(r, actor);
    }

    @Override
    public RequisitionDto submit(AppUserPrincipal actor, Long id, SubmitRequest req) {
        findOwned(actor, id);
        Requisition r = requisitions.findByIdForUpdate(id).orElseThrow(() -> ApiException.notFound("Requisition not found."));
        if (r.getStatus() != RequisitionStatus.DRAFT) {
            throw ApiException.conflict("Only draft requisitions can be submitted.");
        }
        if (r.getTotalAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw ApiException.badRequest("Requisition total must be greater than zero.");
        }
        ApprovalPolicy policy = policies.findFirstByActiveTrueOrderByIdAsc()
                .orElseThrow(() -> ApiException.conflict("No active approval policy is configured."));
        AppUser approver = validateReviewer(req.approverId(), RoleName.APPROVER, r, policy);
        boolean needsFinance = policy.isFinanceReviewRequired()
                && r.getTotalAmount().compareTo(policy.getFinanceThreshold()) >= 0;
        AppUser finance = null;
        if (needsFinance) {
            if (req.financeReviewerId() == null) {
                throw ApiException.badRequest("This requisition requires a finance reviewer (amount reaches the policy threshold).");
            }
            finance = validateReviewer(req.financeReviewerId(), RoleName.FINANCE_CONTROLLER, r, policy);
        }
        r.setAssignedApprover(approver);
        r.setAssignedFinance(finance);
        r.setNeedsFinanceReview(needsFinance);
        r.setStatus(RequisitionStatus.PENDING_APPROVAL);
        r.setSubmittedAt(Instant.now());
        requisitions.save(r);
        audit.record("REQUISITION_SUBMITTED", "REQUISITION", id,
                Map.of("reference", r.getReference(), "approverId", approver.getId(), "needsFinanceReview", needsFinance));
        return view(r, actor);
    }

    @Override
    public RequisitionDto cancel(AppUserPrincipal actor, Long id) {
        Requisition r = findOwned(actor, id);
        if (!CANCELLABLE.contains(r.getStatus())) {
            throw ApiException.conflict("This requisition can no longer be cancelled.");
        }
        r.setStatus(RequisitionStatus.CANCELLED);
        requisitions.save(r);
        audit.record("REQUISITION_CANCELLED", "REQUISITION", id, Map.of("reference", r.getReference()));
        return view(r, actor);
    }

    @Override
    @Transactional(readOnly = true)
    public RequisitionDto get(AppUserPrincipal actor, Long id) {
        Requisition r = requisitions.findById(id).orElseThrow(() -> ApiException.notFound("Requisition not found."));
        if (!canView(actor, r)) {
            // 404 rather than 403 so record existence is not disclosed (IDOR protection).
            throw ApiException.notFound("Requisition not found.");
        }
        return view(r, actor);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<RequisitionSummaryDto> listMine(AppUserPrincipal actor, RequisitionStatus status, String q, Pageable pageable) {
        return requisitions.findAll(RequisitionSpecifications.forRequester(actor.getId(), status, q), pageable)
                .map(ProcurementMapper::toSummary);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<RequisitionSummaryDto> listEligibleForOrdering(Pageable pageable) {
        return requisitions.findByStatus(RequisitionStatus.APPROVED, pageable).map(ProcurementMapper::toSummary);
    }

    // ---- helpers ----

    private void apply(Requisition r, RequisitionRequest req) {
        r.setTitle(req.title().trim());
        r.setJustification(req.justification() == null ? null : req.justification().trim());
        List<RequisitionItem> items = req.items().stream().map(i -> {
            RequisitionItem item = new RequisitionItem();
            item.setDescription(i.description().trim());
            item.setQuantity(i.quantity());
            item.setUnitPrice(i.unitPrice());
            return item;
        }).toList();
        r.replaceItems(items);
    }

    private Requisition findOwned(AppUserPrincipal actor, Long id) {
        Requisition r = requisitions.findById(id).orElseThrow(() -> ApiException.notFound("Requisition not found."));
        if (!r.getRequester().getId().equals(actor.getId())) {
            throw ApiException.notFound("Requisition not found.");
        }
        return r;
    }

    private AppUser validateReviewer(Long reviewerId, RoleName required, Requisition r, ApprovalPolicy policy) {
        AppUser reviewer = users.findById(reviewerId)
                .orElseThrow(() -> ApiException.badRequest("Selected reviewer does not exist."));
        if (!reviewer.isActive() || !reviewer.hasRole(required)) {
            throw ApiException.badRequest("Selected reviewer is not an active " + required + ".");
        }
        if (reviewer.getId().equals(r.getRequester().getId()) && !policy.isAllowSelfApproval()) {
            throw ApiException.badRequest("You cannot assign yourself as a reviewer of your own requisition.");
        }
        return reviewer;
    }

    private boolean canView(AppUserPrincipal actor, Requisition r) {
        Long uid = actor.getId();
        if (r.getRequester().getId().equals(uid)) return true;
        if (actor.hasRole(RoleName.APPROVER) && r.getAssignedApprover() != null
                && r.getAssignedApprover().getId().equals(uid)) return true;
        if (actor.hasRole(RoleName.FINANCE_CONTROLLER) && r.getAssignedFinance() != null
                && r.getAssignedFinance().getId().equals(uid)) return true;
        if ((actor.hasRole(RoleName.APPROVER) || actor.hasRole(RoleName.FINANCE_CONTROLLER))
                && approvals.existsByRequisition_IdAndReviewer_Id(r.getId(), uid)) return true;
        return actor.hasRole(RoleName.PROCUREMENT_OFFICER)
                && (r.getStatus() == RequisitionStatus.APPROVED || r.getStatus() == RequisitionStatus.ORDERED);
    }

    private RequisitionDto view(Requisition r, AppUserPrincipal actor) {
        Long uid = actor.getId();
        boolean owner = r.getRequester().getId().equals(uid);
        Map<String, Boolean> actions = new LinkedHashMap<>();
        actions.put("canEdit", owner && EDITABLE.contains(r.getStatus()));
        actions.put("canSubmit", owner && r.getStatus() == RequisitionStatus.DRAFT);
        actions.put("canCancel", owner && CANCELLABLE.contains(r.getStatus()));
        actions.put("canDecideManager", actor.hasRole(RoleName.APPROVER) && r.getStatus() == RequisitionStatus.PENDING_APPROVAL
                && r.getAssignedApprover() != null && r.getAssignedApprover().getId().equals(uid));
        actions.put("canDecideFinance", actor.hasRole(RoleName.FINANCE_CONTROLLER) && r.getStatus() == RequisitionStatus.PENDING_FINANCE
                && r.getAssignedFinance() != null && r.getAssignedFinance().getId().equals(uid));
        actions.put("canCreatePurchaseOrder", actor.hasRole(RoleName.PROCUREMENT_OFFICER)
                && r.getStatus() == RequisitionStatus.APPROVED);
        PurchaseOrder po = orders.findByRequisition_Id(r.getId()).orElse(null);
        Long poId = po == null ? null : po.getId();
        PurchaseOrderDto poDto = po == null ? null : ProcurementMapper.toDto(po);
        return ProcurementMapper.toDto(r, approvals.findByRequisition_IdOrderByDecidedAtAscIdAsc(r.getId()), poId, poDto, actions);
    }
}
