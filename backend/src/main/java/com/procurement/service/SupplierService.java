package com.procurement.service;

import com.procurement.dto.ProcurementDtos.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface SupplierService {
    Page<SupplierDto> search(String q, Boolean active, Pageable pageable);

    SupplierDto get(Long id);

    SupplierDto create(SupplierRequest request);

    SupplierDto update(Long id, SupplierRequest request);
}
