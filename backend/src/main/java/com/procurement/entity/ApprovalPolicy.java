package com.procurement.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "approval_policy")
@Getter @Setter @NoArgsConstructor
public class ApprovalPolicy {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(name = "finance_review_required", nullable = false)
    private boolean financeReviewRequired = true;

    @Column(name = "finance_threshold", nullable = false, precision = 15, scale = 2)
    private BigDecimal financeThreshold = new BigDecimal("10000.00");

    @Column(name = "allow_self_approval", nullable = false)
    private boolean allowSelfApproval = false;

    @Column(nullable = false)
    private boolean active = true;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void onUpdate() { updatedAt = Instant.now(); }
}
