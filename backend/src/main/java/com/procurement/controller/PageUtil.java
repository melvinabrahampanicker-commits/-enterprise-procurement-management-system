package com.procurement.controller;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.util.Set;

/** Builds pageable objects with a whitelist of sortable properties and bounded page size. */
final class PageUtil {
    private PageUtil() {}

    static Pageable of(int page, int size, String sort, String direction, Set<String> allowed, String defaultSort,
                       Sort.Direction defaultDirection) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        String property = sort != null && allowed.contains(sort) ? sort : defaultSort;
        Sort.Direction dir = defaultDirection;
        if ("asc".equalsIgnoreCase(direction)) dir = Sort.Direction.ASC;
        else if ("desc".equalsIgnoreCase(direction)) dir = Sort.Direction.DESC;
        return PageRequest.of(safePage, safeSize, Sort.by(dir, property).and(Sort.by(Sort.Direction.DESC, "id")));
    }
}
