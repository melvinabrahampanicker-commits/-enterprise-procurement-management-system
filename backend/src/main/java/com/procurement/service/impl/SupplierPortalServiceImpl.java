package com.procurement.service.impl;

import com.procurement.audit.AuditService;
import com.procurement.dto.CommonDtos.ChartPoint;
import com.procurement.dto.ProcurementDtos.PurchaseOrderDto;
import com.procurement.dto.ProcurementDtos.PurchaseOrderHistoryDto;
import com.procurement.dto.SupplierPortalDtos.*;
import com.procurement.entity.AppUser;
import com.procurement.entity.PurchaseOrder;
import com.procurement.entity.PurchaseOrderHistory;
import com.procurement.entity.Supplier;
import com.procurement.enums.PurchaseOrderStatus;
import com.procurement.enums.RoleName;
import com.procurement.exception.ApiException;
import com.procurement.mapper.ProcurementMapper;
import com.procurement.repository.PurchaseOrderHistoryRepository;
import com.procurement.repository.PurchaseOrderRepository;
import com.procurement.repository.SupplierRepository;
import com.procurement.repository.UserRepository;
import com.procurement.security.AppUserPrincipal;
import com.procurement.service.SupplierPortalService;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.*;

@Service
@Transactional
public class SupplierPortalServiceImpl implements SupplierPortalService {
    private static final Set<PurchaseOrderStatus> ACTIVE_OPEN = EnumSet.of(
            PurchaseOrderStatus.ISSUED,
            PurchaseOrderStatus.ACKNOWLEDGED,
            PurchaseOrderStatus.PREPARING,
            PurchaseOrderStatus.DISPATCHED,
            PurchaseOrderStatus.IN_TRANSIT,
            PurchaseOrderStatus.PARTIALLY_DELIVERED
    );

    private static final Set<PurchaseOrderStatus> AWAITING_DISPATCH = EnumSet.of(
            PurchaseOrderStatus.ACKNOWLEDGED,
            PurchaseOrderStatus.PREPARING
    );

    private static final Set<PurchaseOrderStatus> IN_TRANSIT_SET = EnumSet.of(
            PurchaseOrderStatus.DISPATCHED,
            PurchaseOrderStatus.IN_TRANSIT,
            PurchaseOrderStatus.PARTIALLY_DELIVERED
    );

    private static final Set<PurchaseOrderStatus> ALLOWED_DELIVERY_TARGETS = EnumSet.of(
            PurchaseOrderStatus.PREPARING,
            PurchaseOrderStatus.DISPATCHED,
            PurchaseOrderStatus.IN_TRANSIT,
            PurchaseOrderStatus.PARTIALLY_DELIVERED,
            PurchaseOrderStatus.DELIVERED
    );

    private final PurchaseOrderRepository orders;
    private final PurchaseOrderHistoryRepository historyRepository;
    private final SupplierRepository suppliers;
    private final UserRepository users;
    private final AuditService audit;

    public SupplierPortalServiceImpl(PurchaseOrderRepository orders,
                                     PurchaseOrderHistoryRepository historyRepository,
                                     SupplierRepository suppliers,
                                     UserRepository users,
                                     AuditService audit) {
        this.orders = orders;
        this.historyRepository = historyRepository;
        this.suppliers = suppliers;
        this.users = users;
        this.audit = audit;
    }

