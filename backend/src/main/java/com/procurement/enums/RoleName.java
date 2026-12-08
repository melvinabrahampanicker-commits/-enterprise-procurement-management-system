package com.procurement.enums;

import java.util.Comparator;
import java.util.List;
import java.util.Set;

/**
 * Persisted role names. The backend is the single source of truth for roles,
 * the default dashboard of each role and the permissions it implies.
 */
public enum RoleName {
    ADMIN("/admin/dashboard", 1, "System administration: users, departments, policies, audit.",
            Set.of("user:manage", "department:manage", "policy:manage", "audit:read")),
    FINANCE_CONTROLLER("/finance/dashboard", 2, "Financial review and expenditure reporting.",
            Set.of("finance:review", "report:spending")),
    PROCUREMENT_OFFICER("/procurement/dashboard", 3, "Supplier management and purchase orders.",
            Set.of("supplier:manage", "purchase-order:manage", "report:spending")),
    APPROVER("/approver/dashboard", 4, "Reviews and decides assigned purchase requisitions.",
            Set.of("approval:decide")),
    REQUESTER("/requester/dashboard", 5, "Creates and tracks purchase requisitions.",
            Set.of("requisition:create", "requisition:read-own")),
    SUPPLIER("/supplier/dashboard", 6, "External supplier portal: order acknowledgement, dispatch and delivery tracking.",
            Set.of("supplier:portal", "purchase-order:acknowledge", "purchase-order:delivery", "supplier:profile"));

    private final String dashboardPath;
    private final int priority;
    private final String description;
    private final Set<String> permissions;

    RoleName(String dashboardPath, int priority, String description, Set<String> permissions) {
        this.dashboardPath = dashboardPath;
        this.priority = priority;
        this.description = description;
        this.permissions = permissions;
    }

    public String getDashboardPath() { return dashboardPath; }
    public int getPriority() { return priority; }
    public String getDescription() { return description; }
    public Set<String> getPermissions() { return permissions; }
    public String authority() { return "ROLE_" + name(); }

    /**
     * Multi-role policy: the default active role is the assigned role with the
     * highest privilege priority (lowest number). Only assigned roles are ever
     * considered; the user may switch between assigned roles only.
     */
    public static RoleName defaultFor(java.util.Collection<RoleName> assigned) {
        return assigned.stream().min(Comparator.comparingInt(RoleName::getPriority)).orElse(null);
    }

    public static List<RoleName> sorted(java.util.Collection<RoleName> roles) {
        return roles.stream().sorted(Comparator.comparingInt(RoleName::getPriority)).toList();
    }
}
