package com.procurement.repository;

import com.procurement.entity.PurchaseOrderHistory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PurchaseOrderHistoryRepository extends JpaRepository<PurchaseOrderHistory, Long> {
    List<PurchaseOrderHistory> findByPurchaseOrder_IdOrderByCreatedAtDescIdDesc(Long purchaseOrderId);

    Page<PurchaseOrderHistory> findByPurchaseOrder_Supplier_IdOrderByCreatedAtDescIdDesc(Long supplierId, Pageable pageable);

    List<PurchaseOrderHistory> findTop10ByPurchaseOrder_Supplier_IdOrderByCreatedAtDescIdDesc(Long supplierId);
}

