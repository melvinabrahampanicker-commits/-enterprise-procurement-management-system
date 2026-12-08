package com.procurement.enums;

import java.util.Set;

public enum PurchaseOrderStatus {
    ISSUED,
    ACKNOWLEDGED,
    DECLINED,
    PREPARING,
    DISPATCHED,
    IN_TRANSIT,
    PARTIALLY_DELIVERED,
    DELIVERED,
    CANCELLED;

    public Set<PurchaseOrderStatus> allowedNext() {
        return switch (this) {
            case ISSUED -> Set.of(ACKNOWLEDGED, DECLINED, CANCELLED);
            case ACKNOWLEDGED -> Set.of(PREPARING, DISPATCHED, IN_TRANSIT, PARTIALLY_DELIVERED, DELIVERED, CANCELLED);
            case PREPARING -> Set.of(DISPATCHED, IN_TRANSIT, PARTIALLY_DELIVERED, DELIVERED, CANCELLED);
            case DISPATCHED -> Set.of(IN_TRANSIT, PARTIALLY_DELIVERED, DELIVERED, CANCELLED);
            case IN_TRANSIT -> Set.of(PARTIALLY_DELIVERED, DELIVERED, CANCELLED);
            case PARTIALLY_DELIVERED -> Set.of(DELIVERED, CANCELLED);
            case DECLINED -> Set.of(ISSUED, CANCELLED);
            case DELIVERED, CANCELLED -> Set.of();
        };
    }
}
