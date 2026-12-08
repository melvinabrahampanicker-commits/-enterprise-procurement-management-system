package com.procurement.controller;

import com.procurement.dto.CommonDtos.PageResponse;
import com.procurement.dto.UserDtos.*;
import com.procurement.enums.RoleName;
import com.procurement.security.AppUserPrincipal;
import com.procurement.security.SecurityUtils;
import com.procurement.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/users")
@Tag(name = "Users")
public class UserController {
    private static final Set<String> SORTABLE = Set.of("fullName", "email", "createdAt", "active");

    private final UserService users;

    public UserController(UserService users) {
        this.users = users;
    }

    @GetMapping("/me")
    @Operation(summary = "Current user's profile")
    public CurrentUserDto me() {
        return users.currentUser(SecurityUtils.currentPrincipal().getId());
    }

    @PatchMapping("/me/password")
    @Operation(summary = "Change own password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody ChangePasswordRequest body) {
        users.changePassword(SecurityUtils.currentPrincipal().getId(), body);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/reviewers")
    @PreAuthorize("hasRole('REQUESTER')")
    @Operation(summary = "Active approvers / finance controllers selectable when submitting a requisition")
    public List<ReviewerDto> reviewers(@RequestParam RoleName role) {
        return users.reviewers(role, SecurityUtils.currentPrincipal().getId());
    }

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "List users (ADMIN)")
    public PageResponse<UserDto> list(@RequestParam(required = false) String q,
                                      @RequestParam(required = false) RoleName role,
                                      @RequestParam(required = false) Boolean active,
                                      @RequestParam(required = false) Long departmentId,
                                      @RequestParam(defaultValue = "0") int page,
                                      @RequestParam(defaultValue = "20") int size,
                                      @RequestParam(required = false) String sort,
                                      @RequestParam(required = false) String direction) {
        var pageable = PageUtil.of(page, size, sort, direction, SORTABLE, "fullName", Sort.Direction.ASC);
        return PageResponse.of(users.search(q, role, active, departmentId, pageable));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Get user details (ADMIN)")
    public UserDto get(@PathVariable Long id) {
        return users.get(id);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a user (ADMIN)")
    public UserDto create(@Valid @RequestBody CreateUserRequest body) {
        return users.create(body);
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update name, department, roles or active status (ADMIN)")
    public UserDto update(@PathVariable Long id, @Valid @RequestBody UpdateUserRequest body) {
        AppUserPrincipal actor = SecurityUtils.currentPrincipal();
        return users.update(id, body, actor.getId());
    }
}
