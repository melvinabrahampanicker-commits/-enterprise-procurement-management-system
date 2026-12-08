package com.procurement.controller;

import com.procurement.dto.CommonDtos.PageResponse;
import com.procurement.dto.ProcurementDtos.*;
import com.procurement.enums.ApprovalStage;
import com.procurement.security.SecurityUtils;
import com.procurement.service.ApprovalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Set;

@RestController
@RequestMapping("/api/v1/approvals")
@Tag(name = "Approvals")
public class ApprovalController {
    private final ApprovalService service;

    public ApprovalController(ApprovalService service) {
        this.service = service;
    }

    // ---- Manager stage (APPROVER) ----

    @GetMapping("/manager/pending")
    @PreAuthorize("hasRole('APPROVER')")
    @Operation(summary = "Requisitions assigned to me for manager approval")
    public PageResponse<RequisitionSummaryDto> managerPending(@RequestParam(defaultValue = "0") int page,
                                                              @RequestParam(defaultValue = "20") int size) {
        return PageResponse.of(service.pendingQueue(SecurityUtils.currentPrincipal(), ApprovalStage.MANAGER,
                PageUtil.of(page, size, "submittedAt", "asc", Set.of("submittedAt", "totalAmount"), "submittedAt", Sort.Direction.ASC)));
    }

    @GetMapping("/manager/history")
    @PreAuthorize("hasRole('APPROVER')")
    public PageResponse<ApprovalHistoryDto> managerHistory(@RequestParam(defaultValue = "0") int page,
                                                           @RequestParam(defaultValue = "20") int size) {
        return PageResponse.of(service.history(SecurityUtils.currentPrincipal(), ApprovalStage.MANAGER,
                PageUtil.of(page, size, "decidedAt", "desc", Set.of("decidedAt"), "decidedAt", Sort.Direction.DESC)));
    }

    @PostMapping("/manager/{requisitionId}/decision")
    @PreAuthorize("hasRole('APPROVER')")
    @Operation(summary = "Approve or reject an assigned requisition (manager stage)")
    public RequisitionDto managerDecide(@PathVariable Long requisitionId, @Valid @RequestBody DecisionRequest body) {
        return service.decide(SecurityUtils.currentPrincipal(), requisitionId, ApprovalStage.MANAGER, body);
    }

    // ---- Finance stage (FINANCE_CONTROLLER) ----

    @GetMapping("/finance/pending")
    @PreAuthorize("hasRole('FINANCE_CONTROLLER')")
    public PageResponse<RequisitionSummaryDto> financePending(@RequestParam(defaultValue = "0") int page,
                                                              @RequestParam(defaultValue = "20") int size) {
        return PageResponse.of(service.pendingQueue(SecurityUtils.currentPrincipal(), ApprovalStage.FINANCE,
                PageUtil.of(page, size, "submittedAt", "asc", Set.of("submittedAt", "totalAmount"), "submittedAt", Sort.Direction.ASC)));
    }

    @GetMapping("/finance/history")
    @PreAuthorize("hasRole('FINANCE_CONTROLLER')")
    public PageResponse<ApprovalHistoryDto> financeHistory(@RequestParam(defaultValue = "0") int page,
                                                           @RequestParam(defaultValue = "20") int size) {
        return PageResponse.of(service.history(SecurityUtils.currentPrincipal(), ApprovalStage.FINANCE,
                PageUtil.of(page, size, "decidedAt", "desc", Set.of("decidedAt"), "decidedAt", Sort.Direction.DESC)));
    }

    @PostMapping("/finance/{requisitionId}/decision")
    @PreAuthorize("hasRole('FINANCE_CONTROLLER')")
    @Operation(summary = "Record a financial review decision (finance stage)")
    public RequisitionDto financeDecide(@PathVariable Long requisitionId, @Valid @RequestBody DecisionRequest body) {
        return service.decide(SecurityUtils.currentPrincipal(), requisitionId, ApprovalStage.FINANCE, body);
    }
}
