package com.traffic.demo.service;

import com.traffic.demo.dto.AuthResponse;
import com.traffic.demo.dto.LoginRequest;
import com.traffic.demo.dto.RegisterRequest;
import com.traffic.demo.model.AppUser;
import com.traffic.demo.repository.AppUserRepository;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {

    private final AppUserRepository appUserRepository;
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public AuthService(AppUserRepository appUserRepository) {
        this.appUserRepository = appUserRepository;
    }

    public AuthResponse register(RegisterRequest request) {
        appUserRepository
                .findByEmail(request.getEmail().trim().toLowerCase())
                .ifPresent(user -> {
                    throw new IllegalArgumentException("Email is already registered.");
                });

        AppUser user = new AppUser();
        user.setName(request.getName().trim());
        user.setEmail(request.getEmail().trim().toLowerCase());
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));

        AppUser saved = appUserRepository.save(user);
        return new AuthResponse(saved.getId(), saved.getName(), saved.getEmail(), "Registration successful.");
    }

    public AuthResponse login(LoginRequest request) {
        AppUser user = appUserRepository
                .findByEmail(request.getEmail().trim().toLowerCase())
                .orElseThrow(() -> new IllegalArgumentException("User not found."));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid password.");
        }

        return new AuthResponse(user.getId(), user.getName(), user.getEmail(), "Login successful.");
    }
}