    @Override
    @Transactional(readOnly = true)
    public SupplierDashboardDto dashboard(AppUserPrincipal actor) {
        Supplier supplier = requireLinkedSupplier(actor);
        Long sid = supplier.getId();

        long totalOrders = orders.countBySupplier_Id(sid);
        long awaitingAck = orders.countBySupplier_IdAndStatusIn(sid, EnumSet.of(PurchaseOrderStatus.ISSUED));
        long acknowledged = orders.countBySupplier_IdAndStatusIn(sid, EnumSet.of(PurchaseOrderStatus.ACKNOWLEDGED));
        long awaitingDispatch = orders.countBySupplier_IdAndStatusIn(sid, AWAITING_DISPATCH);
        long inTransit = orders.countBySupplier_IdAndStatusIn(sid, IN_TRANSIT_SET);
        long delivered = orders.countBySupplier_IdAndStatusIn(sid, EnumSet.of(PurchaseOrderStatus.DELIVERED));
        long declined = orders.countBySupplier_IdAndStatusIn(sid, EnumSet.of(PurchaseOrderStatus.DECLINED));
        long overdue = orders.countBySupplier_IdAndExpectedDeliveryBeforeAndStatusIn(sid, LocalDate.now(), ACTIVE_OPEN);

        Map<String, Long> counts = new LinkedHashMap<>();
        counts.put("totalOrders", totalOrders);
        counts.put("awaitingAcknowledgement", awaitingAck);
        counts.put("acknowledged", acknowledged);
        counts.put("awaitingDispatch", awaitingDispatch);
        counts.put("inTransit", inTransit);
        counts.put("delivered", delivered);
        counts.put("overdue", overdue);
        counts.put("declined", declined);

        List<ChartPoint> ordersByStatus = List.of(
                new ChartPoint("Awaiting Ack", BigDecimal.valueOf(awaitingAck)),
                new ChartPoint("Awaiting Dispatch", BigDecimal.valueOf(awaitingDispatch)),
                new ChartPoint("In Transit", BigDecimal.valueOf(inTransit)),
                new ChartPoint("Delivered", BigDecimal.valueOf(delivered)),
                new ChartPoint("Declined", BigDecimal.valueOf(declined))
        );

        List<PurchaseOrderDto> recentOrders = orders.findTop5BySupplier_IdOrderByCreatedAtDesc(sid)
                .stream().map(ProcurementMapper::toDto).toList();

        List<PurchaseOrderDto> upcomingDeliveries = orders
                .findTop5BySupplier_IdAndExpectedDeliveryIsNotNullAndStatusInOrderByExpectedDeliveryAsc(sid, ACTIVE_OPEN)
                .stream().map(ProcurementMapper::toDto).toList();

        List<PurchaseOrderHistoryDto> recentActivity = historyRepository
                .findTop10ByPurchaseOrder_Supplier_IdOrderByCreatedAtDescIdDesc(sid)
                .stream().map(ProcurementMapper::toDto).toList();

        return new SupplierDashboardDto(counts, ordersByStatus, recentOrders, upcomingDeliveries, recentActivity);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<PurchaseOrderDto> listOrders(AppUserPrincipal actor, String q, PurchaseOrderStatus status,
                                             String deliveryStatus, LocalDate fromDate, LocalDate toDate,
                                             Pageable pageable) {
        Supplier supplier = requireLinkedSupplier(actor);
        Long sid = supplier.getId();

        Specification<PurchaseOrder> spec = (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            p.add(cb.equal(root.get("supplier").get("id"), sid));

            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase(Locale.ROOT)
                        .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
                p.add(cb.or(
                        cb.like(cb.lower(root.get("poNumber")), like, '\\'),
                        cb.like(cb.lower(cb.coalesce(root.<String>get("trackingNumber"), "")), like, '\\')
                ));
            }
            if (status != null) {
                p.add(cb.equal(root.get("status"), status));
            }
            if (deliveryStatus != null && !deliveryStatus.isBlank()) {
                switch (deliveryStatus.trim().toUpperCase(Locale.ROOT)) {
                    case "AWAITING_ACKNOWLEDGEMENT" -> p.add(cb.equal(root.get("status"), PurchaseOrderStatus.ISSUED));
                    case "AWAITING_DISPATCH" -> p.add(root.get("status").in(AWAITING_DISPATCH));
                    case "IN_TRANSIT" -> p.add(root.get("status").in(IN_TRANSIT_SET));
                    case "DELIVERED" -> p.add(cb.equal(root.get("status"), PurchaseOrderStatus.DELIVERED));
                    case "OVERDUE" -> {
                        p.add(cb.isNotNull(root.get("expectedDelivery")));
                        p.add(cb.lessThan(root.get("expectedDelivery"), LocalDate.now()));
                        p.add(root.get("status").in(ACTIVE_OPEN));
                    }
                    default -> {}
                }
            }
            if (fromDate != null) {
                Instant fromInstant = fromDate.atStartOfDay(ZoneOffset.UTC).toInstant();
                p.add(cb.greaterThanOrEqualTo(root.get("createdAt"), fromInstant));
            }
            if (toDate != null) {
                Instant toInstant = toDate.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
                p.add(cb.lessThan(root.get("createdAt"), toInstant));
            }
            return cb.and(p.toArray(new Predicate[0]));
        };

        return orders.findAll(spec, pageable).map(ProcurementMapper::toDto);
    }

