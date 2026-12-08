package com.procurement.controller;

import com.procurement.dto.CommonDtos.PageResponse;
import com.procurement.dto.ProcurementDtos.PurchaseOrderDto;
import com.procurement.dto.ProcurementDtos.PurchaseOrderHistoryDto;
import com.procurement.dto.SupplierPortalDtos.*;
import com.procurement.enums.PurchaseOrderStatus;
import com.procurement.security.SecurityUtils;
import com.procurement.service.SupplierPortalService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/supplier")
@PreAuthorize("hasRole('SUPPLIER')")
@Tag(name = "Supplier Portal")
public class SupplierPortalController {
    private static final Set<String> ORDER_SORTABLE =
            Set.of("createdAt", "updatedAt", "expectedDelivery", "totalAmount", "poNumber", "status");

    private final SupplierPortalService supplierPortal;

    public SupplierPortalController(SupplierPortalService supplierPortal) {
        this.supplierPortal = supplierPortal;
    }

    @GetMapping("/dashboard")
    @Operation(summary = "Supplier portal dashboard statistics, recent orders, deadlines and activity")
    public SupplierDashboardDto dashboard() {
        return supplierPortal.dashboard(SecurityUtils.currentPrincipal());
    }

    @GetMapping("/orders")
    @Operation(summary = "List purchase orders assigned to the authenticated supplier's company")
    public PageResponse<PurchaseOrderDto> listOrders(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) PurchaseOrderStatus status,
            @RequestParam(required = false) String deliveryStatus,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fromDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate toDate,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String direction) {
        var pageable = PageUtil.of(page, size, sort, direction, ORDER_SORTABLE, "createdAt", Sort.Direction.DESC);
        return PageResponse.of(supplierPortal.listOrders(
                SecurityUtils.currentPrincipal(), q, status, deliveryStatus, fromDate, toDate, pageable));
    }

    @GetMapping("/orders/{id}")
    @Operation(summary = "Purchase order details for the authenticated supplier's company")
    public PurchaseOrderDto getOrder(@PathVariable Long id) {
        return supplierPortal.getOrder(SecurityUtils.currentPrincipal(), id);
    }

    @PostMapping("/orders/{id}/acknowledge")
    @Operation(summary = "Acknowledge / accept a purchase order")
    public PurchaseOrderDto acknowledgeOrder(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) AcknowledgeOrderRequest body) {
        return supplierPortal.acknowledgeOrder(
                SecurityUtils.currentPrincipal(), id, body == null ? new AcknowledgeOrderRequest(null, null) : body);
    }

    @PostMapping("/orders/{id}/decline")
    @Operation(summary = "Decline a purchase order with a mandatory reason")
    public PurchaseOrderDto declineOrder(
            @PathVariable Long id,
            @Valid @RequestBody DeclineOrderRequest body) {
        return supplierPortal.declineOrder(SecurityUtils.currentPrincipal(), id, body);
    }

    @PostMapping("/orders/{id}/dispatch")
    @Operation(summary = "Mark an acknowledged or preparing order as dispatched with tracking details")
    public PurchaseOrderDto dispatchOrder(
            @PathVariable Long id,
            @Valid @RequestBody DispatchOrderRequest body) {
        return supplierPortal.dispatchOrder(SecurityUtils.currentPrincipal(), id, body);
    }

    @PostMapping("/orders/{id}/delivery-update")
    @Operation(summary = "Provide a delivery status update (preparing, dispatched, in transit, partially delivered, delivered)")
    public PurchaseOrderDto deliveryUpdate(
            @PathVariable Long id,
            @Valid @RequestBody DeliveryUpdateRequest body) {
        return supplierPortal.updateDelivery(SecurityUtils.currentPrincipal(), id, body);
    }

    @PostMapping("/orders/{id}/confirm-delivery")
    @Operation(summary = "Mark an order as delivered")
    public PurchaseOrderDto confirmDelivery(
            @PathVariable Long id,
            @Valid @RequestBody(required = false) ConfirmDeliveryRequest body) {
        return supplierPortal.confirmDelivery(
                SecurityUtils.currentPrincipal(), id, body == null ? new ConfirmDeliveryRequest(null) : body);
    }

    @GetMapping("/orders/{id}/history")
    @Operation(summary = "Delivery and status history for a specific purchase order")
    public List<PurchaseOrderHistoryDto> getOrderHistory(@PathVariable Long id) {
        return supplierPortal.getOrderHistory(SecurityUtils.currentPrincipal(), id);
    }

    @GetMapping("/history")
    @Operation(summary = "Paginated delivery and status history across all purchase orders for the supplier")
    public PageResponse<PurchaseOrderHistoryDto> listSupplierHistory(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        var pageable = PageUtil.of(page, size, "createdAt", "desc", Set.of("createdAt"), "createdAt", Sort.Direction.DESC);
        return PageResponse.of(supplierPortal.listSupplierHistory(SecurityUtils.currentPrincipal(), pageable));
    }

    @GetMapping("/profile")
    @Operation(summary = "View supplier company profile")
    public SupplierProfileDto getProfile() {
        return supplierPortal.getProfile(SecurityUtils.currentPrincipal());
    }

    @PutMapping("/profile")
    @Operation(summary = "Update permitted supplier company profile fields")
    public SupplierProfileDto updateProfile(@Valid @RequestBody UpdateSupplierProfileRequest body) {
        return supplierPortal.updateProfile(SecurityUtils.currentPrincipal(), body);
    }
}

