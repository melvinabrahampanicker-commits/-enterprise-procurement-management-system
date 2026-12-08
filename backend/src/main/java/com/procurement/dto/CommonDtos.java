package com.procurement.dto;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class CommonDtos {
    private CommonDtos() {}

    public record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages) {
        public static <T> PageResponse<T> of(org.springframework.data.domain.Page<T> p) {
            return new PageResponse<>(p.getContent(), p.getNumber(), p.getSize(), p.getTotalElements(), p.getTotalPages());
        }
    }

    public record ApiError(Instant timestamp, int status, String error, String message, String path,
                           String correlationId, Map<String, String> fieldErrors) {}

    public record ChartPoint(String label, java.math.BigDecimal value) {}

    public record ActivityItem(String label, String detail, Instant at) {}
}
