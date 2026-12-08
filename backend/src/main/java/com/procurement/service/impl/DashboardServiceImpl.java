package com.procurement.service.impl;

import com.procurement.dto.CommonDtos.ActivityItem;
import com.procurement.dto.CommonDtos.ChartPoint;
import com.procurement.dto.ProcurementDtos.DashboardDto;
import com.procurement.dto.ProcurementDtos.RequisitionSummaryDto;
import com.procurement.enums.*;
import com.procurement.mapper.ProcurementMapper;
import com.procurement.repository.*;
import com.procurement.security.AppUserPrincipal;
import com.procurement.service.DashboardService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@Transactional(readOnly = true)
public class DashboardServiceImpl implements DashboardService {
    private static final Set<PurchaseOrderStatus> ACTIVE_PO =
            EnumSet.of(PurchaseOrderStatus.ISSUED, PurchaseOrderStatus.ACKNOWLEDGED,
                    PurchaseOrderStatus.PREPARING, PurchaseOrderStatus.DISPATCHED,
                    PurchaseOrderStatus.IN_TRANSIT, PurchaseOrderStatus.PARTIALLY_DELIVERED);
    private static final Set<PurchaseOrderStatus> PENDING_DELIVERY =
            EnumSet.of(PurchaseOrderStatus.ACKNOWLEDGED, PurchaseOrderStatus.PREPARING,
                    PurchaseOrderStatus.DISPATCHED, PurchaseOrderStatus.IN_TRANSIT,
                    PurchaseOrderStatus.PARTIALLY_DELIVERED);
    private static final Set<PurchaseOrderStatus> IN_TRANSIT_PO =
            EnumSet.of(PurchaseOrderStatus.DISPATCHED, PurchaseOrderStatus.IN_TRANSIT);

    private final RequisitionRepository requisitions;
    private final ApprovalRecordRepository records;
    private final PurchaseOrderRepository orders;
    private final SupplierRepository suppliers;
    private final UserRepository users;
    private final DepartmentRepository departments;
    private final AuditLogRepository auditLogs;

    public DashboardServiceImpl(RequisitionRepository requisitions, ApprovalRecordRepository records,
                                PurchaseOrderRepository orders, SupplierRepository suppliers, UserRepository users,
                                DepartmentRepository departments, AuditLogRepository auditLogs) {
        this.requisitions = requisitions;
        this.records = records;
        this.orders = orders;
        this.suppliers = suppliers;
        this.users = users;
        this.departments = departments;
        this.auditLogs = auditLogs;
    }

    @Override
    public DashboardDto requester(AppUserPrincipal actor) {
        Map<RequisitionStatus, Long> by = new EnumMap<>(RequisitionStatus.class);
        for (Object[] row : requisitions.countByStatusForRequester(actor.getId())) {
            by.put((RequisitionStatus) row[0], (Long) row[1]);
        }
        long total = by.values().stream().mapToLong(Long::longValue).sum();
        Map<String, Long> counts = new LinkedHashMap<>();
        counts.put("total", total - by.getOrDefault(RequisitionStatus.DRAFT, 0L) - by.getOrDefault(RequisitionStatus.CANCELLED, 0L));
        counts.put("drafts", by.getOrDefault(RequisitionStatus.DRAFT, 0L));
        counts.put("pending", by.getOrDefault(RequisitionStatus.PENDING_APPROVAL, 0L) + by.getOrDefault(RequisitionStatus.PENDING_FINANCE, 0L));
        counts.put("approved", by.getOrDefault(RequisitionStatus.APPROVED, 0L) + by.getOrDefault(RequisitionStatus.ORDERED, 0L));
        counts.put("rejected", by.getOrDefault(RequisitionStatus.REJECTED, 0L));
        List<ChartPoint> chart = by.entrySet().stream()
                .map(e -> new ChartPoint(e.getKey().name(), BigDecimal.valueOf(e.getValue()))).toList();
        List<RequisitionSummaryDto> recent = requisitions.findTop5ByRequester_IdOrderByUpdatedAtDesc(actor.getId())
                .stream().map(ProcurementMapper::toSummary).toList();
        return new DashboardDto(counts, chart, List.of(), recent, List.of());
    }

    @Override
    public DashboardDto approver(AppUserPrincipal actor) {
        Long uid = actor.getId();
        Map<String, Long> counts = new LinkedHashMap<>();
        counts.put("pending", requisitions.countByAssignedApprover_IdAndStatus(uid, RequisitionStatus.PENDING_APPROVAL));
        counts.put("approved", records.countByReviewer_IdAndStageAndDecision(uid, ApprovalStage.MANAGER, ApprovalDecision.APPROVED));
        counts.put("rejected", records.countByReviewer_IdAndStageAndDecision(uid, ApprovalStage.MANAGER, ApprovalDecision.REJECTED));
        counts.put("attention", requisitions.countByAssignedApprover_IdAndStatusAndSubmittedAtBefore(
                uid, RequisitionStatus.PENDING_APPROVAL, Instant.now().minus(3, ChronoUnit.DAYS)));
        List<ChartPoint> chart = List.of(
                new ChartPoint("Pending", BigDecimal.valueOf(counts.get("pending"))),
                new ChartPoint("Approved", BigDecimal.valueOf(counts.get("approved"))),
                new ChartPoint("Rejected", BigDecimal.valueOf(counts.get("rejected"))));
        List<RequisitionSummaryDto> queue = requisitions
                .findTop5ByAssignedApprover_IdAndStatusOrderBySubmittedAtAsc(uid, RequisitionStatus.PENDING_APPROVAL)
                .stream().map(ProcurementMapper::toSummary).toList();
        return new DashboardDto(counts, chart, List.of(), queue, List.of());
    }

