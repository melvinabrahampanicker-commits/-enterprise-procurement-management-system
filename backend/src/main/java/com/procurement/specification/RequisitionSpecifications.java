package com.procurement.specification;

import com.procurement.entity.Requisition;
import com.procurement.enums.RequisitionStatus;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class RequisitionSpecifications {
    private RequisitionSpecifications() {}

    public static Specification<Requisition> forRequester(Long requesterId, RequisitionStatus status, String q) {
        return (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            p.add(cb.equal(root.get("requester").get("id"), requesterId));
            if (status != null) p.add(cb.equal(root.get("status"), status));
            if (q != null && !q.isBlank()) {
                String like = "%" + UserSpecifications.escape(q.trim().toLowerCase(Locale.ROOT)) + "%";
                p.add(cb.or(cb.like(cb.lower(root.get("title")), like, '\\'),
                        cb.like(cb.lower(root.get("reference")), like, '\\')));
            }
            return cb.and(p.toArray(new Predicate[0]));
        };
    }
}
