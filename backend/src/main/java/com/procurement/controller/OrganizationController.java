package com.procurement.controller;

import com.procurement.dto.CommonDtos.PageResponse;
import com.procurement.dto.OrgDtos.*;
import com.procurement.security.SecurityUtils;
import com.procurement.enums.RoleName;
import com.procurement.service.OrganizationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Organization")
public class OrganizationController {
    private final OrganizationService org;

    public OrganizationController(OrganizationService org) {
        this.org = org;
    }

    @GetMapping("/roles")
    @Operation(summary = "Role catalogue (authenticated)")
    public List<RoleDto> roles() {
        return org.listRoles();
    }

    @GetMapping("/departments")
    @Operation(summary = "Departments; inactive ones are visible to ADMIN only")
    public List<DepartmentDto> departments() {
        boolean admin = SecurityUtils.currentPrincipal().hasRole(RoleName.ADMIN);
        return org.listDepartments(admin);
    }

    @PostMapping("/departments")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public DepartmentDto createDepartment(@Valid @RequestBody DepartmentRequest body) {
        return org.createDepartment(body);
    }

    @PatchMapping("/departments/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public DepartmentDto updateDepartment(@PathVariable Long id, @Valid @RequestBody DepartmentRequest body) {
        return org.updateDepartment(id, body);
    }

    @GetMapping("/settings/approval-policy")
    @PreAuthorize("hasAnyRole('ADMIN','REQUESTER','FINANCE_CONTROLLER')")
    @Operation(summary = "Active approval policy")
    public PolicyDto policy() {
        return org.getPolicy();
    }

    @PutMapping("/settings/approval-policy")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update approval policy (ADMIN)")
    public PolicyDto updatePolicy(@Valid @RequestBody PolicyRequest body) {
        return org.updatePolicy(body);
    }

    @GetMapping("/audit-logs")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Audit log viewer (ADMIN)")
    public PageResponse<AuditLogDto> auditLogs(@RequestParam(required = false) String action,
                                               @RequestParam(required = false) String q,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "25") int size) {
        var pageable = PageUtil.of(page, size, "occurredAt", "desc", Set.of("occurredAt", "action"), "occurredAt", Sort.Direction.DESC);
        return PageResponse.of(org.searchAuditLogs(action, q, pageable));
    }
}
