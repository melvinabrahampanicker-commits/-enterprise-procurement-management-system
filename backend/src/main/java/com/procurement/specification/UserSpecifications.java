package com.procurement.specification;

import com.procurement.entity.AppUser;
import com.procurement.entity.Role;
import com.procurement.enums.RoleName;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class UserSpecifications {
    private UserSpecifications() {}

    public static Specification<AppUser> filter(String q, RoleName role, Boolean active, Long departmentId) {
        return (root, query, cb) -> {
            query.distinct(true);
            List<Predicate> predicates = new ArrayList<>();
            if (q != null && !q.isBlank()) {
                String like = "%" + escape(q.trim().toLowerCase(Locale.ROOT)) + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("fullName")), like, '\\'),
                        cb.like(cb.lower(root.get("email")), like, '\\')));
            }
            if (role != null) {
                Join<AppUser, Role> roles = root.join("roles", JoinType.INNER);
                predicates.add(cb.equal(roles.get("name"), role));
            }
            if (active != null) predicates.add(cb.equal(root.get("active"), active));
            if (departmentId != null) predicates.add(cb.equal(root.get("department").get("id"), departmentId));
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    static String escape(String s) {
        return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
