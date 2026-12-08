package com.procurement.service.impl;

import com.procurement.audit.AuditService;
import com.procurement.dto.UserDtos.*;
import com.procurement.entity.AppUser;
import com.procurement.entity.Department;
import com.procurement.entity.Role;
import com.procurement.entity.Supplier;
import com.procurement.enums.RoleName;
import com.procurement.exception.ApiException;
import com.procurement.mapper.UserMapper;
import com.procurement.repository.DepartmentRepository;
import com.procurement.repository.RoleRepository;
import com.procurement.repository.SupplierRepository;
import com.procurement.repository.UserRepository;
import com.procurement.service.UserService;
import com.procurement.specification.UserSpecifications;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@Transactional
public class UserServiceImpl implements UserService {
    private final UserRepository users;
    private final RoleRepository roles;
    private final DepartmentRepository departments;
    private final SupplierRepository suppliers;
    private final PasswordEncoder encoder;
    private final AuditService audit;

    public UserServiceImpl(UserRepository users, RoleRepository roles, DepartmentRepository departments,
                           SupplierRepository suppliers, PasswordEncoder encoder, AuditService audit) {
        this.users = users;
        this.roles = roles;
        this.departments = departments;
        this.suppliers = suppliers;
        this.encoder = encoder;
        this.audit = audit;
    }

    @Override
    @Transactional(readOnly = true)
    public CurrentUserDto currentUser(Long userId) {
        return UserMapper.toCurrent(find(userId));
    }

    @Override
    @Transactional(readOnly = true)
    public Page<UserDto> search(String q, RoleName role, Boolean active, Long departmentId, Pageable pageable) {
        return users.findAll(UserSpecifications.filter(q, role, active, departmentId), pageable).map(UserMapper::toDto);
    }

    @Override
    @Transactional(readOnly = true)
    public UserDto get(Long id) {
        return UserMapper.toDto(find(id));
    }

    @Override
    public UserDto create(CreateUserRequest req) {
        String email = normalizeEmail(req.email());
        if (users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("An account with this email already exists.");
        }
        if (req.roles().contains(RoleName.SUPPLIER) && req.supplierId() == null) {
            throw ApiException.badRequest("A supplier user must be linked to a supplier company.");
        }
        AppUser user = new AppUser();
        user.setFullName(req.fullName().trim());
        user.setEmail(email);
        user.setPasswordHash(encoder.encode(req.temporaryPassword()));
        user.setActive(true);
        user.setDepartment(resolveDepartment(req.departmentId()));
        user.setSupplier(resolveSupplier(req.supplierId()));
        user.setRoles(resolveRoles(req.roles()));
        AppUser saved = users.save(user);
        Map<String, Object> meta = new LinkedHashMap<>();
        meta.put("email", email);
        meta.put("roles", RoleName.sorted(saved.roleNames()).toString());
        meta.put("departmentId", String.valueOf(req.departmentId()));
        if (saved.getSupplier() != null) {
            meta.put("supplierId", saved.getSupplier().getId());
            meta.put("supplierName", saved.getSupplier().getName());
        }
        audit.record("USER_CREATED", "USER", saved.getId(), meta);
        if (saved.hasRole(RoleName.SUPPLIER)) {
            audit.record("SUPPLIER_ACCOUNT_CREATED", "USER", saved.getId(), meta);
        }
        return UserMapper.toDto(saved);
    }

