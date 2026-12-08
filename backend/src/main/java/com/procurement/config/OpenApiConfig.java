package com.procurement.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {
    @Bean
    OpenAPI procurementOpenApi() {
        return new OpenAPI()
                .info(new Info().title("Enterprise Procurement Management API").version("v1")
                        .description("Session-cookie authenticated REST API. Sign in via POST /api/v1/auth/login "
                                + "(first GET /api/v1/auth/csrf and send the XSRF-TOKEN cookie value in the X-XSRF-TOKEN header)."))
                .components(new Components().addSecuritySchemes("sessionCookie",
                        new SecurityScheme().type(SecurityScheme.Type.APIKEY)
                                .in(SecurityScheme.In.COOKIE).name("JSESSIONID")));
    }
}
