package com.procurement.dto;

import com.procurement.enums.RoleName;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;

public final class OrgDtos {
    private OrgDtos() {}

    public record DepartmentDto(Long id, String name, String description, boolean active) {}

    public record DepartmentRequest(@NotBlank @Size(max = 120) String name,
                                    @Size(max = 500) String description,
                                    Boolean active) {}

    public record RoleDto(RoleName name, String description, Set<String> permissions, String dashboardPath) {}

    public record PolicyDto(Long id, String name, boolean financeReviewRequired,
                            BigDecimal financeThreshold, boolean allowSelfApproval) {}

    public record PolicyRequest(@NotNull Boolean financeReviewRequired,
                                @NotNull @DecimalMin(value = "0.00") BigDecimal financeThreshold,
                                @NotNull Boolean allowSelfApproval) {}

    public record AuditLogDto(Long id, Long actorUserId, String actorEmail, String action, String resourceType,
                              String resourceId, java.time.Instant timestamp, String correlationId, String metadata) {}

    public record RolesSummary(List<RoleDto> roles) {}
}