    @Override
    @Transactional(readOnly = true)
    public PurchaseOrderDto getOrder(AppUserPrincipal actor, Long orderId) {
        Supplier supplier = requireLinkedSupplier(actor);
        PurchaseOrder po = findOwnedOrder(actor, supplier, orderId);
        List<PurchaseOrderHistory> history = historyRepository.findByPurchaseOrder_IdOrderByCreatedAtDescIdDesc(po.getId());
        return ProcurementMapper.toDto(po, history);
    }

    @Override
    public PurchaseOrderDto acknowledgeOrder(AppUserPrincipal actor, Long orderId, AcknowledgeOrderRequest req) {
        Supplier supplier = requireLinkedSupplier(actor);
        PurchaseOrder po = findOwnedOrder(actor, supplier, orderId);

        if (po.getStatus() != PurchaseOrderStatus.ISSUED) {
            throw ApiException.conflict("Only purchase orders in ISSUED status can be acknowledged (current status: " + po.getStatus() + ").");
        }

        PurchaseOrderStatus prev = po.getStatus();
        po.setStatus(PurchaseOrderStatus.ACKNOWLEDGED);
        po.setAcknowledgedAt(Instant.now());
        if (req != null && req.estimatedDeliveryDate() != null) {
            po.setEstimatedDeliveryDate(req.estimatedDeliveryDate());
        }
        String remarks = req != null && req.remarks() != null && !req.remarks().isBlank()
                ? req.remarks().trim()
                : "Purchase order acknowledged by supplier.";
        if (req != null && req.remarks() != null && !req.remarks().isBlank()) {
            po.setDeliveryNotes(req.remarks().trim());
        }
        orders.save(po);

        recordHistory(po, actor, "ORDER_ACKNOWLEDGED", prev, PurchaseOrderStatus.ACKNOWLEDGED, remarks);
        audit.record("PURCHASE_ORDER_ACKNOWLEDGED", "PURCHASE_ORDER", po.getId(),
                Map.of("poNumber", po.getPoNumber(), "supplierId", supplier.getId(), "supplierName", supplier.getName()));

        return getOrder(actor, po.getId());
    }

    @Override
    public PurchaseOrderDto declineOrder(AppUserPrincipal actor, Long orderId, DeclineOrderRequest req) {
        Supplier supplier = requireLinkedSupplier(actor);
        PurchaseOrder po = findOwnedOrder(actor, supplier, orderId);

        if (po.getStatus() != PurchaseOrderStatus.ISSUED) {
            throw ApiException.conflict("Only purchase orders in ISSUED status can be declined (current status: " + po.getStatus() + ").");
        }
        if (req == null || req.reason() == null || req.reason().isBlank()) {
            throw ApiException.badRequest("A reason is required when declining a purchase order.");
        }

        PurchaseOrderStatus prev = po.getStatus();
        String reason = req.reason().trim();
        po.setStatus(PurchaseOrderStatus.DECLINED);
        po.setDeclinedAt(Instant.now());
        po.setDeclineReason(reason);
        orders.save(po);

        recordHistory(po, actor, "ORDER_DECLINED", prev, PurchaseOrderStatus.DECLINED, reason);
        audit.record("PURCHASE_ORDER_DECLINED", "PURCHASE_ORDER", po.getId(),
                Map.of("poNumber", po.getPoNumber(), "supplierId", supplier.getId(), "reason", reason));

        return getOrder(actor, po.getId());
    }

