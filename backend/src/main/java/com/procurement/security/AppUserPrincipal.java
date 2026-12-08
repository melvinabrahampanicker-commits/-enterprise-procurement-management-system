package com.procurement.security;

import com.procurement.entity.AppUser;
import com.procurement.enums.RoleName;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.io.Serializable;
import java.util.Collection;
import java.util.Set;
import java.util.stream.Collectors;

/** Authenticated principal built from the database-backed user and role assignments. */
public class AppUserPrincipal implements UserDetails, Serializable {
    private static final long serialVersionUID = 1L;

    private final Long id;
    private final String email;
    private final String fullName;
    private final String passwordHash;
    private final boolean active;
    private final Set<RoleName> roles;
    private final Long supplierId;
    private final String supplierName;

    public AppUserPrincipal(AppUser user) {
        this.id = user.getId();
        this.email = user.getEmail();
        this.fullName = user.getFullName();
        this.passwordHash = user.getPasswordHash();
        this.active = user.isActive();
        this.roles = user.roleNames();
        this.supplierId = user.getSupplier() == null ? null : user.getSupplier().getId();
        this.supplierName = user.getSupplier() == null ? null : user.getSupplier().getName();
    }

    public Long getId() { return id; }
    public String getFullName() { return fullName; }
    public Set<RoleName> getRoles() { return roles; }
    public boolean hasRole(RoleName role) { return roles.contains(role); }
    public Long getSupplierId() { return supplierId; }
    public String getSupplierName() { return supplierName; }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return roles.stream().map(r -> new SimpleGrantedAuthority(r.authority())).collect(Collectors.toSet());
    }

    @Override public String getPassword() { return passwordHash; }
    @Override public String getUsername() { return email; }
    @Override public boolean isAccountNonExpired() { return true; }
    @Override public boolean isAccountNonLocked() { return true; }
    @Override public boolean isCredentialsNonExpired() { return true; }
    @Override public boolean isEnabled() { return active; }
}
