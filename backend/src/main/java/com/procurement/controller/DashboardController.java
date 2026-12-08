package com.procurement.controller;

import com.procurement.dto.CommonDtos.ChartPoint;
import com.procurement.dto.ProcurementDtos.DashboardDto;
import com.procurement.security.SecurityUtils;
import com.procurement.service.DashboardService;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@Tag(name = "Dashboards & reports")
public class DashboardController {
    private final DashboardService dashboards;

    public DashboardController(DashboardService dashboards) {
        this.dashboards = dashboards;
    }

    @GetMapping("/dashboard/requester")
    @PreAuthorize("hasRole('REQUESTER')")
    public DashboardDto requester() { return dashboards.requester(SecurityUtils.currentPrincipal()); }

    @GetMapping("/dashboard/approver")
    @PreAuthorize("hasRole('APPROVER')")
    public DashboardDto approver() { return dashboards.approver(SecurityUtils.currentPrincipal()); }

    @GetMapping("/dashboard/procurement")
    @PreAuthorize("hasRole('PROCUREMENT_OFFICER')")
    public DashboardDto procurement() { return dashboards.procurement(); }

    @GetMapping("/dashboard/finance")
    @PreAuthorize("hasRole('FINANCE_CONTROLLER')")
    public DashboardDto finance() { return dashboards.finance(SecurityUtils.currentPrincipal()); }

    @GetMapping("/dashboard/admin")
    @PreAuthorize("hasRole('ADMIN')")
    public DashboardDto admin() { return dashboards.admin(); }

    @GetMapping("/reports/spending-by-department")
    @PreAuthorize("hasAnyRole('FINANCE_CONTROLLER','PROCUREMENT_OFFICER')")
    public List<ChartPoint> spendingByDepartment() { return dashboards.spendingByDepartment(); }
}