    @Override
    public DashboardDto procurement() {
        Map<String, Long> counts = new LinkedHashMap<>();
        counts.put("awaitingPurchasing", requisitions.countByStatus(RequisitionStatus.APPROVED));
        counts.put("activeOrders", orders.countByStatusIn(ACTIVE_PO));
        counts.put("awaitingAcknowledgement", orders.countByStatusIn(EnumSet.of(PurchaseOrderStatus.ISSUED)));
        counts.put("pendingDeliveries", orders.countByStatusIn(PENDING_DELIVERY));
        counts.put("inTransit", orders.countByStatusIn(IN_TRANSIT_PO));
        counts.put("delivered", orders.countByStatusIn(EnumSet.of(PurchaseOrderStatus.DELIVERED)));
        counts.put("declined", orders.countByStatusIn(EnumSet.of(PurchaseOrderStatus.DECLINED)));
        counts.put("overdue", orders.countByExpectedDeliveryBeforeAndStatusIn(LocalDate.now(), ACTIVE_PO));
        counts.put("suppliers", suppliers.countByActiveTrue());
        List<RequisitionSummaryDto> eligible = requisitions.findTop5ByStatusOrderByUpdatedAtDesc(RequisitionStatus.APPROVED)
                .stream().map(ProcurementMapper::toSummary).toList();
        List<ActivityItem> activity = orders.findTop8ByOrderByUpdatedAtDesc().stream()
                .map(po -> new ActivityItem(po.getPoNumber() + " - " + po.getStatus(),
                        po.getSupplier().getName(), po.getUpdatedAt())).toList();
        return new DashboardDto(counts, spendingByDepartment(), List.of(), eligible, activity);
    }

    @Override
    public DashboardDto finance(AppUserPrincipal actor) {
        Long uid = actor.getId();
        Map<String, Long> counts = new LinkedHashMap<>();
        counts.put("awaitingReview", requisitions.countByAssignedFinance_IdAndStatus(uid, RequisitionStatus.PENDING_FINANCE));
        counts.put("approvedReviews", records.countByReviewer_IdAndStageAndDecision(uid, ApprovalStage.FINANCE, ApprovalDecision.APPROVED));
        counts.put("rejectedReviews", records.countByReviewer_IdAndStageAndDecision(uid, ApprovalStage.FINANCE, ApprovalDecision.REJECTED));

        // Threshold bands over the requisitions assigned to this reviewer.
        List<BigDecimal> amounts = requisitions.amountsForFinanceReviewer(uid, EnumSet.allOf(RequisitionStatus.class));
        String[] labels = {"< 10k", "10k - 50k", "50k - 100k", ">= 100k"};
        long[] buckets = new long[4];
        for (BigDecimal a : amounts) {
            int i = a.compareTo(new BigDecimal("10000")) < 0 ? 0
                    : a.compareTo(new BigDecimal("50000")) < 0 ? 1
                    : a.compareTo(new BigDecimal("100000")) < 0 ? 2 : 3;
            buckets[i]++;
        }
        List<ChartPoint> thresholds = new ArrayList<>();
        for (int i = 0; i < 4; i++) thresholds.add(new ChartPoint(labels[i], BigDecimal.valueOf(buckets[i])));

        List<RequisitionSummaryDto> queue = requisitions
                .findTop5ByAssignedFinance_IdAndStatusOrderBySubmittedAtAsc(uid, RequisitionStatus.PENDING_FINANCE)
                .stream().map(ProcurementMapper::toSummary).toList();
        List<ActivityItem> decisions = records.findByReviewer_IdAndStage(uid, ApprovalStage.FINANCE,
                        org.springframework.data.domain.PageRequest.of(0, 8,
                                org.springframework.data.domain.Sort.by("decidedAt").descending()))
                .stream().map(a -> new ActivityItem(a.getRequisition().getReference() + " - " + a.getDecision(),
                        a.getComment() == null ? "" : a.getComment(), a.getDecidedAt())).toList();
        return new DashboardDto(counts, spendingByDepartment(), thresholds, queue, decisions);
    }

    @Override
    public DashboardDto admin() {
        Map<String, Long> counts = new LinkedHashMap<>();
        counts.put("totalUsers", users.count());
        counts.put("activeUsers", users.countByActiveTrue());
        counts.put("departments", departments.count());
        List<ChartPoint> byRole = new ArrayList<>();
        Map<RoleName, Long> map = new EnumMap<>(RoleName.class);
        for (Object[] row : users.countUsersByRole()) map.put((RoleName) row[0], (Long) row[1]);
        for (RoleName r : RoleName.sorted(Arrays.asList(RoleName.values()))) {
            byRole.add(new ChartPoint(r.name(), BigDecimal.valueOf(map.getOrDefault(r, 0L))));
        }
        List<ActivityItem> activity = auditLogs.findTop8ByOrderByOccurredAtDesc().stream()
                .map(a -> new ActivityItem(a.getAction(), (a.getActorEmail() == null ? "system" : a.getActorEmail())
                        + " - " + a.getResourceType() + (a.getResourceId() == null ? "" : " #" + a.getResourceId()),
                        a.getOccurredAt())).toList();
        return new DashboardDto(counts, byRole, List.of(), List.of(), activity);
    }

    @Override
    public List<ChartPoint> spendingByDepartment() {
        return requisitions.spendingByDepartment(EnumSet.of(RequisitionStatus.APPROVED, RequisitionStatus.ORDERED)).stream()
                .map(r -> new ChartPoint((String) r[0], (BigDecimal) r[1])).toList();
    }
}