    @Override
    public PurchaseOrderDto dispatchOrder(AppUserPrincipal actor, Long orderId, DispatchOrderRequest req) {
        Supplier supplier = requireLinkedSupplier(actor);
        PurchaseOrder po = findOwnedOrder(actor, supplier, orderId);

        if (po.getStatus() != PurchaseOrderStatus.ACKNOWLEDGED && po.getStatus() != PurchaseOrderStatus.PREPARING) {
            throw ApiException.conflict("Order must be ACKNOWLEDGED or PREPARING before dispatch (current status: " + po.getStatus() + ").");
        }
        if (req == null || req.trackingNumber() == null || req.trackingNumber().isBlank()) {
            throw ApiException.badRequest("A shipment or tracking reference is required.");
        }

        PurchaseOrderStatus prev = po.getStatus();
        po.setStatus(PurchaseOrderStatus.DISPATCHED);
        po.setDispatchDate(req.dispatchDate() != null ? req.dispatchDate() : LocalDate.now());
        if (req.estimatedDeliveryDate() != null) {
            po.setEstimatedDeliveryDate(req.estimatedDeliveryDate());
        }
        po.setTrackingNumber(req.trackingNumber().trim());
        if (req.carrier() != null && !req.carrier().isBlank()) {
            po.setCarrier(req.carrier().trim());
        }
        if (req.deliveryNotes() != null && !req.deliveryNotes().isBlank()) {
            po.setDeliveryNotes(req.deliveryNotes().trim());
        }
        orders.save(po);

        String remarks = "Order dispatched" + (po.getCarrier() != null ? " via " + po.getCarrier() : "")
                + " (Tracking: " + po.getTrackingNumber() + ")"
                + (req.deliveryNotes() != null && !req.deliveryNotes().isBlank() ? " - " + req.deliveryNotes().trim() : "");
        recordHistory(po, actor, "ORDER_DISPATCHED", prev, PurchaseOrderStatus.DISPATCHED, remarks);
        audit.record("PURCHASE_ORDER_DISPATCHED", "PURCHASE_ORDER", po.getId(),
                Map.of("poNumber", po.getPoNumber(), "supplierId", supplier.getId(),
                        "trackingNumber", po.getTrackingNumber()));

        return getOrder(actor, po.getId());
    }

    @Override
    public PurchaseOrderDto updateDelivery(AppUserPrincipal actor, Long orderId, DeliveryUpdateRequest req) {
        Supplier supplier = requireLinkedSupplier(actor);
        PurchaseOrder po = findOwnedOrder(actor, supplier, orderId);

        PurchaseOrderStatus target = req.status();
        if (!ALLOWED_DELIVERY_TARGETS.contains(target)) {
            throw ApiException.badRequest("Invalid supplier delivery status: " + target);
        }

        PurchaseOrderStatus prev = po.getStatus();
        boolean sameStatusUpdate = prev == target && ALLOWED_DELIVERY_TARGETS.contains(prev);
        if (!sameStatusUpdate && !prev.allowedNext().contains(target)) {
            throw ApiException.conflict("Cannot transition order from " + prev + " to " + target + ".");
        }

        po.setStatus(target);
        if (req.dispatchDate() != null) {
            po.setDispatchDate(req.dispatchDate());
        } else if ((target == PurchaseOrderStatus.DISPATCHED || target == PurchaseOrderStatus.IN_TRANSIT) && po.getDispatchDate() == null) {
            po.setDispatchDate(LocalDate.now());
        }
        if (req.estimatedDeliveryDate() != null) {
            po.setEstimatedDeliveryDate(req.estimatedDeliveryDate());
        }
        if (req.trackingNumber() != null && !req.trackingNumber().isBlank()) {
            po.setTrackingNumber(req.trackingNumber().trim());
        }
        if (req.carrier() != null && !req.carrier().isBlank()) {
            po.setCarrier(req.carrier().trim());
        }
        if (req.deliveryNotes() != null && !req.deliveryNotes().isBlank()) {
            po.setDeliveryNotes(req.deliveryNotes().trim());
        }
        if (target == PurchaseOrderStatus.DELIVERED && po.getDeliveredAt() == null) {
            po.setDeliveredAt(Instant.now());
        }
        orders.save(po);

        String remarks = req.deliveryNotes() != null && !req.deliveryNotes().isBlank()
                ? req.deliveryNotes().trim()
                : "Delivery status updated to " + target;
        recordHistory(po, actor, target == PurchaseOrderStatus.DELIVERED ? "DELIVERY_CONFIRMED" : "DELIVERY_UPDATED",
                prev, target, remarks);
        audit.record(target == PurchaseOrderStatus.DELIVERED ? "PURCHASE_ORDER_DELIVERED" : "PURCHASE_ORDER_DELIVERY_UPDATED",
                "PURCHASE_ORDER", po.getId(),
                Map.of("poNumber", po.getPoNumber(), "supplierId", supplier.getId(),
                        "from", prev.name(), "to", target.name()));

        return getOrder(actor, po.getId());
    }

