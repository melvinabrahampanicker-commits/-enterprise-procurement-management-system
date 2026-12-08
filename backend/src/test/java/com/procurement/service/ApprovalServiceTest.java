package com.procurement.service;

import com.procurement.audit.AuditService;
import com.procurement.dto.ProcurementDtos.*;
import com.procurement.entity.*;
import com.procurement.enums.ApprovalDecision;
import com.procurement.enums.ApprovalStage;
import com.procurement.enums.RequisitionStatus;
import com.procurement.enums.RoleName;
import com.procurement.exception.ApiException;
import com.procurement.repository.*;
import com.procurement.security.AppUserPrincipal;
import com.procurement.service.impl.ApprovalServiceImpl;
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
class ApprovalServiceTest {

    @Mock
    private RequisitionRepository requisitionRepository;
    @Mock
    private ApprovalRecordRepository approvalRecordRepository;
    @Mock
    private ApprovalPolicyRepository policyRepository;
    @Mock
    private UserRepository userRepository;
    @Mock
    private RequisitionService requisitionService;
    @Mock
    private AuditService auditService;

    @InjectMocks
    private ApprovalServiceImpl approvalService;

    private AppUser requesterUser;
    private AppUser approverUser;
    private AppUser otherApproverUser;
    private AppUser financeUser;
    private ApprovalPolicy policy;

    @BeforeEach
    void setUp() {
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
        requesterUser.setRoles(Set.of(reqRole));

        approverUser = new AppUser();
        approverUser.setId(20L);
        approverUser.setEmail("approver@test.local");
        approverUser.setFullName("Adam Approver");
        approverUser.setRoles(Set.of(appRole));

        otherApproverUser = new AppUser();
        otherApproverUser.setId(21L);
        otherApproverUser.setEmail("other@test.local");
        otherApproverUser.setFullName("Other Approver");
        otherApproverUser.setRoles(Set.of(appRole));

        financeUser = new AppUser();
        financeUser.setId(30L);
        financeUser.setEmail("finance@test.local");
        financeUser.setFullName("Fiona Finance");
        financeUser.setRoles(Set.of(finRole));

        policy = new ApprovalPolicy();
        policy.setId(1L);
        policy.setFinanceThreshold(new BigDecimal("10000.00"));
        policy.setAllowSelfApproval(false);
        policy.setFinanceReviewRequired(true);
        policy.setActive(true);
    }

    @Test
    @DisplayName("Non-assigned approver is forbidden from approving someone else's assigned requisition")
    void testDecideManager_NonAssignedForbidden() {
        AppUserPrincipal otherApproverPrincipal = new AppUserPrincipal(otherApproverUser);

        Requisition req = new Requisition();
        req.setId(201L);
        req.setRequester(requesterUser);
        req.setAssignedApprover(approverUser); // Assigned to Adam (id 20), not Other (id 21)
        req.setStatus(RequisitionStatus.PENDING_APPROVAL);

        when(requisitionRepository.findByIdForUpdate(201L)).thenReturn(Optional.of(req));
        when(policyRepository.findFirstByActiveTrueOrderByIdAsc()).thenReturn(Optional.of(policy));

        DecisionRequest decision = new DecisionRequest(ApprovalDecision.APPROVED, "Looks fine");

        assertThatThrownBy(() -> approvalService.decide(otherApproverPrincipal, 201L, ApprovalStage.MANAGER, decision))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("This requisition is not assigned to you");
    }

    @Test
    @DisplayName("Manager approval transitions requisition to PENDING_FINANCE when finance review is required")
    void testDecideManager_Approved_TransitionsToPendingFinance() {
        AppUserPrincipal approverPrincipal = new AppUserPrincipal(approverUser);

        Requisition req = new Requisition();
        req.setId(202L);
        req.setReference("REQ-202");
        req.setRequester(requesterUser);
        req.setAssignedApprover(approverUser);
        req.setAssignedFinance(financeUser);
        req.setNeedsFinanceReview(true);
        req.setStatus(RequisitionStatus.PENDING_APPROVAL);

        when(requisitionRepository.findByIdForUpdate(202L)).thenReturn(Optional.of(req));
        when(policyRepository.findFirstByActiveTrueOrderByIdAsc()).thenReturn(Optional.of(policy));
        when(userRepository.getReferenceById(20L)).thenReturn(approverUser);

        DecisionRequest decision = new DecisionRequest(ApprovalDecision.APPROVED, "Manager approved");

        approvalService.decide(approverPrincipal, 202L, ApprovalStage.MANAGER, decision);

        assertThat(req.getStatus()).isEqualTo(RequisitionStatus.PENDING_FINANCE);
        verify(approvalRecordRepository).save(argThat(r -> r.getDecision() == ApprovalDecision.APPROVED && r.getStage() == ApprovalStage.MANAGER));
        verify(requisitionRepository).save(argThat(r -> r.getStatus() == RequisitionStatus.PENDING_FINANCE));
    }

