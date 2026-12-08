package com.procurement.controller;

import com.procurement.dto.CommonDtos.PageResponse;
import com.procurement.dto.ProcurementDtos.*;
import com.procurement.enums.PurchaseOrderStatus;
import com.procurement.security.SecurityUtils;
import com.procurement.service.PurchaseOrderService;
import com.procurement.service.SupplierService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Set;

@RestController
@RequestMapping("/api/v1")
@PreAuthorize("hasRole('PROCUREMENT_OFFICER')")
@Tag(name = "Procurement")
public class ProcurementController {
    private final SupplierService suppliers;
    private final PurchaseOrderService orders;

    public ProcurementController(SupplierService suppliers, PurchaseOrderService orders) {
        this.suppliers = suppliers;
        this.orders = orders;
    }

    @GetMapping("/suppliers")
    @PreAuthorize("hasAnyRole('PROCUREMENT_OFFICER','ADMIN')")
    @Operation(summary = "Supplier directory")
    public PageResponse<SupplierDto> suppliers(@RequestParam(required = false) String q,
                                               @RequestParam(required = false) Boolean active,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "20") int size) {
        var pageable = PageUtil.of(page, size, "name", "asc", Set.of("name", "createdAt"), "name", Sort.Direction.ASC);
        return PageResponse.of(suppliers.search(q, active, pageable));
    }

    @GetMapping("/suppliers/{id}")
    @PreAuthorize("hasAnyRole('PROCUREMENT_OFFICER','ADMIN')")
    public SupplierDto supplier(@PathVariable Long id) {
        return suppliers.get(id);
    }

    @PostMapping("/suppliers")
    @ResponseStatus(HttpStatus.CREATED)
    public SupplierDto createSupplier(@Valid @RequestBody SupplierRequest body) {
        return suppliers.create(body);
    }

    @PutMapping("/suppliers/{id}")
    public SupplierDto updateSupplier(@PathVariable Long id, @Valid @RequestBody SupplierRequest body) {
        return suppliers.update(id, body);
    }

    @GetMapping("/purchase-orders")
    @Operation(summary = "Purchase orders")
    public PageResponse<PurchaseOrderDto> purchaseOrders(@RequestParam(required = false) PurchaseOrderStatus status,
                                                         @RequestParam(defaultValue = "0") int page,
                                                         @RequestParam(defaultValue = "20") int size) {
        var pageable = PageUtil.of(page, size, "updatedAt", "desc", Set.of("updatedAt", "createdAt", "expectedDelivery"),
                "updatedAt", Sort.Direction.DESC);
        return PageResponse.of(orders.list(status, pageable));
    }

    @GetMapping("/purchase-orders/{id}")
    public PurchaseOrderDto purchaseOrder(@PathVariable Long id) {
        return orders.get(id);
    }

    @PostMapping("/purchase-orders")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a purchase order from a fully approved requisition")
    public PurchaseOrderDto createPurchaseOrder(@Valid @RequestBody CreatePurchaseOrderRequest body) {
        return orders.create(SecurityUtils.currentPrincipal(), body);
    }

    @PatchMapping("/purchase-orders/{id}/status")
    @Operation(summary = "Record a purchase order status change")
    public PurchaseOrderDto updateStatus(@PathVariable Long id, @Valid @RequestBody UpdatePoStatusRequest body) {
        return orders.updateStatus(id, body);
    }
}
