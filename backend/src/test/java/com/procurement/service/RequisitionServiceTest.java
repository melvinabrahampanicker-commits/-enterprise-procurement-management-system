package com.procurement.service;

import com.procurement.audit.AuditService;
import com.procurement.dto.ProcurementDtos.*;
import com.procurement.entity.*;
import com.procurement.enums.RequisitionStatus;
import com.procurement.enums.RoleName;
import com.procurement.exception.ApiException;
import com.procurement.repository.*;
import com.procurement.security.AppUserPrincipal;
import com.procurement.service.impl.RequisitionServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RequisitionServiceTest {

    @Mock
    private RequisitionRepository requisitionRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private ApprovalPolicyRepository policyRepository;
    @Mock
    private ApprovalRecordRepository approvalRecordRepository;
    @Mock
    private PurchaseOrderRepository purchaseOrderRepository;
    @Mock
    private AuditService auditService;

    @InjectMocks
    private RequisitionServiceImpl requisitionService;

    private AppUser requesterUser;
    private AppUser approverUser;
    private AppUser financeUser;
    private Department department;
    private ApprovalPolicy policy;

    @BeforeEach
    void setUp() {
        department = new Department();
        department.setId(1L);
        department.setName("Engineering");
        department.setActive(true);

        Role reqRole = new Role();
        reqRole.setId(1L);
        reqRole.setName(RoleName.REQUESTER);

        Role appRole = new Role();
        appRole.setId(2L);
        appRole.setName(RoleName.APPROVER);

        Role finRole = new Role();
        finRole.setId(4L);
        finRole.setName(RoleName.FINANCE_CONTROLLER);

        requesterUser = new AppUser();
        requesterUser.setId(10L);
        requesterUser.setEmail("requester@test.local");
        requesterUser.setFullName("Rachel Requester");
        requesterUser.setDepartment(department);
        requesterUser.setRoles(Set.of(reqRole, appRole)); // user might also have APPROVER role, but cannot self-approve
        requesterUser.setActive(true);

        approverUser = new AppUser();
        approverUser.setId(20L);
        approverUser.setEmail("approver@test.local");
        approverUser.setFullName("Adam Approver");
        approverUser.setDepartment(department);
        approverUser.setRoles(Set.of(appRole));
        approverUser.setActive(true);

        financeUser = new AppUser();
        financeUser.setId(30L);
        financeUser.setEmail("finance@test.local");
        financeUser.setFullName("Fiona Finance");
        financeUser.setDepartment(department);
        financeUser.setRoles(Set.of(finRole));
        financeUser.setActive(true);

        policy = new ApprovalPolicy();
        policy.setId(1L);
        policy.setFinanceThreshold(new BigDecimal("10000.00"));
        policy.setAllowSelfApproval(false);
        policy.setFinanceReviewRequired(true);
        policy.setActive(true);
    }

    @Test
    @DisplayName("Create requisition calculates total amount from line items accurately")
    void testCreateRequisition_CalculatesTotalsCorrectly() {
        AppUserPrincipal principal = new AppUserPrincipal(requesterUser);
        when(userRepository.findById(10L)).thenReturn(Optional.of(requesterUser));
        when(requisitionRepository.nextReferenceNumber()).thenReturn(1001L);
        when(requisitionRepository.save(any(Requisition.class))).thenAnswer(invocation -> {
            Requisition r = invocation.getArgument(0);
            r.setId(100L);
            return r;
        });

        RequisitionRequest req = new RequisitionRequest(
                "Laptops",
                "Macbook pros for new hires",
                List.of(
                        new ItemRequest("MacBook Pro 16", new BigDecimal("2.00"), new BigDecimal("2500.00")),
                        new ItemRequest("External Monitor 4K", new BigDecimal("2.00"), new BigDecimal("500.00"))
                )
        );

        RequisitionDto res = requisitionService.create(principal, req);

        assertThat(res).isNotNull();
        assertThat(res.title()).isEqualTo("Laptops");
        assertThat(res.totalAmount()).isEqualByComparingTo(new BigDecimal("6000.00"));
        assertThat(res.status()).isEqualTo(RequisitionStatus.DRAFT);
        assertThat(res.items()).hasSize(2);
        verify(auditService).record(eq("REQUISITION_CREATED"), eq("REQUISITION"), eq(100L), any());
    }

    @Test
    @DisplayName("Submit requisition blocks self-approval when policy disallows it")
    void testSubmitRequisition_BlocksSelfApproval() {
        // Requester attempts to select herself as the approver
        AppUserPrincipal principal = new AppUserPrincipal(requesterUser);

        Requisition requisition = new Requisition();
        requisition.setId(101L);
        requisition.setReference("REQ-202610-0001");
        requisition.setRequester(requesterUser);
        requisition.setDepartment(department);
        requisition.setStatus(RequisitionStatus.DRAFT);
        requisition.setTotalAmount(new BigDecimal("2000.00"));

        when(requisitionRepository.findById(101L)).thenReturn(Optional.of(requisition));
        when(requisitionRepository.findByIdForUpdate(101L)).thenReturn(Optional.of(requisition));
        when(policyRepository.findFirstByActiveTrueOrderByIdAsc()).thenReturn(Optional.of(policy));
        when(userRepository.findById(10L)).thenReturn(Optional.of(requesterUser));

        SubmitRequest submitReq = new SubmitRequest(10L, null);

        assertThatThrownBy(() -> requisitionService.submit(principal, 101L, submitReq))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("You cannot assign yourself as a reviewer of your own requisition");
    }

    @Test
    @DisplayName("Submit requisition requires Finance Reviewer when amount exceeds threshold")
    void testSubmitRequisition_RequiresFinanceWhenExceedsThreshold() {
        AppUserPrincipal principal = new AppUserPrincipal(requesterUser);

        Requisition requisition = new Requisition();
        requisition.setId(102L);
        requisition.setReference("REQ-202610-0002");
        requisition.setRequester(requesterUser);
        requisition.setDepartment(department);
        requisition.setStatus(RequisitionStatus.DRAFT);
        requisition.setTotalAmount(new BigDecimal("15000.00")); // Exceeds 10,000 threshold

        when(requisitionRepository.findById(102L)).thenReturn(Optional.of(requisition));
        when(requisitionRepository.findByIdForUpdate(102L)).thenReturn(Optional.of(requisition));
        when(policyRepository.findFirstByActiveTrueOrderByIdAsc()).thenReturn(Optional.of(policy));
        when(userRepository.findById(20L)).thenReturn(Optional.of(approverUser));

        // Missing financeReviewerId
        SubmitRequest submitReq = new SubmitRequest(20L, null);

        assertThatThrownBy(() -> requisitionService.submit(principal, 102L, submitReq))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("requires a finance reviewer");
    }

    @Test
    @DisplayName("Submit requisition successfully routes to assigned manager")
    void testSubmitRequisition_Success() {
        AppUserPrincipal principal = new AppUserPrincipal(requesterUser);

        Requisition requisition = new Requisition();
        requisition.setId(103L);
        requisition.setReference("REQ-202610-0003");
        requisition.setRequester(requesterUser);
        requisition.setDepartment(department);
        requisition.setStatus(RequisitionStatus.DRAFT);
        requisition.setTotalAmount(new BigDecimal("3000.00"));
        requisition.setItems(new ArrayList<>());

        when(requisitionRepository.findById(103L)).thenReturn(Optional.of(requisition));
        when(requisitionRepository.findByIdForUpdate(103L)).thenReturn(Optional.of(requisition));
        when(policyRepository.findFirstByActiveTrueOrderByIdAsc()).thenReturn(Optional.of(policy));
        when(userRepository.findById(20L)).thenReturn(Optional.of(approverUser));
        when(requisitionRepository.save(any(Requisition.class))).thenAnswer(i -> i.getArgument(0));

        SubmitRequest submitReq = new SubmitRequest(20L, null);

        RequisitionDto res = requisitionService.submit(principal, 103L, submitReq);

        assertThat(res.status()).isEqualTo(RequisitionStatus.PENDING_APPROVAL);
        assertThat(res.approverId()).isEqualTo(20L);
        assertThat(res.needsFinanceReview()).isFalse();
        verify(requisitionRepository).save(argThat(r -> r.getStatus() == RequisitionStatus.PENDING_APPROVAL));
    }

    @Test
    @DisplayName("Requester cannot cancel other user's requisition or an already approved requisition")
    void testCancelRequisition_Rules() {
        AppUser otherRequester = new AppUser();
        otherRequester.setId(99L);
        AppUserPrincipal principal = new AppUserPrincipal(requesterUser);

        Requisition reqOther = new Requisition();
        reqOther.setId(104L);
        reqOther.setRequester(otherRequester);
        reqOther.setStatus(RequisitionStatus.DRAFT);

        when(requisitionRepository.findById(104L)).thenReturn(Optional.of(reqOther));

        // Attempting to cancel someone else's requisition returns 404 (ID enumeration protection)
        assertThatThrownBy(() -> requisitionService.cancel(principal, 104L))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("Requisition not found");

        // Conflict if already approved
        Requisition reqApproved = new Requisition();
        reqApproved.setId(105L);
        reqApproved.setRequester(requesterUser);
        reqApproved.setStatus(RequisitionStatus.APPROVED);
        when(requisitionRepository.findById(105L)).thenReturn(Optional.of(reqApproved));

        assertThatThrownBy(() -> requisitionService.cancel(principal, 105L))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("can no longer be cancelled");
    }
}
