package com.procurement.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.procurement.dto.ProcurementDtos.*;
import com.procurement.dto.SupplierPortalDtos.*;
import com.procurement.dto.UserDtos.*;
import com.procurement.entity.AppUser;
import com.procurement.entity.Supplier;
import com.procurement.enums.ApprovalDecision;
import com.procurement.enums.PurchaseOrderStatus;
import com.procurement.enums.RoleName;
import com.procurement.repository.SupplierRepository;
import com.procurement.repository.UserRepository;
import com.procurement.security.AppUserPrincipal;
import com.procurement.service.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@TestPropertySource(properties = {
        "app.dev-seed.enabled=true",
        "app.dev-seed.password=Password#2026!"
})
@Transactional
class SupplierPortalIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserService userService;

    @Autowired
    private RequisitionService requisitionService;

    @Autowired
    private ApprovalService approvalService;

    @Autowired
    private PurchaseOrderService purchaseOrderService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SupplierRepository supplierRepository;

    private AppUser adminUser;
    private AppUser requesterUser;
    private AppUser approverUser;
    private AppUser financeUser;
    private AppUser procurementUser;
    private Supplier dellSupplier;
    private Supplier officeDepotSupplier;

    @BeforeEach
    void setUp() {
        adminUser = userRepository.findByEmailIgnoreCase("dev-admin@procurement.local").orElseThrow();
        requesterUser = userRepository.findByEmailIgnoreCase("requester@procurement.local").orElseThrow();
        approverUser = userRepository.findByEmailIgnoreCase("approver@procurement.local").orElseThrow();
        financeUser = userRepository.findByEmailIgnoreCase("finance@procurement.local").orElseThrow();
        procurementUser = userRepository.findByEmailIgnoreCase("procurement@procurement.local").orElseThrow();

        dellSupplier = supplierRepository.findAll().stream()
                .filter(s -> s.getName().equalsIgnoreCase("Dell Technologies"))
                .findFirst().orElseThrow();
        officeDepotSupplier = supplierRepository.findAll().stream()
                .filter(s -> s.getName().equalsIgnoreCase("Office Depot"))
                .findFirst().orElseThrow();
    }

    private UsernamePasswordAuthenticationToken authFor(AppUser u) {
        AppUserPrincipal p = new AppUserPrincipal(u);
        return UsernamePasswordAuthenticationToken.authenticated(p, null, p.getAuthorities());
    }

    @Test
    @DisplayName("Complete end-to-end Supplier Portal workflow and cross-supplier / role security enforcement")
    void testEndToEndSupplierWorkflowAndSecurity() throws Exception {
        // 1. Admin creates Supplier A (linked to Dell) and Supplier B (linked to Office Depot)
        CreateUserRequest createSupA = new CreateUserRequest(
                "Vendor Rep Dell",
                "rep@dell.test",
                null,
                dellSupplier.getId(),
                Set.of(RoleName.SUPPLIER),
                "Password#2026!"
        );
        mockMvc.perform(post("/api/v1/users")
                        .with(csrf())
                        .with(user(new AppUserPrincipal(adminUser)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(createSupA)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.supplier.name").value("Dell Technologies"))
                .andExpect(jsonPath("$.roles[0]").value("SUPPLIER"));

        UserDto supBDto = userService.create(new CreateUserRequest(
                "Vendor Rep OfficeDepot",
                "rep@officedepot.test",
                null,
                officeDepotSupplier.getId(),
                Set.of(RoleName.SUPPLIER),
                "Password#2026!"
        ));

        AppUser supA = userRepository.findByEmailIgnoreCase("rep@dell.test").orElseThrow();
        AppUser supB = userRepository.findById(supBDto.id()).orElseThrow();

        // 2. Requester creates & submits a requisition ($4,000 - below $10k finance threshold)
        AppUserPrincipal reqPrincipal = new AppUserPrincipal(requesterUser);
        RequisitionDto draft = requisitionService.create(reqPrincipal, new RequisitionRequest(
                "Enterprise Server Rack",
                "Data center expansion",
                List.of(new ItemRequest("Dell PowerEdge Server", new BigDecimal("2"), new BigDecimal("2000.00")))
        ));
        RequisitionDto submitted = requisitionService.submit(reqPrincipal, draft.id(),
                new SubmitRequest(approverUser.getId(), null));
        assertThat(submitted.status().name()).isEqualTo("PENDING_APPROVAL");

        // 3. Approver approves requisition
        AppUserPrincipal appPrincipal = new AppUserPrincipal(approverUser);
        RequisitionDto approved = approvalService.decide(appPrincipal, draft.id(),
                com.procurement.enums.ApprovalStage.MANAGER,
                new DecisionRequest(ApprovalDecision.APPROVED, "Approved for Q4 infra"));
        assertThat(approved.status().name()).isEqualTo("APPROVED");

        // 4. Procurement Officer generates Purchase Order for Dell Technologies
        AppUserPrincipal procPrincipal = new AppUserPrincipal(procurementUser);
        PurchaseOrderDto po = purchaseOrderService.create(procPrincipal, new CreatePurchaseOrderRequest(
                approved.id(),
                dellSupplier.getId(),
                LocalDate.now().plusDays(14),
                "Building 4 Data Center Dock",
                "Call receiving 30m prior"
        ));
        assertThat(po.status()).isEqualTo(PurchaseOrderStatus.ISSUED);

        // 5. Supplier A views dashboard and orders
        mockMvc.perform(get("/api/v1/supplier/dashboard")
                        .with(user(new AppUserPrincipal(supA))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.counts.totalOrders").value(1))
                .andExpect(jsonPath("$.counts.awaitingAcknowledgement").value(1));

        mockMvc.perform(get("/api/v1/supplier/orders")
                        .with(user(new AppUserPrincipal(supA))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].poNumber").value(po.poNumber()));

        // 6. Supplier B cannot view, acknowledge, or update Supplier A's order
        mockMvc.perform(get("/api/v1/supplier/orders")
                        .with(user(new AppUserPrincipal(supB))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        mockMvc.perform(get("/api/v1/supplier/orders/" + po.id())
                        .with(user(new AppUserPrincipal(supB))))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/v1/supplier/orders/" + po.id() + "/acknowledge")
                        .with(csrf())
                        .with(user(new AppUserPrincipal(supB)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isNotFound());

        // 7. Supplier A acknowledges the order
        AcknowledgeOrderRequest ackReq = new AcknowledgeOrderRequest(LocalDate.now().plusDays(10), "Order accepted by Dell");
        mockMvc.perform(post("/api/v1/supplier/orders/" + po.id() + "/acknowledge")
                        .with(csrf())
                        .with(user(new AppUserPrincipal(supA)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(ackReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACKNOWLEDGED"));

        // 8. Supplier A dispatches the order
        DispatchOrderRequest dispReq = new DispatchOrderRequest(
                LocalDate.now(),
                LocalDate.now().plusDays(7),
                "TRK-DELL-5001",
                "FedEx Freight",
                "Dispatched from Austin warehouse"
        );
        mockMvc.perform(post("/api/v1/supplier/orders/" + po.id() + "/dispatch")
                        .with(csrf())
                        .with(user(new AppUserPrincipal(supA)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(dispReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISPATCHED"))
                .andExpect(jsonPath("$.trackingNumber").value("TRK-DELL-5001"));

        // 9. Supplier A updates delivery to IN_TRANSIT and then confirms delivery
        DeliveryUpdateRequest transitReq = new DeliveryUpdateRequest(
                PurchaseOrderStatus.IN_TRANSIT,
                null,
                LocalDate.now().plusDays(3),
                "TRK-DELL-5001",
                "FedEx Freight",
                "In transit through regional hub"
        );
        mockMvc.perform(post("/api/v1/supplier/orders/" + po.id() + "/delivery-update")
                        .with(csrf())
                        .with(user(new AppUserPrincipal(supA)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(transitReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_TRANSIT"));

        mockMvc.perform(post("/api/v1/supplier/orders/" + po.id() + "/confirm-delivery")
                        .with(csrf())
                        .with(user(new AppUserPrincipal(supA)))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new ConfirmDeliveryRequest("Signed by dock manager"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DELIVERED"));

        // 10. Verify history recorded all transitions
        mockMvc.perform(get("/api/v1/supplier/orders/" + po.id() + "/history")
                        .with(user(new AppUserPrincipal(supA))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(5));

        // 11. Procurement Officer & Requester see the updated status and delivery details
        PurchaseOrderDto poViewForProcurement = purchaseOrderService.get(po.id());
        assertThat(poViewForProcurement.status()).isEqualTo(PurchaseOrderStatus.DELIVERED);
        assertThat(poViewForProcurement.trackingNumber()).isEqualTo("TRK-DELL-5001");
        assertThat(poViewForProcurement.history()).hasSize(5);

        RequisitionDto reqViewForRequester = requisitionService.get(reqPrincipal, approved.id());
        assertThat(reqViewForRequester.purchaseOrder()).isNotNull();
        assertThat(reqViewForRequester.purchaseOrder().status()).isEqualTo(PurchaseOrderStatus.DELIVERED);

        // 12. Role boundary checks: Supplier cannot access Admin, Approver, Finance, Procurement, or Requester APIs
        mockMvc.perform(get("/api/v1/users").with(user(new AppUserPrincipal(supA))))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/approvals/manager/pending").with(user(new AppUserPrincipal(supA))))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/approvals/finance/pending").with(user(new AppUserPrincipal(supA))))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/purchase-orders").with(user(new AppUserPrincipal(supA))))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/requisitions/mine").with(user(new AppUserPrincipal(supA))))
                .andExpect(status().isForbidden());

        // Internal roles without SUPPLIER role cannot access /api/v1/supplier/**
        mockMvc.perform(get("/api/v1/supplier/dashboard").with(user(reqPrincipal)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/supplier/dashboard").with(user(procPrincipal)))
                .andExpect(status().isForbidden());
    }
}

