package com.procurement.repository;

import com.procurement.entity.PurchaseOrder;
import com.procurement.enums.PurchaseOrderStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface PurchaseOrderRepository extends JpaRepository<PurchaseOrder, Long>, JpaSpecificationExecutor<PurchaseOrder> {
    @Query(value = "select nextval('po_number_seq')", nativeQuery = true)
    long nextNumber();

    Page<PurchaseOrder> findByStatus(PurchaseOrderStatus status, Pageable pageable);

    Optional<PurchaseOrder> findByRequisition_Id(Long requisitionId);

    long countByStatusIn(Collection<PurchaseOrderStatus> statuses);

    long countByExpectedDeliveryBeforeAndStatusIn(LocalDate date, Collection<PurchaseOrderStatus> statuses);

    List<PurchaseOrder> findTop8ByOrderByUpdatedAtDesc();

    long countBySupplier_Id(Long supplierId);

    long countBySupplier_IdAndStatusIn(Long supplierId, Collection<PurchaseOrderStatus> statuses);

    long countBySupplier_IdAndExpectedDeliveryBeforeAndStatusIn(Long supplierId, LocalDate date, Collection<PurchaseOrderStatus> statuses);

    List<PurchaseOrder> findTop5BySupplier_IdOrderByCreatedAtDesc(Long supplierId);

    List<PurchaseOrder> findTop5BySupplier_IdAndExpectedDeliveryIsNotNullAndStatusInOrderByExpectedDeliveryAsc(
            Long supplierId, Collection<PurchaseOrderStatus> statuses);
}
