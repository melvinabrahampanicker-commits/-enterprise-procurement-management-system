package com.procurement.mapper;

import com.procurement.dto.OrgDtos.AuditLogDto;
import com.procurement.dto.OrgDtos.DepartmentDto;
import com.procurement.dto.OrgDtos.PolicyDto;
import com.procurement.dto.OrgDtos.RoleDto;
import com.procurement.dto.UserDtos.*;
import com.procurement.entity.*;
import com.procurement.enums.RoleName;

import java.util.List;

public final class UserMapper {
    private UserMapper() {}

    public static DepartmentRef deptRef(Department d) {
        return d == null ? null : new DepartmentRef(d.getId(), d.getName());
    }

    public static SupplierRef supplierRef(Supplier s) {
        return s == null ? null : new SupplierRef(s.getId(), s.getName());
    }

    public static UserDto toDto(AppUser u) {
        return new UserDto(u.getId(), u.getFullName(), u.getEmail(), deptRef(u.getDepartment()),
                supplierRef(u.getSupplier()), RoleName.sorted(u.roleNames()), u.isActive(), u.getCreatedAt(), u.getUpdatedAt());
    }

    public static CurrentUserDto toCurrent(AppUser u) {
        List<RoleName> roles = RoleName.sorted(u.roleNames());
        RoleName active = RoleName.defaultFor(roles);
        List<String> permissions = roles.stream().flatMap(r -> r.getPermissions().stream()).distinct().sorted().toList();
        return new CurrentUserDto(u.getId(), u.getFullName(), u.getEmail(), deptRef(u.getDepartment()),
                supplierRef(u.getSupplier()), roles, active, active == null ? null : active.getDashboardPath(), permissions);
    }

    public static DepartmentDto toDto(Department d) {
        return new DepartmentDto(d.getId(), d.getName(), d.getDescription(), d.isActive());
    }

    public static RoleDto toDto(RoleName r) {
        return new RoleDto(r, r.getDescription(), r.getPermissions(), r.getDashboardPath());
    }

    public static PolicyDto toDto(ApprovalPolicy p) {
        return new PolicyDto(p.getId(), p.getName(), p.isFinanceReviewRequired(), p.getFinanceThreshold(), p.isAllowSelfApproval());
    }

    public static AuditLogDto toDto(AuditLog a) {
        return new AuditLogDto(a.getId(), a.getActorUserId(), a.getActorEmail(), a.getAction(), a.getResourceType(),
                a.getResourceId(), a.getOccurredAt(), a.getCorrelationId(), a.getMetadata());
    }
}