    @Override
    public PurchaseOrderDto confirmDelivery(AppUserPrincipal actor, Long orderId, ConfirmDeliveryRequest req) {
        Supplier supplier = requireLinkedSupplier(actor);
        PurchaseOrder po = findOwnedOrder(actor, supplier, orderId);

        PurchaseOrderStatus prev = po.getStatus();
        if (!prev.allowedNext().contains(PurchaseOrderStatus.DELIVERED)) {
            throw ApiException.conflict("Cannot confirm delivery for an order in " + prev + " status.");
        }

        po.setStatus(PurchaseOrderStatus.DELIVERED);
        po.setDeliveredAt(Instant.now());
        if (req != null && req.deliveryNotes() != null && !req.deliveryNotes().isBlank()) {
            po.setDeliveryNotes(req.deliveryNotes().trim());
        }
        orders.save(po);

        String remarks = req != null && req.deliveryNotes() != null && !req.deliveryNotes().isBlank()
                ? req.deliveryNotes().trim()
                : "Order marked as delivered by supplier.";
        recordHistory(po, actor, "DELIVERY_CONFIRMED", prev, PurchaseOrderStatus.DELIVERED, remarks);
        audit.record("PURCHASE_ORDER_DELIVERED", "PURCHASE_ORDER", po.getId(),
                Map.of("poNumber", po.getPoNumber(), "supplierId", supplier.getId(), "from", prev.name()));

        return getOrder(actor, po.getId());
    }

