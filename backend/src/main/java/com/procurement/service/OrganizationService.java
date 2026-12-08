package com.procurement.service;

import com.procurement.dto.OrgDtos.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.List;

/** Departments, approval policy, role catalogue and audit log access. */
public interface OrganizationService {
    List<DepartmentDto> listDepartments(boolean includeInactive);

    DepartmentDto createDepartment(DepartmentRequest request);

    DepartmentDto updateDepartment(Long id, DepartmentRequest request);

    List<RoleDto> listRoles();

    PolicyDto getPolicy();

    PolicyDto updatePolicy(PolicyRequest request);

    Page<AuditLogDto> searchAuditLogs(String action, String q, Pageable pageable);
}
