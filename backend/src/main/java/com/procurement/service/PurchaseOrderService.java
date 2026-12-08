package com.procurement.service;

import com.procurement.dto.ProcurementDtos.*;
import com.procurement.enums.PurchaseOrderStatus;
import com.procurement.security.AppUserPrincipal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface PurchaseOrderService {
    Page<PurchaseOrderDto> list(PurchaseOrderStatus status, Pageable pageable);

    PurchaseOrderDto get(Long id);

    PurchaseOrderDto create(AppUserPrincipal actor, CreatePurchaseOrderRequest request);

    PurchaseOrderDto updateStatus(Long id, UpdatePoStatusRequest request);
}
