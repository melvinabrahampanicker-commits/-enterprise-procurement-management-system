package com.procurement.controller;

import com.procurement.dto.CommonDtos.PageResponse;
import com.procurement.dto.ProcurementDtos.*;
import com.procurement.enums.RequisitionStatus;
import com.procurement.security.SecurityUtils;
import com.procurement.service.RequisitionService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Set;

@RestController
@RequestMapping("/api/v1/requisitions")
@Tag(name = "Requisitions")
public class RequisitionController {
    private static final Set<String> SORTABLE = Set.of("createdAt", "updatedAt", "totalAmount", "status", "title");

    private final RequisitionService service;

    public RequisitionController(RequisitionService service) {
        this.service = service;
    }

    @GetMapping("/mine")
    @PreAuthorize("hasRole('REQUESTER')")
    @Operation(summary = "Own requisitions with search/status filter")
    public PageResponse<RequisitionSummaryDto> mine(@RequestParam(required = false) RequisitionStatus status,
                                                    @RequestParam(required = false) String q,
                                                    @RequestParam(defaultValue = "0") int page,
                                                    @RequestParam(defaultValue = "20") int size,
                                                    @RequestParam(required = false) String sort,
                                                    @RequestParam(required = false) String direction) {
        var pageable = PageUtil.of(page, size, sort, direction, SORTABLE, "updatedAt", Sort.Direction.DESC);
        return PageResponse.of(service.listMine(SecurityUtils.currentPrincipal(), status, q, pageable));
    }

    @GetMapping("/eligible-for-ordering")
    @PreAuthorize("hasRole('PROCUREMENT_OFFICER')")
    @Operation(summary = "Fully approved requisitions awaiting a purchase order")
    public PageResponse<RequisitionSummaryDto> eligible(@RequestParam(defaultValue = "0") int page,
                                                        @RequestParam(defaultValue = "20") int size) {
        var pageable = PageUtil.of(page, size, null, "desc", SORTABLE, "updatedAt", Sort.Direction.DESC);
        return PageResponse.of(service.listEligibleForOrdering(pageable));
    }

    @PostMapping
    @PreAuthorize("hasRole('REQUESTER')")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a draft requisition")
    public RequisitionDto create(@Valid @RequestBody RequisitionRequest body) {
        return service.create(SecurityUtils.currentPrincipal(), body);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Requisition detail (record-level access enforced)")
    public RequisitionDto get(@PathVariable Long id) {
        return service.get(SecurityUtils.currentPrincipal(), id);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('REQUESTER')")
    @Operation(summary = "Edit own draft / rejected requisition")
    public RequisitionDto update(@PathVariable Long id, @Valid @RequestBody RequisitionRequest body) {
        return service.update(SecurityUtils.currentPrincipal(), id, body);
    }

    @PostMapping("/{id}/submit")
    @PreAuthorize("hasRole('REQUESTER')")
    @Operation(summary = "Submit own draft for approval")
    public RequisitionDto submit(@PathVariable Long id, @Valid @RequestBody SubmitRequest body) {
        return service.submit(SecurityUtils.currentPrincipal(), id, body);
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasRole('REQUESTER')")
    @Operation(summary = "Cancel own requisition where the workflow permits")
    public RequisitionDto cancel(@PathVariable Long id) {
        return service.cancel(SecurityUtils.currentPrincipal(), id);
    }
}
