package com.traffic.demo.controller;

import com.traffic.demo.dto.RoutePlanRequest;
import com.traffic.demo.dto.RoutePlanResponse;
import com.traffic.demo.service.RoutePlanService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/routes")
public class RouteController {

    private final RoutePlanService routePlanService;

    public RouteController(RoutePlanService routePlanService) {
        this.routePlanService = routePlanService;
    }

    @PostMapping("/plan")
    public ResponseEntity<RoutePlanResponse> planRoute(@Valid @RequestBody RoutePlanRequest request) {
        return ResponseEntity.ok(routePlanService.createRoutePlan(request));
    }

    @GetMapping("/history/{userId}")
    public ResponseEntity<List<RoutePlanResponse>> getHistory(@PathVariable Long userId) {
        return ResponseEntity.ok(routePlanService.getHistory(userId));
    }
}
