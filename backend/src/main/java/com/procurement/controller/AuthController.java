package com.procurement.controller;

import com.procurement.audit.AuditService;
import com.procurement.dto.UserDtos.CurrentUserDto;
import com.procurement.dto.UserDtos.LoginRequest;
import com.procurement.exception.ApiException;
import com.procurement.security.AppUserPrincipal;
import com.procurement.security.LoginAttemptService;
import com.procurement.security.SecurityUtils;
import com.procurement.service.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.web.bind.annotation.*;

import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication")
public class AuthController {
    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository contextRepository;
    private final LoginAttemptService attempts;
    private final UserService userService;
    private final AuditService audit;

    public AuthController(AuthenticationManager authenticationManager, SecurityContextRepository contextRepository,
                          LoginAttemptService attempts, UserService userService, AuditService audit) {
        this.authenticationManager = authenticationManager;
        this.contextRepository = contextRepository;
        this.attempts = attempts;
        this.userService = userService;
        this.audit = audit;
    }

    /** Issues the XSRF-TOKEN cookie (done by the CSRF filter). The frontend calls this before login. */
    @GetMapping("/csrf")
    @Operation(summary = "Initialise CSRF cookie")
    public ResponseEntity<Void> csrf() {
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/login")
    @Operation(summary = "Sign in with email and password (creates a server-side session)")
    public CurrentUserDto login(@Valid @RequestBody LoginRequest body, HttpServletRequest request,
                                HttpServletResponse response) {
        String email = body.email().trim().toLowerCase(Locale.ROOT);
        if (attempts.isBlocked(email)) {
            audit.recordAs(null, email, "LOGIN_BLOCKED", "AUTH", null, Map.of());
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,
                    "Too many failed sign-in attempts. Please try again later.");
        }
        Authentication authentication;
        try {
            authentication = authenticationManager.authenticate(
                    UsernamePasswordAuthenticationToken.unauthenticated(email, body.password()));
        } catch (AuthenticationException ex) {
            attempts.recordFailure(email);
            audit.recordAs(null, email, "LOGIN_FAILURE", "AUTH", null, Map.of());
            // Same response for unknown account, wrong password and disabled account.
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }
        attempts.recordSuccess(email);

        // Prevent session fixation: always start a fresh session on login.
        HttpSession old = request.getSession(false);
        if (old != null) old.invalidate();
        request.getSession(true);

        AppUserPrincipal principal = (AppUserPrincipal) authentication.getPrincipal();
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        SecurityContextHolder.setContext(context);
        contextRepository.saveContext(context, request, response);

        audit.recordAs(principal.getId(), principal.getUsername(), "LOGIN_SUCCESS", "AUTH", principal.getId(), Map.of());
        return userService.currentUser(principal.getId());
    }

    @PostMapping("/logout")
    @Operation(summary = "Invalidate the current session")
    public ResponseEntity<Void> logout(HttpServletRequest request) {
        AppUserPrincipal principal = SecurityUtils.currentPrincipalOrNull();
        HttpSession session = request.getSession(false);
        if (session != null) session.invalidate();
        SecurityContextHolder.clearContext();
        if (principal != null) {
            audit.recordAs(principal.getId(), principal.getUsername(), "LOGOUT", "AUTH", principal.getId(), Map.of());
        }
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    @Operation(summary = "Current user profile, roles and permissions (session restoration)")
    public CurrentUserDto me() {
        return userService.currentUser(SecurityUtils.currentPrincipal().getId());
    }
}