    @Test
    @DisplayName("Manager approval transitions requisition to APPROVED when finance review is NOT required")
    void testDecideManager_Approved_TransitionsToApproved() {
        AppUserPrincipal approverPrincipal = new AppUserPrincipal(approverUser);

        Requisition req = new Requisition();
        req.setId(203L);
        req.setReference("REQ-203");
        req.setRequester(requesterUser);
        req.setAssignedApprover(approverUser);
        req.setNeedsFinanceReview(false);
        req.setStatus(RequisitionStatus.PENDING_APPROVAL);

        when(requisitionRepository.findByIdForUpdate(203L)).thenReturn(Optional.of(req));
        when(policyRepository.findFirstByActiveTrueOrderByIdAsc()).thenReturn(Optional.of(policy));
        when(userRepository.getReferenceById(20L)).thenReturn(approverUser);

        DecisionRequest decision = new DecisionRequest(ApprovalDecision.APPROVED, "All good");

        approvalService.decide(approverPrincipal, 203L, ApprovalStage.MANAGER, decision);

        assertThat(req.getStatus()).isEqualTo(RequisitionStatus.APPROVED);
        verify(requisitionRepository).save(argThat(r -> r.getStatus() == RequisitionStatus.APPROVED));
    }

    @Test
    @DisplayName("Rejection requires a mandatory justification comment")
    void testDecideManager_RejectionRequiresComment() {
        AppUserPrincipal approverPrincipal = new AppUserPrincipal(approverUser);

        Requisition req = new Requisition();
        req.setId(204L);
        req.setRequester(requesterUser);
        req.setAssignedApprover(approverUser);
        req.setStatus(RequisitionStatus.PENDING_APPROVAL);

        when(requisitionRepository.findByIdForUpdate(204L)).thenReturn(Optional.of(req));
        when(policyRepository.findFirstByActiveTrueOrderByIdAsc()).thenReturn(Optional.of(policy));

        DecisionRequest emptyCommentDecision = new DecisionRequest(ApprovalDecision.REJECTED, "  ");

        assertThatThrownBy(() -> approvalService.decide(approverPrincipal, 204L, ApprovalStage.MANAGER, emptyCommentDecision))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("A comment is required when rejecting a requisition");
    }

    @Test
    @DisplayName("Finance controller approves requisition in PENDING_FINANCE status")
    void testDecideFinance_Approved() {
        AppUserPrincipal financePrincipal = new AppUserPrincipal(financeUser);

        Requisition req = new Requisition();
        req.setId(205L);
        req.setReference("REQ-205");
        req.setRequester(requesterUser);
        req.setAssignedFinance(financeUser);
        req.setStatus(RequisitionStatus.PENDING_FINANCE);

        when(requisitionRepository.findByIdForUpdate(205L)).thenReturn(Optional.of(req));
        when(policyRepository.findFirstByActiveTrueOrderByIdAsc()).thenReturn(Optional.of(policy));
        when(userRepository.getReferenceById(30L)).thenReturn(financeUser);

        DecisionRequest decision = new DecisionRequest(ApprovalDecision.APPROVED, "Budget verified and approved");

        approvalService.decide(financePrincipal, 205L, ApprovalStage.FINANCE, decision);

        assertThat(req.getStatus()).isEqualTo(RequisitionStatus.APPROVED);
        verify(approvalRecordRepository).save(argThat(r -> r.getStage() == ApprovalStage.FINANCE && r.getDecision() == ApprovalDecision.APPROVED));
        verify(requisitionRepository).save(argThat(r -> r.getStatus() == RequisitionStatus.APPROVED));
    }
}
