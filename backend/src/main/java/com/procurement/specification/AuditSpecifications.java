package com.procurement.specification;

import com.procurement.entity.AuditLog;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class AuditSpecifications {
    private AuditSpecifications() {}

    public static Specification<AuditLog> filter(String action, String q) {
        return (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            if (action != null && !action.isBlank()) p.add(cb.equal(root.get("action"), action.trim()));
            if (q != null && !q.isBlank()) {
                String like = "%" + UserSpecifications.escape(q.trim().toLowerCase(Locale.ROOT)) + "%";
                p.add(cb.or(cb.like(cb.lower(cb.coalesce(root.<String>get("actorEmail"), "")), like, '\\'),
                        cb.like(cb.lower(root.get("resourceType")), like, '\\'),
                        cb.like(cb.lower(cb.coalesce(root.<String>get("resourceId"), "")), like, '\\')));
            }
            return cb.and(p.toArray(new Predicate[0]));
        };
    }
}