    @Override
    @Transactional(readOnly = true)
    public List<PurchaseOrderHistoryDto> getOrderHistory(AppUserPrincipal actor, Long orderId) {
        Supplier supplier = requireLinkedSupplier(actor);
        PurchaseOrder po = findOwnedOrder(actor, supplier, orderId);
        return historyRepository.findByPurchaseOrder_IdOrderByCreatedAtDescIdDesc(po.getId())
                .stream().map(ProcurementMapper::toDto).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Page<PurchaseOrderHistoryDto> listSupplierHistory(AppUserPrincipal actor, Pageable pageable) {
        Supplier supplier = requireLinkedSupplier(actor);
        return historyRepository.findByPurchaseOrder_Supplier_IdOrderByCreatedAtDescIdDesc(supplier.getId(), pageable)
                .map(ProcurementMapper::toDto);
    }

    @Override
    @Transactional(readOnly = true)
    public SupplierProfileDto getProfile(AppUserPrincipal actor) {
        AppUser user = requireActiveSupplierUser(actor);
        Supplier s = requireLinkedSupplier(actor);
        return toProfileDto(s, user);
    }

    @Override
    public SupplierProfileDto updateProfile(AppUserPrincipal actor, UpdateSupplierProfileRequest req) {
        AppUser user = requireActiveSupplierUser(actor);
        Supplier s = requireLinkedSupplier(actor);

        Map<String, Object> changes = new LinkedHashMap<>();
        if (req.contactName() != null) {
            s.setContactName(req.contactName().trim());
            changes.put("contactName", s.getContactName());
        }
        if (req.contactEmail() != null) {
            s.setContactEmail(req.contactEmail().trim());
            changes.put("contactEmail", s.getContactEmail());
        }
        if (req.contactPhone() != null) {
            s.setContactPhone(req.contactPhone().trim());
            changes.put("contactPhone", s.getContactPhone());
        }
        if (req.address() != null) {
            s.setAddress(req.address().trim());
            changes.put("address", s.getAddress());
        }
        if (req.taxId() != null) {
            s.setTaxId(req.taxId().trim());
            changes.put("taxId", s.getTaxId());
        }

        suppliers.save(s);
        audit.record("SUPPLIER_PROFILE_UPDATED", "SUPPLIER", s.getId(), changes);
        return toProfileDto(s, user);
    }

    // ---- Security & Isolation Helpers ----

    private AppUser requireActiveSupplierUser(AppUserPrincipal actor) {
        if (actor == null || !actor.isEnabled() || !actor.hasRole(RoleName.SUPPLIER)) {
            throw ApiException.forbidden("Supplier role is required to access the Supplier Portal.");
        }
        AppUser user = users.findById(actor.getId())
                .orElseThrow(() -> ApiException.forbidden("Supplier account not found."));
        if (!user.isActive() || !user.hasRole(RoleName.SUPPLIER)) {
            throw ApiException.forbidden("Supplier account is deactivated or unauthorized.");
        }
        return user;
    }

    private Supplier requireLinkedSupplier(AppUserPrincipal actor) {
        AppUser user = requireActiveSupplierUser(actor);
        Supplier linked = user.getSupplier();
        if (linked == null) {
            throw ApiException.forbidden("Your account is not linked to a supplier company. Please contact an administrator.");
        }
        Supplier fresh = suppliers.findById(linked.getId())
                .orElseThrow(() -> ApiException.forbidden("Linked supplier company record not found."));
        if (!fresh.isActive()) {
            throw ApiException.forbidden("Your linked supplier company is currently inactive.");
        }
        return fresh;
    }

    private PurchaseOrder findOwnedOrder(AppUserPrincipal actor, Supplier supplier, Long orderId) {
        PurchaseOrder po = orders.findById(orderId)
                .orElseThrow(() -> ApiException.notFound("Purchase order not found."));
        if (po.getSupplier() == null || !po.getSupplier().getId().equals(supplier.getId())) {
            audit.record("SUPPLIER_ACCESS_DENIED", "PURCHASE_ORDER", orderId,
                    Map.of("actorSupplierId", supplier.getId(),
                            "orderSupplierId", po.getSupplier() == null ? "none" : po.getSupplier().getId()));
            // Return 404 to prevent ID enumeration while strictly isolating supplier data.
            throw ApiException.notFound("Purchase order not found.");
        }
        return po;
    }

    private void recordHistory(PurchaseOrder po, AppUserPrincipal actor, String action,
                               PurchaseOrderStatus previous, PurchaseOrderStatus next, String remarks) {
        PurchaseOrderHistory h = new PurchaseOrderHistory();
        h.setPurchaseOrder(po);
        h.setActorUserId(actor.getId());
        h.setActorName(actor.getFullName());
        h.setActorRole(RoleName.SUPPLIER.name());
        h.setAction(action);
        h.setPreviousStatus(previous);
        h.setNewStatus(next);
        h.setTrackingNumber(po.getTrackingNumber());
        h.setRemarks(remarks);
        historyRepository.save(h);
    }

    private static SupplierProfileDto toProfileDto(Supplier s, AppUser u) {
        return new SupplierProfileDto(
                s.getId(),
                s.getName(),
                s.getContactName(),
                s.getContactEmail(),
                s.getContactPhone(),
                s.getAddress(),
                s.getTaxId(),
                s.isActive(),
                s.getCreatedAt(),
                s.getUpdatedAt(),
                u.getId(),
                u.getFullName(),
                u.getEmail()
        );
    }
}

