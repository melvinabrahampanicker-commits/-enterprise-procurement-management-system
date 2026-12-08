package com.procurement.repository;

import com.procurement.entity.AppUser;
import com.procurement.enums.RoleName;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<AppUser, Long>, JpaSpecificationExecutor<AppUser> {
    Optional<AppUser> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    long countByActiveTrue();

    boolean existsByRoles_Name(RoleName name);

    List<AppUser> findByRoles_NameAndActiveTrueOrderByFullNameAsc(RoleName name);

    @Query("select r.name, count(u) from AppUser u join u.roles r group by r.name")
    List<Object[]> countUsersByRole();
}
