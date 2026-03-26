package com.traffic.demo.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.traffic.demo.config.GlobalExceptionHandler;
import com.traffic.demo.dto.AuthResponse;
import com.traffic.demo.dto.LoginRequest;
import com.traffic.demo.dto.RegisterRequest;
import com.traffic.demo.service.AuthService;
import java.util.Objects;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(AuthController.class)
@Import(GlobalExceptionHandler.class)
class AuthControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

        @MockitoBean
    private AuthService authService;

    @Test
    void registerReturnsCreatedResponse() throws Exception {
        RegisterRequest request = new RegisterRequest();
        request.setName("Sahasra");
        request.setEmail("sahasri479@gmail.com");
        request.setPassword("secret123");

        when(authService.register(any(RegisterRequest.class)))
                .thenReturn(new AuthResponse(1L, "Sahasra", "sahasri479@gmail.com", "Registered successfully."));

        mockMvc.perform(post("/api/auth/register")
                        .contentType(Objects.requireNonNull(MediaType.APPLICATION_JSON))
                        .content(Objects.requireNonNull(objectMapper.writeValueAsString(request))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.userId").value(1))
                .andExpect(jsonPath("$.name").value("Sahasra"));
    }

    @Test
    void loginReturnsOkResponse() throws Exception {
        LoginRequest request = new LoginRequest();
        request.setEmail("sahasri479@gmail.com");
        request.setPassword("secret123");

        when(authService.login(any(LoginRequest.class)))
                .thenReturn(new AuthResponse(1L, "Sahasra", "sahasri479@gmail.com", "Login successful."));

        mockMvc.perform(post("/api/auth/login")
                        .contentType(Objects.requireNonNull(MediaType.APPLICATION_JSON))
                        .content(Objects.requireNonNull(objectMapper.writeValueAsString(request))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").value("Login successful."));
    }

    @Test
    void loginReturnsBadRequestForInvalidEmail() throws Exception {
        LoginRequest request = new LoginRequest();
        request.setEmail("invalid-email");
        request.setPassword("secret123");

        mockMvc.perform(post("/api/auth/login")
                                                .contentType(Objects.requireNonNull(MediaType.APPLICATION_JSON))
                                                .content(Objects.requireNonNull(objectMapper.writeValueAsString(request))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").exists());
    }
}