    @Override
    public UserDto update(Long id, UpdateUserRequest req, Long actorId) {
        AppUser user = find(id);
        boolean self = user.getId().equals(actorId);
        if (self && (req.roles() != null || req.active() != null || req.supplierId() != null)) {
            // Prevents privilege self-escalation and accidental self-lockout.
            throw ApiException.forbidden("You cannot change your own roles or active status.");
        }
        Map<String, Object> changes = new LinkedHashMap<>();
        if (req.fullName() != null && !req.fullName().isBlank()) {
            user.setFullName(req.fullName().trim());
            changes.put("fullName", "updated");
        }
        if (req.departmentId() != null) {
            user.setDepartment(resolveDepartment(req.departmentId()));
            changes.put("departmentId", req.departmentId());
        }
        if (req.supplierId() != null) {
            Supplier sup = resolveSupplier(req.supplierId());
            user.setSupplier(sup);
            changes.put("supplierId", sup == null ? "none" : sup.getId());
        }
        String roleAudit = null;
        if (req.roles() != null) {
            if (req.roles().isEmpty()) throw ApiException.badRequest("At least one role is required.");
            if (req.roles().contains(RoleName.SUPPLIER) && user.getSupplier() == null) {
                throw ApiException.badRequest("A supplier user must be linked to a supplier company.");
            }
            if (!req.roles().contains(RoleName.SUPPLIER) && req.supplierId() == null && user.getSupplier() != null) {
                user.setSupplier(null);
            }
            Set<RoleName> before = user.roleNames();
            user.setRoles(resolveRoles(req.roles()));
            if (!before.equals(req.roles())) {
                roleAudit = "from=" + RoleName.sorted(before) + " to=" + RoleName.sorted(req.roles());
            }
        }
        String activeAudit = null;
        if (req.active() != null && req.active() != user.isActive()) {
            user.setActive(req.active());
            activeAudit = req.active() ? "USER_ACTIVATED" : "USER_DEACTIVATED";
        }
        users.save(user);
        if (!changes.isEmpty()) audit.record("USER_UPDATED", "USER", id, changes);
        if (roleAudit != null) audit.record("USER_ROLES_CHANGED", "USER", id, Map.of("change", roleAudit));
        if (activeAudit != null) {
            audit.record(activeAudit, "USER", id, Map.of());
            if (user.hasRole(RoleName.SUPPLIER)) {
                audit.record(user.isActive() ? "SUPPLIER_ACCOUNT_ACTIVATED" : "SUPPLIER_ACCOUNT_DEACTIVATED",
                        "USER", id, Map.of("supplierId", user.getSupplier() == null ? "" : user.getSupplier().getId()));
            }
        }
        return UserMapper.toDto(user);
    }

    @Override
    public void changePassword(Long userId, ChangePasswordRequest req) {
        AppUser user = find(userId);
        if (!encoder.matches(req.currentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("Current password is incorrect.");
        }
        user.setPasswordHash(encoder.encode(req.newPassword()));
        users.save(user);
        audit.record("PASSWORD_CHANGED", "USER", userId, Map.of());
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReviewerDto> reviewers(RoleName role, Long excludeUserId) {
        if (role != RoleName.APPROVER && role != RoleName.FINANCE_CONTROLLER) {
            throw ApiException.badRequest("Only APPROVER or FINANCE_CONTROLLER reviewers can be listed.");
        }
        return users.findByRoles_NameAndActiveTrueOrderByFullNameAsc(role).stream()
                .filter(u -> !u.getId().equals(excludeUserId))
                .map(u -> new ReviewerDto(u.getId(), u.getFullName(),
                        u.getDepartment() == null ? null : u.getDepartment().getName()))
                .toList();
    }

    private AppUser find(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User not found."));
    }

    private Department resolveDepartment(Long id) {
        if (id == null) return null;
        Department d = departments.findById(id).orElseThrow(() -> ApiException.badRequest("Department does not exist."));
        if (!d.isActive()) throw ApiException.badRequest("Department is inactive.");
        return d;
    }

    private Supplier resolveSupplier(Long id) {
        if (id == null || id <= 0) return null;
        return suppliers.findById(id).orElseThrow(() -> ApiException.badRequest("Supplier company does not exist."));
    }

    private Set<Role> resolveRoles(Set<RoleName> names) {
        Set<Role> result = new HashSet<>();
        for (RoleName n : names) {
            result.add(roles.findByName(n).orElseThrow(() -> ApiException.badRequest("Unknown role: " + n)));
        }
        return result;
    }

    public static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
