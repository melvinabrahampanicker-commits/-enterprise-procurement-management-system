package com.procurement.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.procurement.audit.AuditService;
import com.procurement.dto.UserDtos.CurrentUserDto;
import com.procurement.dto.UserDtos.DepartmentRef;
import com.procurement.dto.UserDtos.LoginRequest;
import com.procurement.enums.RoleName;
import com.procurement.security.AppUserPrincipal;
import com.procurement.security.LoginAttemptService;
import com.procurement.service.UserService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AuthController.class)
@AutoConfigureMockMvc(addFilters = false)
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockBean
    private AuthenticationManager authenticationManager;

    @MockBean
    private SecurityContextRepository contextRepository;

    @MockBean
    private LoginAttemptService loginAttemptService;

    @MockBean
    private UserService userService;

    @MockBean
    private AuditService auditService;

    @Test
    @DisplayName("GET /api/v1/auth/csrf returns 204 No Content for CSRF initialization")
    void testCsrfEndpoint() throws Exception {
        mockMvc.perform(get("/api/v1/auth/csrf"))
                .andExpect(status().isNoContent());
    }

    @Test
    @DisplayName("POST /api/v1/auth/login succeeds with valid credentials")
    void testLoginSuccess() throws Exception {
        LoginRequest req = new LoginRequest("requester@test.local", "Password123!");

        AppUserPrincipal principal = mock(AppUserPrincipal.class);
        when(principal.getId()).thenReturn(1L);
        when(principal.getUsername()).thenReturn("requester@test.local");
        when(principal.getFullName()).thenReturn("Rachel Requester");

        Authentication auth = mock(Authentication.class);
        when(auth.getPrincipal()).thenReturn(principal);
        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class))).thenReturn(auth);

        CurrentUserDto userDto = new CurrentUserDto(
                1L,
                "Rachel Requester",
                "requester@test.local",
                new DepartmentRef(1L, "Engineering"),
                List.of(RoleName.REQUESTER),
                RoleName.REQUESTER,
                "requester/dashboard",
                List.of("REQUISITION_CREATE", "REQUISITION_READ")
        );
        when(userService.currentUser(1L)).thenReturn(userDto);

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("requester@test.local"))
                .andExpect(jsonPath("$.fullName").value("Rachel Requester"))
                .andExpect(jsonPath("$.dashboardPath").value("requester/dashboard"));

        verify(loginAttemptService).recordSuccess("requester@test.local");
        verify(contextRepository).saveContext(any(), any(HttpServletRequest.class), any(HttpServletResponse.class));
    }

    @Test
    @DisplayName("POST /api/v1/auth/login fails and records attempt when credentials are bad")
    void testLoginBadCredentials() throws Exception {
        LoginRequest req = new LoginRequest("requester@test.local", "WrongPassword");

        when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("Bad credentials"));

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isUnauthorized());

        verify(loginAttemptService).recordFailure("requester@test.local");
    }

    @Test
    @DisplayName("POST /api/v1/auth/login rejects with 429 when account is rate-limited / locked out")
    void testLoginBlocked() throws Exception {
        LoginRequest req = new LoginRequest("locked@test.local", "Password123!");

        when(loginAttemptService.isBlocked("locked@test.local")).thenReturn(true);

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isTooManyRequests());

        verifyNoInteractions(authenticationManager);
    }
}
