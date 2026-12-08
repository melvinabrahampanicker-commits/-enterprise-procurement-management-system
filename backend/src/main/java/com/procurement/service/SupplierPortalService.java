package com.procurement.service;

import com.procurement.dto.ProcurementDtos.PurchaseOrderDto;
import com.procurement.dto.ProcurementDtos.PurchaseOrderHistoryDto;
import com.procurement.dto.SupplierPortalDtos.*;
import com.procurement.enums.PurchaseOrderStatus;
import com.procurement.security.AppUserPrincipal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDate;
import java.util.List;

public interface SupplierPortalService {
    SupplierDashboardDto dashboard(AppUserPrincipal actor);

    Page<PurchaseOrderDto> listOrders(AppUserPrincipal actor, String q, PurchaseOrderStatus status,
                                      String deliveryStatus, LocalDate fromDate, LocalDate toDate,
                                      Pageable pageable);

    PurchaseOrderDto getOrder(AppUserPrincipal actor, Long orderId);

    PurchaseOrderDto acknowledgeOrder(AppUserPrincipal actor, Long orderId, AcknowledgeOrderRequest request);

    PurchaseOrderDto declineOrder(AppUserPrincipal actor, Long orderId, DeclineOrderRequest request);

    PurchaseOrderDto dispatchOrder(AppUserPrincipal actor, Long orderId, DispatchOrderRequest request);

    PurchaseOrderDto updateDelivery(AppUserPrincipal actor, Long orderId, DeliveryUpdateRequest request);

    PurchaseOrderDto confirmDelivery(AppUserPrincipal actor, Long orderId, ConfirmDeliveryRequest request);

    List<PurchaseOrderHistoryDto> getOrderHistory(AppUserPrincipal actor, Long orderId);

    Page<PurchaseOrderHistoryDto> listSupplierHistory(AppUserPrincipal actor, Pageable pageable);

    SupplierProfileDto getProfile(AppUserPrincipal actor);

    SupplierProfileDto updateProfile(AppUserPrincipal actor, UpdateSupplierProfileRequest request);
}

