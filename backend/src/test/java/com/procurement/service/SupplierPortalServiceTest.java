package com.procurement.service;

import com.procurement.audit.AuditService;
import com.procurement.dto.ProcurementDtos.PurchaseOrderDto;
import com.procurement.dto.SupplierPortalDtos.*;
import com.procurement.entity.*;
import com.procurement.enums.PurchaseOrderStatus;
import com.procurement.enums.RoleName;
import com.procurement.exception.ApiException;
import com.procurement.repository.PurchaseOrderHistoryRepository;
import com.procurement.repository.PurchaseOrderRepository;
import com.procurement.repository.SupplierRepository;
import com.procurement.repository.UserRepository;
import com.procurement.security.AppUserPrincipal;
import com.procurement.service.impl.SupplierPortalServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SupplierPortalServiceTest {

    @Mock
    private PurchaseOrderRepository purchaseOrderRepository;
    @Mock
    private PurchaseOrderHistoryRepository historyRepository;
    @Mock
    private SupplierRepository supplierRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private AuditService auditService;

    @InjectMocks
    private SupplierPortalServiceImpl supplierPortalService;

    private Supplier supplierA;
    private Supplier supplierB;
    private AppUser supplierUserA;
    private AppUser supplierUserB;
    private PurchaseOrder orderForA;
    private PurchaseOrder orderForB;

    @BeforeEach
    void setUp() {
        Role supplierRole = new Role();
        supplierRole.setId(6L);
        supplierRole.setName(RoleName.SUPPLIER);

        supplierA = new Supplier();
        supplierA.setId(100L);
        supplierA.setName("Dell Technologies");
        supplierA.setContactName("Dell Sales");
        supplierA.setContactEmail("sales@dell.com");
        supplierA.setActive(true);

        supplierB = new Supplier();
        supplierB.setId(200L);
        supplierB.setName("Office Depot");
        supplierB.setActive(true);

        supplierUserA = new AppUser();
        supplierUserA.setId(10L);
        supplierUserA.setFullName("Sanjay Dell");
        supplierUserA.setEmail("sanjay@dell.com");
        supplierUserA.setPasswordHash("hashed");
        supplierUserA.setActive(true);
        supplierUserA.setSupplier(supplierA);
        supplierUserA.setRoles(Set.of(supplierRole));

        supplierUserB = new AppUser();
        supplierUserB.setId(20L);
        supplierUserB.setFullName("Olivia OfficeDepot");
        supplierUserB.setEmail("olivia@officedepot.com");
        supplierUserB.setPasswordHash("hashed");
        supplierUserB.setActive(true);
        supplierUserB.setSupplier(supplierB);
        supplierUserB.setRoles(Set.of(supplierRole));

        Requisition req = new Requisition();
        req.setId(500L);
        req.setReference("REQ-1001");

        AppUser creator = new AppUser();
        creator.setId(1L);
        creator.setFullName("Priya Procurement");
        creator.setEmail("procurement@procurement.local");

        orderForA = new PurchaseOrder();
        orderForA.setId(901L);
        orderForA.setPoNumber("PO-5001");
        orderForA.setRequisition(req);
        orderForA.setSupplier(supplierA);
        orderForA.setStatus(PurchaseOrderStatus.ISSUED);
        orderForA.setTotalAmount(new BigDecimal("12500.00"));
        orderForA.setCurrency("USD");
        orderForA.setExpectedDelivery(LocalDate.now().plusDays(14));
        orderForA.setCreatedBy(creator);

        orderForB = new PurchaseOrder();
        orderForB.setId(902L);
        orderForB.setPoNumber("PO-5002");
        orderForB.setRequisition(req);
        orderForB.setSupplier(supplierB);
        orderForB.setStatus(PurchaseOrderStatus.ISSUED);
        orderForB.setTotalAmount(new BigDecimal("3200.00"));
        orderForB.setCurrency("USD");
        orderForB.setCreatedBy(creator);
    }

    @Test
    @DisplayName("Supplier A can acknowledge, dispatch, update delivery, and confirm delivery for their own PO")
    void testFullPurchaseOrderFulfilmentLifecycle() {
        AppUserPrincipal principalA = new AppUserPrincipal(supplierUserA);
        when(userRepository.findById(10L)).thenReturn(Optional.of(supplierUserA));
        when(supplierRepository.findById(100L)).thenReturn(Optional.of(supplierA));
        when(purchaseOrderRepository.findById(901L)).thenReturn(Optional.of(orderForA));
        when(historyRepository.findByPurchaseOrder_IdOrderByCreatedAtDescIdDesc(901L)).thenReturn(List.of());

        // 1. Acknowledge
        PurchaseOrderDto acked = supplierPortalService.acknowledgeOrder(
                principalA, 901L, new AcknowledgeOrderRequest(LocalDate.now().plusDays(10), "Confirmed stock"));
        assertThat(acked.status()).isEqualTo(PurchaseOrderStatus.ACKNOWLEDGED);
        assertThat(orderForA.getAcknowledgedAt()).isNotNull();
        verify(auditService).record(eq("PURCHASE_ORDER_ACKNOWLEDGED"), eq("PURCHASE_ORDER"), eq(901L), any());

        // 2. Mark as PREPARING
        PurchaseOrderDto preparing = supplierPortalService.updateDelivery(
                principalA, 901L, new DeliveryUpdateRequest(PurchaseOrderStatus.PREPARING, null, null, null, null, "Packing items"));
        assertThat(preparing.status()).isEqualTo(PurchaseOrderStatus.PREPARING);

        // 3. Dispatch with tracking
        PurchaseOrderDto dispatched = supplierPortalService.dispatchOrder(
                principalA, 901L, new DispatchOrderRequest(LocalDate.now(), LocalDate.now().plusDays(5), "TRK-DELL-99", "DHL Express", "2 pallets"));
        assertThat(dispatched.status()).isEqualTo(PurchaseOrderStatus.DISPATCHED);
        assertThat(dispatched.trackingNumber()).isEqualTo("TRK-DELL-99");
        assertThat(dispatched.carrier()).isEqualTo("DHL Express");
        verify(auditService).record(eq("PURCHASE_ORDER_DISPATCHED"), eq("PURCHASE_ORDER"), eq(901L), any());

        // 4. Mark IN_TRANSIT
        PurchaseOrderDto inTransit = supplierPortalService.updateDelivery(
                principalA, 901L, new DeliveryUpdateRequest(PurchaseOrderStatus.IN_TRANSIT, null, null, "TRK-DELL-99", "DHL Express", "Arrived at regional hub"));
        assertThat(inTransit.status()).isEqualTo(PurchaseOrderStatus.IN_TRANSIT);

        // 5. Confirm Delivery
        PurchaseOrderDto delivered = supplierPortalService.confirmDelivery(
                principalA, 901L, new ConfirmDeliveryRequest("Received at dock B"));
        assertThat(delivered.status()).isEqualTo(PurchaseOrderStatus.DELIVERED);
        assertThat(orderForA.getDeliveredAt()).isNotNull();
        verify(auditService).record(eq("PURCHASE_ORDER_DELIVERED"), eq("PURCHASE_ORDER"), eq(901L), any());
    }

    @Test
    @DisplayName("Supplier A cannot view, acknowledge, or update Supplier B's purchase order (strict isolation)")
    void testCrossSupplierIsolation() {
        AppUserPrincipal principalA = new AppUserPrincipal(supplierUserA);
        when(userRepository.findById(10L)).thenReturn(Optional.of(supplierUserA));
        when(supplierRepository.findById(100L)).thenReturn(Optional.of(supplierA));
        when(purchaseOrderRepository.findById(902L)).thenReturn(Optional.of(orderForB));

        assertThatThrownBy(() -> supplierPortalService.getOrder(principalA, 902L))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.NOT_FOUND);

        assertThatThrownBy(() -> supplierPortalService.acknowledgeOrder(principalA, 902L, new AcknowledgeOrderRequest(null, null)))
                .isInstanceOf(ApiException.class);

        assertThatThrownBy(() -> supplierPortalService.updateDelivery(
                principalA, 902L, new DeliveryUpdateRequest(PurchaseOrderStatus.PREPARING, null, null, null, null, null)))
                .isInstanceOf(ApiException.class);

        verify(auditService, times(3)).record(eq("SUPPLIER_ACCESS_DENIED"), eq("PURCHASE_ORDER"), eq(902L), any());
    }

    @Test
    @DisplayName("Prevent duplicate acknowledgement and invalid state transitions")
    void testInvalidStateTransitionsPrevented() {
        AppUserPrincipal principalA = new AppUserPrincipal(supplierUserA);
        orderForA.setStatus(PurchaseOrderStatus.ACKNOWLEDGED);

        when(userRepository.findById(10L)).thenReturn(Optional.of(supplierUserA));
        when(supplierRepository.findById(100L)).thenReturn(Optional.of(supplierA));
        when(purchaseOrderRepository.findById(901L)).thenReturn(Optional.of(orderForA));

        assertThatThrownBy(() -> supplierPortalService.acknowledgeOrder(principalA, 901L, new AcknowledgeOrderRequest(null, null)))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Only purchase orders in ISSUED status can be acknowledged");

        assertThatThrownBy(() -> supplierPortalService.declineOrder(principalA, 901L, new DeclineOrderRequest("Too late")))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Only purchase orders in ISSUED status can be declined");
    }

    @Test
    @DisplayName("Declining an ISSUED purchase order requires a reason and records audit log")
    void testDeclineOrderRequiresReason() {
        AppUserPrincipal principalA = new AppUserPrincipal(supplierUserA);
        when(userRepository.findById(10L)).thenReturn(Optional.of(supplierUserA));
        when(supplierRepository.findById(100L)).thenReturn(Optional.of(supplierA));
        when(purchaseOrderRepository.findById(901L)).thenReturn(Optional.of(orderForA));
        when(historyRepository.findByPurchaseOrder_IdOrderByCreatedAtDescIdDesc(901L)).thenReturn(List.of());

        assertThatThrownBy(() -> supplierPortalService.declineOrder(principalA, 901L, new DeclineOrderRequest("   ")))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("reason is required");

        PurchaseOrderDto declined = supplierPortalService.declineOrder(
                principalA, 901L, new DeclineOrderRequest("Discontinued component SKU"));
        assertThat(declined.status()).isEqualTo(PurchaseOrderStatus.DECLINED);
        assertThat(declined.declineReason()).isEqualTo("Discontinued component SKU");
        verify(auditService).record(eq("PURCHASE_ORDER_DECLINED"), eq("PURCHASE_ORDER"), eq(901L), any());
    }

    @Test
    @DisplayName("Deactivated supplier account cannot access the Supplier Portal")
    void testDeactivatedSupplierCannotAccessPortal() {
        supplierUserA.setActive(false);
        AppUserPrincipal principalA = new AppUserPrincipal(supplierUserA);

        assertThatThrownBy(() -> supplierPortalService.dashboard(principalA))
                .isInstanceOf(ApiException.class)
                .extracting(e -> ((ApiException) e).getStatus())
                .isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    @DisplayName("Supplier can update permitted contact profile fields without changing company name or active status")
    void testUpdateProfileUpdatesPermittedFieldsOnly() {
        AppUserPrincipal principalA = new AppUserPrincipal(supplierUserA);
        when(userRepository.findById(10L)).thenReturn(Optional.of(supplierUserA));
        when(supplierRepository.findById(100L)).thenReturn(Optional.of(supplierA));

        SupplierProfileDto updated = supplierPortalService.updateProfile(
                principalA,
                new UpdateSupplierProfileRequest("New Account Rep", "orders@dell.com", "+1-800-999-0000", "Round Rock TX", "US-DELL-99")
        );

        assertThat(updated.name()).isEqualTo("Dell Technologies");
        assertThat(updated.contactName()).isEqualTo("New Account Rep");
        assertThat(updated.contactEmail()).isEqualTo("orders@dell.com");
        assertThat(updated.taxId()).isEqualTo("US-DELL-99");
        assertThat(updated.active()).isTrue();
        verify(auditService).record(eq("SUPPLIER_PROFILE_UPDATED"), eq("SUPPLIER"), eq(100L), any());
    }
}

