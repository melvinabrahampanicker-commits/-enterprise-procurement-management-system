package com.procurement.mapper;

import com.procurement.dto.ProcurementDtos.*;
import com.procurement.entity.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class ProcurementMapper {
    private ProcurementMapper() {}

    public static RequisitionSummaryDto toSummary(Requisition r) {
        return new RequisitionSummaryDto(r.getId(), r.getReference(), r.getTitle(), r.getStatus(), r.getTotalAmount(),
                r.getCurrency(), r.getRequester().getFullName(),
                r.getDepartment() == null ? null : r.getDepartment().getName(),
                r.getAssignedApprover() == null ? null : r.getAssignedApprover().getFullName(),
                r.getSubmittedAt(), r.getCreatedAt(), r.getUpdatedAt());
    }

    public static ItemDto toDto(RequisitionItem i) {
        return new ItemDto(i.getId(), i.getDescription(), i.getQuantity(), i.getUnitPrice(), i.lineTotal());
    }

    public static ApprovalRecordDto toDto(ApprovalRecord a) {
        return new ApprovalRecordDto(a.getId(), a.getStage(), a.getDecision(), a.getReviewer().getId(),
                a.getReviewer().getFullName(), a.getComment(), a.getDecidedAt());
    }

    public static RequisitionDto toDto(Requisition r, List<ApprovalRecord> approvals, Long poId,
                                       Map<String, Boolean> actions) {
        return toDto(r, approvals, poId, null, actions);
    }

    public static RequisitionDto toDto(Requisition r, List<ApprovalRecord> approvals, Long poId,
                                       PurchaseOrderDto poDto, Map<String, Boolean> actions) {
        AppUser ap = r.getAssignedApprover();
        AppUser fin = r.getAssignedFinance();
        return new RequisitionDto(r.getId(), r.getReference(), r.getTitle(), r.getJustification(), r.getStatus(),
                r.getTotalAmount(), r.getCurrency(), r.getRequester().getId(), r.getRequester().getFullName(),
                r.getDepartment() == null ? null : r.getDepartment().getName(),
                ap == null ? null : ap.getId(), ap == null ? null : ap.getFullName(),
                fin == null ? null : fin.getId(), fin == null ? null : fin.getFullName(),
                r.isNeedsFinanceReview(), r.getSubmittedAt(), r.getCreatedAt(), r.getUpdatedAt(),
                r.getItems().stream().map(ProcurementMapper::toDto).toList(),
                approvals.stream().map(ProcurementMapper::toDto).toList(), poId, poDto, actions);
    }

    public static SupplierDto toDto(Supplier s) {
        return new SupplierDto(s.getId(), s.getName(), s.getContactName(), s.getContactEmail(), s.getContactPhone(),
                s.getAddress(), s.getTaxId(), s.isActive(), s.getCreatedAt());
    }

    public static PurchaseOrderHistoryDto toDto(PurchaseOrderHistory h) {
        return new PurchaseOrderHistoryDto(
                h.getId(),
                h.getPurchaseOrder().getId(),
                h.getPurchaseOrder().getPoNumber(),
                h.getActorUserId(),
                h.getActorName(),
                h.getActorRole(),
                h.getAction(),
                h.getPreviousStatus(),
                h.getNewStatus(),
                h.getTrackingNumber(),
                h.getRemarks(),
                h.getCreatedAt()
        );
    }

    public static PurchaseOrderDto toDto(PurchaseOrder po) {
        return toDto(po, List.of());
    }

    public static PurchaseOrderDto toDto(PurchaseOrder po, List<PurchaseOrderHistory> history) {
        boolean overdue = isOverdue(po);
        Supplier s = po.getSupplier();
        Requisition req = po.getRequisition();
        AppUser creator = po.getCreatedBy();
        String deptName = req != null && req.getDepartment() != null ? req.getDepartment().getName() : "Enterprise Procurement";
        String deliveryAddr = po.getDeliveryAddress() != null && !po.getDeliveryAddress().isBlank()
                ? po.getDeliveryAddress()
                : "ProcureHub Corporate Receiving Dock - " + deptName;
        return new PurchaseOrderDto(
                po.getId(),
                po.getPoNumber(),
                req == null ? null : req.getId(),
                req == null ? null : req.getReference(),
                s == null ? null : s.getId(),
                s == null ? null : s.getName(),
                s == null ? null : s.getContactName(),
                s == null ? null : s.getContactEmail(),
                s == null ? null : s.getContactPhone(),
                s == null ? null : s.getAddress(),
                po.getStatus(),
                po.getTotalAmount(),
                po.getCurrency(),
                po.getExpectedDelivery(),
                overdue,
                creator == null ? null : creator.getFullName(),
                creator == null ? null : creator.getEmail(),
                deptName,
                po.getAcknowledgedAt(),
                po.getDeclinedAt(),
                po.getDeclineReason(),
                po.getDispatchDate(),
                po.getEstimatedDeliveryDate(),
                po.getTrackingNumber(),
                po.getCarrier(),
                po.getDeliveryNotes(),
                po.getDeliveredAt(),
                deliveryAddr,
                po.getDeliveryInstructions(),
                po.getCreatedAt(),
                po.getUpdatedAt(),
                po.getItems().stream().map(i -> new ItemDto(i.getId(), i.getDescription(), i.getQuantity(),
                        i.getUnitPrice(), i.getQuantity().multiply(i.getUnitPrice())
                        .setScale(2, java.math.RoundingMode.HALF_UP))).toList(),
                history == null ? List.of() : history.stream().map(ProcurementMapper::toDto).toList()
        );
    }

    public static boolean isOverdue(PurchaseOrder po) {
        LocalDate deadline = po.getExpectedDelivery();
        return deadline != null
                && deadline.isBefore(LocalDate.now())
                && po.getStatus() != com.procurement.enums.PurchaseOrderStatus.DELIVERED
                && po.getStatus() != com.procurement.enums.PurchaseOrderStatus.CANCELLED
                && po.getStatus() != com.procurement.enums.PurchaseOrderStatus.DECLINED;
    }
}
