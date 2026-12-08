package com.procurement.service;

import com.procurement.audit.AuditService;
import com.procurement.dto.ProcurementDtos.*;
import com.procurement.entity.*;
import com.procurement.enums.PurchaseOrderStatus;
import com.procurement.enums.RequisitionStatus;
import com.procurement.exception.ApiException;
import com.procurement.repository.*;
import com.procurement.security.AppUserPrincipal;
import com.procurement.service.impl.PurchaseOrderServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PurchaseOrderServiceTest {

    @Mock
    private PurchaseOrderRepository purchaseOrderRepository;
    @Mock
    private RequisitionRepository requisitionRepository;
    @Mock
    private SupplierRepository supplierRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private AuditService auditService;

    @InjectMocks
    private PurchaseOrderServiceImpl purchaseOrderService;

    private AppUser procurementOfficer;
    private Supplier supplier;

    @BeforeEach
    void setUp() {
        procurementOfficer = new AppUser();
        procurementOfficer.setId(50L);
        procurementOfficer.setEmail("po@test.local");
        procurementOfficer.setFullName("Paula Officer");

        supplier = new Supplier();
        supplier.setId(10L);
        supplier.setName("Dell Technologies");
        supplier.setActive(true);
    }

    @Test
    @DisplayName("Cannot create purchase order from a requisition that is NOT fully approved")
    void testCreatePo_FailsWhenRequisitionNotApproved() {
        AppUserPrincipal actor = new AppUserPrincipal(procurementOfficer);

        Requisition pendingReq = new Requisition();
        pendingReq.setId(301L);
        pendingReq.setStatus(RequisitionStatus.PENDING_APPROVAL);

        when(requisitionRepository.findByIdForUpdate(301L)).thenReturn(Optional.of(pendingReq));

        CreatePurchaseOrderRequest req = new CreatePurchaseOrderRequest(
                301L,
                10L,
                LocalDate.now().plusMonths(1)
        );

        assertThatThrownBy(() -> purchaseOrderService.create(actor, req))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("only be created from a fully approved requisition");
    }

    @Test
    @DisplayName("Successfully creates purchase order from approved requisition")
    void testCreatePo_SuccessWhenApproved() {
        AppUserPrincipal actor = new AppUserPrincipal(procurementOfficer);

        Requisition approvedReq = new Requisition();
        approvedReq.setId(302L);
        approvedReq.setReference("REQ-302");
        approvedReq.setStatus(RequisitionStatus.APPROVED);
        approvedReq.setTotalAmount(new BigDecimal("4500.00"));
        approvedReq.setRequester(procurementOfficer);

        RequisitionItem item1 = new RequisitionItem();
        item1.setId(1L);
        item1.setDescription("Dell XPS");
        item1.setQuantity(new BigDecimal("3.00"));
        item1.setUnitPrice(new BigDecimal("1500.00"));
        approvedReq.setItems(List.of(item1));

        when(requisitionRepository.findByIdForUpdate(302L)).thenReturn(Optional.of(approvedReq));
        when(purchaseOrderRepository.findByRequisition_Id(302L)).thenReturn(Optional.empty());
        when(supplierRepository.findById(10L)).thenReturn(Optional.of(supplier));
        when(userRepository.getReferenceById(50L)).thenReturn(procurementOfficer);
        when(purchaseOrderRepository.nextNumber()).thenReturn(2001L);
        when(purchaseOrderRepository.save(any(PurchaseOrder.class))).thenAnswer(i -> {
            PurchaseOrder po = i.getArgument(0);
            po.setId(700L);
            return po;
        });

        CreatePurchaseOrderRequest req = new CreatePurchaseOrderRequest(
                302L,
                10L,
                LocalDate.now().plusMonths(1)
        );

        PurchaseOrderDto dto = purchaseOrderService.create(actor, req);

        assertThat(dto).isNotNull();
        assertThat(dto.poNumber()).isEqualTo("PO-2001");
        assertThat(dto.status()).isEqualTo(PurchaseOrderStatus.ISSUED);
        assertThat(dto.totalAmount()).isEqualByComparingTo(new BigDecimal("4500.00"));
        verify(purchaseOrderRepository).save(any(PurchaseOrder.class));
        verify(auditService).record(eq("PURCHASE_ORDER_CREATED"), eq("PURCHASE_ORDER"), eq(700L), any());
    }

    @Test
    @DisplayName("Cannot create duplicate purchase order for the same requisition")
    void testCreatePo_FailsWhenDuplicate() {
        AppUserPrincipal actor = new AppUserPrincipal(procurementOfficer);

        Requisition approvedReq = new Requisition();
        approvedReq.setId(303L);
        approvedReq.setStatus(RequisitionStatus.APPROVED);

        when(requisitionRepository.findByIdForUpdate(303L)).thenReturn(Optional.of(approvedReq));
        when(purchaseOrderRepository.findByRequisition_Id(303L)).thenReturn(Optional.of(new PurchaseOrder()));

        CreatePurchaseOrderRequest req = new CreatePurchaseOrderRequest(
                303L,
                10L,
                LocalDate.now().plusMonths(1)
        );

        assertThatThrownBy(() -> purchaseOrderService.create(actor, req))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("already exists for this requisition");
    }
}
