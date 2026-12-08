package com.procurement.service;

import com.procurement.dto.ProcurementDtos.*;
import com.procurement.enums.RequisitionStatus;
import com.procurement.security.AppUserPrincipal;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface RequisitionService {
    RequisitionDto create(AppUserPrincipal actor, RequisitionRequest request);

    RequisitionDto update(AppUserPrincipal actor, Long id, RequisitionRequest request);

    RequisitionDto submit(AppUserPrincipal actor, Long id, SubmitRequest request);

    RequisitionDto cancel(AppUserPrincipal actor, Long id);

    RequisitionDto get(AppUserPrincipal actor, Long id);

    Page<RequisitionSummaryDto> listMine(AppUserPrincipal actor, RequisitionStatus status, String q, Pageable pageable);

    Page<RequisitionSummaryDto> listEligibleForOrdering(Pageable pageable);
}
