package com.procurement.dto;

import com.procurement.enums.RoleName;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.Set;

public final class UserDtos {
    private UserDtos() {}

    public record LoginRequest(
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email address")
            @Size(max = 254) String email,
            @NotBlank(message = "Password is required") @Size(max = 128) String password) {}

    public record DepartmentRef(Long id, String name) {}

    public record SupplierRef(Long id, String name) {}

    /** Authenticated user's profile, role assignments and permissions. */
    public record CurrentUserDto(Long id, String fullName, String email, DepartmentRef department,
                                 SupplierRef supplier, List<RoleName> roles, RoleName activeRole,
                                 String dashboardPath, List<String> permissions) {
        public CurrentUserDto(Long id, String fullName, String email, DepartmentRef department,
                              List<RoleName> roles, RoleName activeRole, String dashboardPath,
                              List<String> permissions) {
            this(id, fullName, email, department, null, roles, activeRole, dashboardPath, permissions);
        }
    }

    public record UserDto(Long id, String fullName, String email, DepartmentRef department,
                          SupplierRef supplier, List<RoleName> roles, boolean active,
                          Instant createdAt, Instant updatedAt) {
        public UserDto(Long id, String fullName, String email, DepartmentRef department,
                       List<RoleName> roles, boolean active, Instant createdAt, Instant updatedAt) {
            this(id, fullName, email, department, null, roles, active, createdAt, updatedAt);
        }
    }

    public record ReviewerDto(Long id, String fullName, String departmentName) {}

    public record CreateUserRequest(
            @NotBlank @Size(max = 150) String fullName,
            @NotBlank @Email @Size(max = 254) String email,
            Long departmentId,
            Long supplierId,
            @NotEmpty(message = "At least one role is required") Set<RoleName> roles,
            @NotBlank @Size(min = 12, max = 72, message = "Temporary password must be 12-72 characters")
            String temporaryPassword) {
        public CreateUserRequest(String fullName, String email, Long departmentId,
                                 Set<RoleName> roles, String temporaryPassword) {
            this(fullName, email, departmentId, null, roles, temporaryPassword);
        }
    }

    /** All fields optional; only provided fields are changed. */
    public record UpdateUserRequest(
            @Size(min = 1, max = 150) String fullName,
            Long departmentId,
            Long supplierId,
            Boolean active,
            Set<RoleName> roles) {
        public UpdateUserRequest(String fullName, Long departmentId, Boolean active, Set<RoleName> roles) {
            this(fullName, departmentId, null, active, roles);
        }
    }

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank @Size(min = 12, max = 72, message = "Password must be 12-72 characters") String newPassword) {}
}
