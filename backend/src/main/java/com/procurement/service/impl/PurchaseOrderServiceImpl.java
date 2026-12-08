package com.procurement.service.impl;

import com.procurement.audit.AuditService;
import com.procurement.dto.ProcurementDtos.*;
import com.procurement.entity.*;
import com.procurement.enums.PurchaseOrderStatus;
import com.procurement.enums.RequisitionStatus;
import com.procurement.exception.ApiException;
import com.procurement.mapper.ProcurementMapper;
import com.procurement.repository.*;
import com.procurement.security.AppUserPrincipal;
import com.procurement.security.SecurityUtils;
import com.procurement.service.PurchaseOrderService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@Service
@Transactional
public class PurchaseOrderServiceImpl implements PurchaseOrderService {
    private final PurchaseOrderRepository orders;
    private final RequisitionRepository requisitions;
    private final SupplierRepository suppliers;
    private final UserRepository users;
    private final AuditService audit;
    private final PurchaseOrderHistoryRepository historyRepository;

    public PurchaseOrderServiceImpl(PurchaseOrderRepository orders, RequisitionRepository requisitions,
                                    SupplierRepository suppliers, UserRepository users, AuditService audit) {
        this(orders, requisitions, suppliers, users, audit, null);
    }

    @Autowired
    public PurchaseOrderServiceImpl(PurchaseOrderRepository orders, RequisitionRepository requisitions,
                                    SupplierRepository suppliers, UserRepository users, AuditService audit,
                                    PurchaseOrderHistoryRepository historyRepository) {
        this.orders = orders;
        this.requisitions = requisitions;
        this.suppliers = suppliers;
        this.users = users;
        this.audit = audit;
        this.historyRepository = historyRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<PurchaseOrderDto> list(PurchaseOrderStatus status, Pageable pageable) {
        Page<PurchaseOrder> page = status == null ? orders.findAll(pageable) : orders.findByStatus(status, pageable);
        return page.map(ProcurementMapper::toDto);
    }

    @Override
    @Transactional(readOnly = true)
    public PurchaseOrderDto get(Long id) {
        PurchaseOrder po = find(id);
        List<PurchaseOrderHistory> history = historyRepository == null
                ? List.of()
                : historyRepository.findByPurchaseOrder_IdOrderByCreatedAtDescIdDesc(id);
        return ProcurementMapper.toDto(po, history);
    }

    @Override
    public PurchaseOrderDto create(AppUserPrincipal actor, CreatePurchaseOrderRequest req) {
        Requisition r = requisitions.findByIdForUpdate(req.requisitionId())
                .orElseThrow(() -> ApiException.notFound("Requisition not found."));
        // Approval workflow can never be bypassed: only fully APPROVED requisitions are orderable.
        if (r.getStatus() != RequisitionStatus.APPROVED) {
            audit.record("PURCHASE_ORDER_DENIED", "REQUISITION", r.getId(), Map.of("status", r.getStatus().name()));
            throw ApiException.conflict("A purchase order can only be created from a fully approved requisition.");
        }
        if (orders.findByRequisition_Id(r.getId()).isPresent()) {
            throw ApiException.conflict("A purchase order already exists for this requisition.");
        }
        Supplier supplier = suppliers.findById(req.supplierId())
                .orElseThrow(() -> ApiException.badRequest("Supplier does not exist."));
        if (!supplier.isActive()) throw ApiException.badRequest("Supplier is inactive.");

        PurchaseOrder po = new PurchaseOrder();
        po.setPoNumber("PO-" + orders.nextNumber());
        po.setRequisition(r);
        po.setSupplier(supplier);
        po.setStatus(PurchaseOrderStatus.ISSUED);
        po.setTotalAmount(r.getTotalAmount());
        po.setCurrency(r.getCurrency());
        po.setExpectedDelivery(req.expectedDelivery());
        if (req.deliveryAddress() != null && !req.deliveryAddress().isBlank()) {
            po.setDeliveryAddress(req.deliveryAddress().trim());
        }
        if (req.deliveryInstructions() != null && !req.deliveryInstructions().isBlank()) {
            po.setDeliveryInstructions(req.deliveryInstructions().trim());
        }
        po.setCreatedBy(users.getReferenceById(actor.getId()));
        for (RequisitionItem i : r.getItems()) {
            PurchaseOrderItem item = new PurchaseOrderItem();
            item.setPurchaseOrder(po);
            item.setDescription(i.getDescription());
            item.setQuantity(i.getQuantity());
            item.setUnitPrice(i.getUnitPrice());
            po.getItems().add(item);
        }
        po = orders.save(po);
        r.setStatus(RequisitionStatus.ORDERED);
        requisitions.save(r);
        recordHistory(po, actor, "ORDER_ISSUED", null, PurchaseOrderStatus.ISSUED,
                "Purchase order issued to " + supplier.getName());
        audit.record("PURCHASE_ORDER_CREATED", "PURCHASE_ORDER", po.getId(),
                Map.of("poNumber", po.getPoNumber(), "requisitionId", r.getId(), "supplierId", supplier.getId()));
        return ProcurementMapper.toDto(po, historyRepository == null
                ? List.of()
                : historyRepository.findByPurchaseOrder_IdOrderByCreatedAtDescIdDesc(po.getId()));
    }

    @Override
    public PurchaseOrderDto updateStatus(Long id, UpdatePoStatusRequest req) {
        PurchaseOrder po = find(id);
        if (!po.getStatus().allowedNext().contains(req.status())) {
            throw ApiException.conflict("Cannot change purchase order status from " + po.getStatus() + " to " + req.status() + ".");
        }
        PurchaseOrderStatus before = po.getStatus();
        po.setStatus(req.status());
        if (req.status() == PurchaseOrderStatus.ACKNOWLEDGED && po.getAcknowledgedAt() == null) {
            po.setAcknowledgedAt(Instant.now());
        } else if (req.status() == PurchaseOrderStatus.DELIVERED && po.getDeliveredAt() == null) {
            po.setDeliveredAt(Instant.now());
        } else if (req.status() == PurchaseOrderStatus.ISSUED && before == PurchaseOrderStatus.DECLINED) {
            po.setDeclinedAt(null);
            po.setDeclineReason(null);
        }
        orders.save(po);
        AppUserPrincipal actor = SecurityUtils.currentPrincipalOrNull();
        recordHistory(po, actor, "STATUS_UPDATED", before, req.status(),
                req.remarks() != null && !req.remarks().isBlank() ? req.remarks().trim()
                        : "Status updated from " + before + " to " + req.status());
        audit.record("PURCHASE_ORDER_STATUS_CHANGED", "PURCHASE_ORDER", id,
                Map.of("from", before.name(), "to", req.status().name()));
        return ProcurementMapper.toDto(po, historyRepository == null
                ? List.of()
                : historyRepository.findByPurchaseOrder_IdOrderByCreatedAtDescIdDesc(id));
    }

    private void recordHistory(PurchaseOrder po, AppUserPrincipal actor, String action,
                               PurchaseOrderStatus previous, PurchaseOrderStatus next, String remarks) {
        if (historyRepository == null) return;
        PurchaseOrderHistory h = new PurchaseOrderHistory();
        h.setPurchaseOrder(po);
        h.setActorUserId(actor == null ? null : actor.getId());
        h.setActorName(actor == null ? "System" : actor.getFullName());
        h.setActorRole("PROCUREMENT_OFFICER");
        h.setAction(action);
        h.setPreviousStatus(previous);
        h.setNewStatus(next);
        h.setTrackingNumber(po.getTrackingNumber());
        h.setRemarks(remarks);
        historyRepository.save(h);
    }

    private PurchaseOrder find(Long id) {
        return orders.findById(id).orElseThrow(() -> ApiException.notFound("Purchase order not found."));
    }
}
