package com.procurement.service.impl;

import com.procurement.audit.AuditService;
import com.procurement.dto.ProcurementDtos.*;
import com.procurement.entity.Supplier;
import com.procurement.exception.ApiException;
import com.procurement.mapper.ProcurementMapper;
import com.procurement.repository.SupplierRepository;
import com.procurement.service.SupplierService;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@Transactional
public class SupplierServiceImpl implements SupplierService {
    private final SupplierRepository suppliers;
    private final AuditService audit;

    public SupplierServiceImpl(SupplierRepository suppliers, AuditService audit) {
        this.suppliers = suppliers;
        this.audit = audit;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<SupplierDto> search(String q, Boolean active, Pageable pageable) {
        Specification<Supplier> spec = (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
                p.add(cb.or(cb.like(cb.lower(root.get("name")), like, '\\'),
                        cb.like(cb.lower(cb.coalesce(root.<String>get("contactName"), "")), like, '\\')));
            }
            if (active != null) p.add(cb.equal(root.get("active"), active));
            return cb.and(p.toArray(new Predicate[0]));
        };
        return suppliers.findAll(spec, pageable).map(ProcurementMapper::toDto);
    }

    @Override
    @Transactional(readOnly = true)
    public SupplierDto get(Long id) {
        return ProcurementMapper.toDto(find(id));
    }

    @Override
    public SupplierDto create(SupplierRequest req) {
        String name = req.name().trim();
        if (suppliers.existsByNameIgnoreCase(name)) throw ApiException.conflict("A supplier with this name already exists.");
        Supplier s = new Supplier();
        copy(s, req);
        s = suppliers.save(s);
        audit.record("SUPPLIER_CREATED", "SUPPLIER", s.getId(), Map.of("name", name));
        return ProcurementMapper.toDto(s);
    }

    @Override
    public SupplierDto update(Long id, SupplierRequest req) {
        Supplier s = find(id);
        String name = req.name().trim();
        if (suppliers.existsByNameIgnoreCaseAndIdNot(name, id)) throw ApiException.conflict("A supplier with this name already exists.");
        copy(s, req);
        suppliers.save(s);
        audit.record("SUPPLIER_UPDATED", "SUPPLIER", id, Map.of("name", name, "active", s.isActive()));
        return ProcurementMapper.toDto(s);
    }

    private void copy(Supplier s, SupplierRequest req) {
        s.setName(req.name().trim());
        s.setContactName(req.contactName());
        s.setContactEmail(req.contactEmail());
        s.setContactPhone(req.contactPhone());
        s.setAddress(req.address());
        s.setTaxId(req.taxId());
        if (req.active() != null) s.setActive(req.active());
    }

    private Supplier find(Long id) {
        return suppliers.findById(id).orElseThrow(() -> ApiException.notFound("Supplier not found."));
    }
}
