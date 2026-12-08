package com.procurement.service;

import com.procurement.dto.ProcurementDtos.DashboardDto;
import com.procurement.dto.CommonDtos.ChartPoint;
import com.procurement.security.AppUserPrincipal;

import java.util.List;

public interface DashboardService {
    DashboardDto requester(AppUserPrincipal actor);

    DashboardDto approver(AppUserPrincipal actor);

    DashboardDto procurement();

    DashboardDto finance(AppUserPrincipal actor);

    DashboardDto admin();

    /** Approved/ordered spend grouped by requisition department. */
    List<ChartPoint> spendingByDepartment();
}
