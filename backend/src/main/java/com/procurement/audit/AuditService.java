package com.procurement.audit;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.procurement.entity.AuditLog;
import com.procurement.repository.AuditLogRepository;
import com.procurement.security.AppUserPrincipal;
import com.procurement.security.CorrelationIdFilter;
import com.procurement.security.SecurityUtils;
import org.slf4j.MDC;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/** Writes audit entries. Metadata is filtered so credentials and secrets are never stored. */
@Service
public class AuditService {
    private static final java.util.List<String> FORBIDDEN_KEYS = java.util.List.of("password", "secret", "token", "hash", "credential");

    private final AuditLogRepository repository;
    private final ObjectMapper mapper;
    private final TransactionTemplate requiresNew;

    public AuditService(AuditLogRepository repository, ObjectMapper mapper, PlatformTransactionManager tm) {
        this.repository = repository;
        this.mapper = mapper;
        this.requiresNew = new TransactionTemplate(tm);
        this.requiresNew.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    /** Records an event attributed to the currently authenticated user (if any). */
    public void record(String action, String resourceType, Object resourceId, Map<String, ?> metadata) {
        AppUserPrincipal p = SecurityUtils.currentPrincipalOrNull();
        write(p == null ? null : p.getId(), p == null ? null : p.getUsername(), action, resourceType, resourceId, metadata);
    }

    /** Records an event for an explicit actor (e.g. login attempts before a session exists). */
    public void recordAs(Long actorId, String actorEmail, String action, String resourceType,
                         Object resourceId, Map<String, ?> metadata) {
        write(actorId, actorEmail, action, resourceType, resourceId, metadata);
    }

    private void write(Long actorId, String actorEmail, String action, String resourceType,
                       Object resourceId, Map<String, ?> metadata) {
        AuditLog log = new AuditLog();
        log.setActorUserId(actorId);
        log.setActorEmail(actorEmail == null ? null : truncate(actorEmail, 254));
        log.setAction(action);
        log.setResourceType(resourceType);
        log.setResourceId(resourceId == null ? null : truncate(String.valueOf(resourceId), 60));
        log.setOccurredAt(Instant.now());
        log.setCorrelationId(MDC.get(CorrelationIdFilter.MDC_KEY));
        log.setMetadata(serialize(metadata));
        requiresNew.executeWithoutResult(s -> repository.save(log));
    }

    private String serialize(Map<String, ?> metadata) {
        if (metadata == null || metadata.isEmpty()) return null;
        Map<String, Object> safe = new LinkedHashMap<>();
        metadata.forEach((k, v) -> {
            String lower = k.toLowerCase(Locale.ROOT);
            if (FORBIDDEN_KEYS.stream().noneMatch(lower::contains)) {
                safe.put(k, v);
            }
        });
        try {
            return truncate(mapper.writeValueAsString(safe), 2000);
        } catch (JsonProcessingException e) {
            return null;
        }
    }

    private static String truncate(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }
}
