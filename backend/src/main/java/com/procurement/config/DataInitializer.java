package com.procurement.config;

import com.procurement.entity.AppUser;
import com.procurement.entity.ApprovalPolicy;
import com.procurement.entity.Department;
import com.procurement.entity.Role;
import com.procurement.entity.Supplier;
import com.procurement.enums.RoleName;
import com.procurement.repository.ApprovalPolicyRepository;
import com.procurement.repository.DepartmentRepository;
import com.procurement.repository.RoleRepository;
import com.procurement.repository.SupplierRepository;
import com.procurement.repository.UserRepository;
import com.procurement.audit.AuditService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Bootstraps initial roles, approval policies, demo departments/suppliers,
 * system administrator, and demo accounts.
 */
@Component
public class DataInitializer implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final UserRepository users;
    private final RoleRepository roles;
    private final DepartmentRepository departments;
    private final ApprovalPolicyRepository policies;
    private final SupplierRepository suppliers;
    private final PasswordEncoder encoder;
    private final AuditService audit;
    private final JdbcTemplate jdbcTemplate;

    @Value("${app.bootstrap.admin-email:}") private String adminEmail;
    @Value("${app.bootstrap.admin-name:System Administrator}") private String adminName;
    @Value("${app.bootstrap.admin-password:}") private String adminPassword;
    @Value("${app.dev-seed.enabled:true}") private boolean devSeedEnabled;
    @Value("${app.dev-seed.password:Password#2026!}") private String devSeedPassword;

    public DataInitializer(UserRepository users, RoleRepository roles, DepartmentRepository departments,
                           ApprovalPolicyRepository policies, SupplierRepository suppliers,
                           PasswordEncoder encoder, AuditService audit, JdbcTemplate jdbcTemplate) {
        this.users = users;
        this.roles = roles;
        this.departments = departments;
        this.policies = policies;
        this.suppliers = suppliers;
        this.encoder = encoder;
        this.audit = audit;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(ApplicationArguments args) {
        initSequences();
        initRoles();
        initPolicy();
        initSuppliers();
        bootstrapAdmin();
        if (devSeedEnabled) {
            seedDevUsers();
        }
    }

    private void initSequences() {
        try {
            jdbcTemplate.execute("CREATE SEQUENCE IF NOT EXISTS requisition_ref_seq START WITH 1000");
            jdbcTemplate.execute("CREATE SEQUENCE IF NOT EXISTS po_number_seq START WITH 5000");
        } catch (Exception e) {
            log.debug("Sequences initialization: {}", e.getMessage());
        }
    }

    private void initRoles() {
        for (RoleName rn : RoleName.values()) {
            if (roles.findByName(rn).isEmpty()) {
                Role r = new Role();
                r.setName(rn);
                roles.save(r);
            }
        }
    }

    private void initPolicy() {
        if (policies.count() == 0) {
            ApprovalPolicy p = new ApprovalPolicy();
            p.setName("Default Corporate Policy");
            p.setFinanceReviewRequired(true);
            p.setFinanceThreshold(new BigDecimal("10000.00"));
            p.setAllowSelfApproval(false);
            p.setActive(true);
            policies.save(p);
            log.info("Initialized default approval policy (Finance threshold: $10,000).");
        }
    }

    private void initSuppliers() {
        if (suppliers.count() == 0) {
            Supplier s1 = new Supplier();
            s1.setName("Dell Technologies");
            s1.setContactName("Corporate Sales");
            s1.setContactEmail("enterprise@dell.com");
            s1.setContactPhone("+1-800-456-3355");
            s1.setAddress("One Dell Way, Round Rock, TX 78682");
            s1.setTaxId("US-DELL-1234");
            s1.setActive(true);
            suppliers.save(s1);

            Supplier s2 = new Supplier();
            s2.setName("Office Depot");
            s2.setContactName("Accounts Team");
            s2.setContactEmail("orders@officedepot.com");
            s2.setContactPhone("+1-800-463-3768");
            s2.setAddress("6600 N Military Trail, Boca Raton, FL 33496");
            s2.setTaxId("US-OD-5678");
            s2.setActive(true);
            suppliers.save(s2);

            Supplier s3 = new Supplier();
            s3.setName("Amazon Business");
            s3.setContactName("Enterprise Procurement");
            s3.setContactEmail("b2b@amazon.com");
            s3.setContactPhone("+1-888-280-4331");
            s3.setAddress("410 Terry Ave N, Seattle, WA 98109");
            s3.setTaxId("US-AMZN-9988");
            s3.setActive(true);
            suppliers.save(s3);
            log.info("Initialized default enterprise suppliers.");
        }
    }

    private void bootstrapAdmin() {
        if (users.existsByRoles_Name(RoleName.ADMIN)) return;
        String email = adminEmail.isBlank() ? "dev-admin@procurement.local" : adminEmail;
        String password = adminPassword.isBlank() ? devSeedPassword : adminPassword;
        if (password.length() < 12) {
            log.error("Administrator password must be at least 12 characters; admin was NOT created.");
            return;
        }
        AppUser admin = new AppUser();
        admin.setFullName(adminName);
        admin.setEmail(email.trim().toLowerCase(Locale.ROOT));
        admin.setPasswordHash(encoder.encode(password));
        admin.setRoles(new HashSet<>(Set.of(roles.findByName(RoleName.ADMIN).orElseThrow())));
        users.save(admin);
        audit.recordAs(null, null, "ADMIN_BOOTSTRAPPED", "USER", admin.getId(), Map.of("email", admin.getEmail()));
        log.info("Bootstrap administrator created: {}", admin.getEmail());
    }

    private void seedDevUsers() {
        Department eng = departmentNamed("Engineering", "Software and Hardware Engineering");
        Department fin = departmentNamed("Finance", "Corporate Finance and Accounting");
        Department ops = departmentNamed("Operations", "Procurement and Facilities");

        seed("requester@procurement.local", "Riya Requester", eng, RoleName.REQUESTER);
        seed("approver@procurement.local", "Arjun Approver", eng, RoleName.APPROVER);
        seed("procurement@procurement.local", "Priya Procurement", ops, RoleName.PROCUREMENT_OFFICER);
        seed("finance@procurement.local", "Farhan Finance", fin, RoleName.FINANCE_CONTROLLER);
        seed("dev-admin@procurement.local", "Dev Admin", ops, RoleName.ADMIN);
        seedSupplier("supplier@procurement.local", "Sanjay Supplier (Dell)", "Dell Technologies");
        log.info("Demo user accounts seeded for all 6 roles (password: {})", devSeedPassword);
    }

    private void seedSupplier(String email, String name, String supplierName) {
        if (users.existsByEmailIgnoreCase(email)) return;
        Supplier sup = suppliers.findAll().stream()
                .filter(s -> s.getName().equalsIgnoreCase(supplierName))
                .findFirst()
                .orElseGet(() -> suppliers.findAll().stream().findFirst().orElse(null));
        AppUser u = new AppUser();
        u.setFullName(name);
        u.setEmail(email);
        u.setPasswordHash(encoder.encode(devSeedPassword));
        u.setSupplier(sup);
        u.setRoles(new HashSet<>(List.of(roles.findByName(RoleName.SUPPLIER).orElseThrow())));
        users.save(u);
    }

    private Department departmentNamed(String name, String description) {
        return departments.findAllByOrderByNameAsc().stream().filter(d -> d.getName().equalsIgnoreCase(name))
                .findFirst().orElseGet(() -> {
                    Department d = new Department();
                    d.setName(name);
                    d.setDescription(description);
                    return departments.save(d);
                });
    }

    private void seed(String email, String name, Department dept, RoleName role) {
        if (users.existsByEmailIgnoreCase(email)) return;
        AppUser u = new AppUser();
        u.setFullName(name);
        u.setEmail(email);
        u.setPasswordHash(encoder.encode(devSeedPassword));
        u.setDepartment(dept);
        u.setRoles(new HashSet<>(List.of(roles.findByName(role).orElseThrow())));
        users.save(u);
    }
}
