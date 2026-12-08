package com.procurement.service.impl;

import com.procurement.audit.AuditService;
import com.procurement.dto.OrgDtos.*;
import com.procurement.entity.ApprovalPolicy;
import com.procurement.entity.Department;
import com.procurement.enums.RoleName;
import com.procurement.exception.ApiException;
import com.procurement.mapper.UserMapper;
import com.procurement.repository.ApprovalPolicyRepository;
import com.procurement.repository.AuditLogRepository;
import com.procurement.repository.DepartmentRepository;
import com.procurement.service.OrganizationService;
import com.procurement.specification.AuditSpecifications;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Arrays;
import java.util.List;
import java.util.Map;

@Service
@Transactional
public class OrganizationServiceImpl implements OrganizationService {
    private final DepartmentRepository departments;
    private final ApprovalPolicyRepository policies;
    private final AuditLogRepository auditLogs;
    private final AuditService audit;

    public OrganizationServiceImpl(DepartmentRepository departments, ApprovalPolicyRepository policies,
                                   AuditLogRepository auditLogs, AuditService audit) {
        this.departments = departments;
        this.policies = policies;
        this.auditLogs = auditLogs;
        this.audit = audit;
    }

    @Override
    @Transactional(readOnly = true)
    public List<DepartmentDto> listDepartments(boolean includeInactive) {
        var list = includeInactive ? departments.findAllByOrderByNameAsc() : departments.findByActiveTrueOrderByNameAsc();
        return list.stream().map(UserMapper::toDto).toList();
    }

    @Override
    public DepartmentDto createDepartment(DepartmentRequest req) {
        String name = req.name().trim();
        if (departments.existsByNameIgnoreCase(name)) throw ApiException.conflict("A department with this name already exists.");
        Department d = new Department();
        d.setName(name);
        d.setDescription(req.description());
        d.setActive(req.active() == null || req.active());
        d = departments.save(d);
        audit.record("DEPARTMENT_CREATED", "DEPARTMENT", d.getId(), Map.of("name", name));
        return UserMapper.toDto(d);
    }

    @Override
    public DepartmentDto updateDepartment(Long id, DepartmentRequest req) {
        Department d = departments.findById(id).orElseThrow(() -> ApiException.notFound("Department not found."));
        String name = req.name().trim();
        if (departments.existsByNameIgnoreCaseAndIdNot(name, id)) throw ApiException.conflict("A department with this name already exists.");
        d.setName(name);
        d.setDescription(req.description());
        if (req.active() != null) d.setActive(req.active());
        departments.save(d);
        audit.record("DEPARTMENT_UPDATED", "DEPARTMENT", id, Map.of("name", name, "active", d.isActive()));
        return UserMapper.toDto(d);
    }

    @Override
    public List<RoleDto> listRoles() {
        return Arrays.stream(RoleName.values()).sorted(java.util.Comparator.comparingInt(RoleName::getPriority))
                .map(UserMapper::toDto).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public PolicyDto getPolicy() {
        return UserMapper.toDto(activePolicy());
    }

    @Override
    public PolicyDto updatePolicy(PolicyRequest req) {
        ApprovalPolicy p = activePolicy();
        p.setFinanceReviewRequired(req.financeReviewRequired());
        p.setFinanceThreshold(req.financeThreshold());
        p.setAllowSelfApproval(req.allowSelfApproval());
        policies.save(p);
        audit.record("APPROVAL_POLICY_UPDATED", "APPROVAL_POLICY", p.getId(),
                Map.of("financeReviewRequired", req.financeReviewRequired(),
                        "financeThreshold", req.financeThreshold().toPlainString(),
                        "allowSelfApproval", req.allowSelfApproval()));
        return UserMapper.toDto(p);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<AuditLogDto> searchAuditLogs(String action, String q, Pageable pageable) {
        return auditLogs.findAll(AuditSpecifications.filter(action, q), pageable).map(UserMapper::toDto);
    }

    private ApprovalPolicy activePolicy() {
        return policies.findFirstByActiveTrueOrderByIdAsc()
                .orElseThrow(() -> ApiException.notFound("No active approval policy configured."));
    }
}
