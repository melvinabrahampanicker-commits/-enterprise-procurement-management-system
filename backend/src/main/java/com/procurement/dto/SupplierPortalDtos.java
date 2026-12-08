package com.procurement.dto;

import com.procurement.dto.CommonDtos.ChartPoint;
import com.procurement.dto.ProcurementDtos.PurchaseOrderDto;
import com.procurement.dto.ProcurementDtos.PurchaseOrderHistoryDto;
import com.procurement.enums.PurchaseOrderStatus;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class SupplierPortalDtos {
    private SupplierPortalDtos() {}

    public record SupplierDashboardDto(
            Map<String, Long> counts,
            List<ChartPoint> ordersByStatus,
            List<PurchaseOrderDto> recentOrders,
            List<PurchaseOrderDto> upcomingDeliveries,
            List<PurchaseOrderHistoryDto> recentActivity) {}

    public record AcknowledgeOrderRequest(
            LocalDate estimatedDeliveryDate,
            @Size(max = 1000) String remarks) {}

    public record DeclineOrderRequest(
            @NotBlank(message = "A reason is required when declining a purchase order")
            @Size(max = 1000) String reason) {}

    public record DispatchOrderRequest(
            LocalDate dispatchDate,
            LocalDate estimatedDeliveryDate,
            @NotBlank(message = "A shipment or tracking reference is required")
            @Size(max = 120) String trackingNumber,
            @Size(max = 120) String carrier,
            @Size(max = 1000) String deliveryNotes) {}

    public record DeliveryUpdateRequest(
            @NotNull(message = "Target delivery status is required")
            PurchaseOrderStatus status,
            LocalDate dispatchDate,
            LocalDate estimatedDeliveryDate,
            @Size(max = 120) String trackingNumber,
            @Size(max = 120) String carrier,
            @Size(max = 1000) String deliveryNotes) {}

    public record ConfirmDeliveryRequest(
            @Size(max = 1000) String deliveryNotes) {}

    public record SupplierProfileDto(
            Long id,
            String name,
            String contactName,
            String contactEmail,
            String contactPhone,
            String address,
            String taxId,
            boolean active,
            Instant createdAt,
            Instant updatedAt,
            Long userId,
            String userFullName,
            String userEmail) {}

    public record UpdateSupplierProfileRequest(
            @Size(max = 150) String contactName,
            @Email(message = "Enter a valid contact email address")
            @Size(max = 254) String contactEmail,
            @Size(max = 40) String contactPhone,
            @Size(max = 500) String address,
            @Size(max = 60) String taxId) {}
}

