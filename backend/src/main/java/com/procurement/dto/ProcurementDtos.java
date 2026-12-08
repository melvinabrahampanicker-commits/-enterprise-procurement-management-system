package com.procurement.dto;

import com.procurement.enums.ApprovalDecision;
import com.procurement.enums.ApprovalStage;
import com.procurement.enums.PurchaseOrderStatus;
import com.procurement.enums.RequisitionStatus;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class ProcurementDtos {
    private ProcurementDtos() {}

    // ---- Requisitions ----
    public record ItemRequest(
            @NotBlank @Size(max = 300) String description,
            @NotNull @DecimalMin(value = "0.01") @Digits(integer = 10, fraction = 2) BigDecimal quantity,
            @NotNull @DecimalMin(value = "0.00") @Digits(integer = 13, fraction = 2) BigDecimal unitPrice) {}

    public record RequisitionRequest(
            @NotBlank @Size(max = 200) String title,
            @Size(max = 2000) String justification,
            @NotEmpty(message = "At least one line item is required") @Size(max = 100) List<@Valid ItemRequest> items) {}

    public record SubmitRequest(@NotNull(message = "An approver must be selected") Long approverId,
                                Long financeReviewerId) {}

    public record ItemDto(Long id, String description, BigDecimal quantity, BigDecimal unitPrice, BigDecimal lineTotal) {}

    public record ApprovalRecordDto(Long id, ApprovalStage stage, ApprovalDecision decision, Long reviewerId,
                                    String reviewerName, String comment, Instant decidedAt) {}

    public record RequisitionSummaryDto(Long id, String reference, String title, RequisitionStatus status,
                                        BigDecimal totalAmount, String currency, String requesterName,
                                        String departmentName, String approverName, Instant submittedAt,
                                        Instant createdAt, Instant updatedAt) {}

    public record RequisitionDto(Long id, String reference, String title, String justification,
                                 RequisitionStatus status, BigDecimal totalAmount, String currency,
                                 Long requesterId, String requesterName, String departmentName,
                                 Long approverId, String approverName, Long financeReviewerId,
                                 String financeReviewerName, boolean needsFinanceReview,
                                 Instant submittedAt, Instant createdAt, Instant updatedAt,
                                 List<ItemDto> items, List<ApprovalRecordDto> approvals,
                                 Long purchaseOrderId, PurchaseOrderDto purchaseOrder,
                                 Map<String, Boolean> actions) {
        public RequisitionDto(Long id, String reference, String title, String justification,
                              RequisitionStatus status, BigDecimal totalAmount, String currency,
                              Long requesterId, String requesterName, String departmentName,
                              Long approverId, String approverName, Long financeReviewerId,
                              String financeReviewerName, boolean needsFinanceReview,
                              Instant submittedAt, Instant createdAt, Instant updatedAt,
                              List<ItemDto> items, List<ApprovalRecordDto> approvals,
                              Long purchaseOrderId, Map<String, Boolean> actions) {
            this(id, reference, title, justification, status, totalAmount, currency,
                    requesterId, requesterName, departmentName, approverId, approverName,
                    financeReviewerId, financeReviewerName, needsFinanceReview,
                    submittedAt, createdAt, updatedAt, items, approvals, purchaseOrderId, null, actions);
        }
    }

    // ---- Approvals ----
    public record DecisionRequest(@NotNull ApprovalDecision decision, @Size(max = 1000) String comment) {}

    public record ApprovalHistoryDto(Long requisitionId, String reference, String title, String requesterName,
                                     String departmentName, BigDecimal totalAmount, String currency,
                                     ApprovalDecision decision, String comment, Instant decidedAt) {}

    // ---- Suppliers ----
    public record SupplierRequest(
            @NotBlank @Size(max = 200) String name,
            @Size(max = 150) String contactName,
            @Email @Size(max = 254) String contactEmail,
            @Size(max = 40) String contactPhone,
            @Size(max = 500) String address,
            @Size(max = 60) String taxId,
            Boolean active) {}

    public record SupplierDto(Long id, String name, String contactName, String contactEmail, String contactPhone,
                              String address, String taxId, boolean active, Instant createdAt) {}

    // ---- Purchase orders ----
    public record CreatePurchaseOrderRequest(@NotNull Long requisitionId, @NotNull Long supplierId,
                                             @FutureOrPresent LocalDate expectedDelivery,
                                             @Size(max = 500) String deliveryAddress,
                                             @Size(max = 1000) String deliveryInstructions) {
        public CreatePurchaseOrderRequest(Long requisitionId, Long supplierId, LocalDate expectedDelivery) {
            this(requisitionId, supplierId, expectedDelivery, null, null);
        }
    }

    public record UpdatePoStatusRequest(@NotNull PurchaseOrderStatus status,
                                        @Size(max = 1000) String remarks) {
        public UpdatePoStatusRequest(PurchaseOrderStatus status) {
            this(status, null);
        }
    }

    public record PurchaseOrderHistoryDto(Long id, Long purchaseOrderId, String poNumber,
                                          Long actorUserId, String actorName, String actorRole,
                                          String action, PurchaseOrderStatus previousStatus,
                                          PurchaseOrderStatus newStatus, String trackingNumber,
                                          String remarks, Instant createdAt) {}

    public record PurchaseOrderDto(Long id, String poNumber, Long requisitionId, String requisitionReference,
                                   Long supplierId, String supplierName, String supplierContactName,
                                   String supplierContactEmail, String supplierContactPhone, String supplierAddress,
                                   PurchaseOrderStatus status, BigDecimal totalAmount, String currency,
                                   LocalDate expectedDelivery, boolean overdue, String createdByName,
                                   String createdByEmail, String departmentName,
                                   Instant acknowledgedAt, Instant declinedAt, String declineReason,
                                   LocalDate dispatchDate, LocalDate estimatedDeliveryDate,
                                   String trackingNumber, String carrier, String deliveryNotes,
                                   Instant deliveredAt, String deliveryAddress, String deliveryInstructions,
                                   Instant createdAt, Instant updatedAt, List<ItemDto> items,
                                   List<PurchaseOrderHistoryDto> history) {
        public PurchaseOrderDto(Long id, String poNumber, Long requisitionId, String requisitionReference,
                                Long supplierId, String supplierName, PurchaseOrderStatus status,
                                BigDecimal totalAmount, String currency, LocalDate expectedDelivery,
                                boolean overdue, String createdByName, Instant createdAt, Instant updatedAt,
                                List<ItemDto> items) {
            this(id, poNumber, requisitionId, requisitionReference, supplierId, supplierName,
                    null, null, null, null, status, totalAmount, currency, expectedDelivery, overdue,
                    createdByName, null, null, null, null, null, null, null, null, null, null,
                    null, null, null, createdAt, updatedAt, items, List.of());
        }
    }

    // ---- Dashboards ----
    public record DashboardDto(Map<String, Long> counts, List<CommonDtos.ChartPoint> chartPrimary,
                               List<CommonDtos.ChartPoint> chartSecondary,
                               List<RequisitionSummaryDto> recentRequisitions,
                               List<CommonDtos.ActivityItem> activity) {}
}
