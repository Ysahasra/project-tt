package com.traffic.demo.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.traffic.demo.dto.RoutePlanRequest;
import com.traffic.demo.dto.RoutePlanResponse;
import com.traffic.demo.model.AppUser;
import com.traffic.demo.model.RoutePlan;
import com.traffic.demo.repository.AppUserRepository;
import com.traffic.demo.repository.RoutePlanRepository;
import java.util.List;
import java.util.Objects;
import org.springframework.stereotype.Service;

@Service
public class RoutePlanService {

    private final AppUserRepository appUserRepository;
    private final RoutePlanRepository routePlanRepository;
    private final RoutingProviderService routingProviderService;
    private final ObjectMapper objectMapper;

    public RoutePlanService(
            AppUserRepository appUserRepository,
            RoutePlanRepository routePlanRepository,
            RoutingProviderService routingProviderService,
            ObjectMapper objectMapper) {
        this.appUserRepository = appUserRepository;
        this.routePlanRepository = routePlanRepository;
        this.routingProviderService = routingProviderService;
        this.objectMapper = objectMapper;
    }

    public RoutePlanResponse createRoutePlan(RoutePlanRequest request) {
        Long userId = Objects.requireNonNull(request.getUserId(), "User id is required.");
        AppUser user = appUserRepository
            .findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));

        RoutingProviderService.GeoPoint source = routingProviderService.geocode(request.getSource().trim());
        RoutingProviderService.GeoPoint destination = routingProviderService.geocode(request.getDestination().trim());
        RoutingProviderService.RouteWeatherResult routeResult = routingProviderService.getBestRoute(source, destination);

        RoutePlan routePlan = new RoutePlan();
        routePlan.setUser(user);
        routePlan.setSourceName(source.label());
        routePlan.setDestinationName(destination.label());
        routePlan.setSourceLat(source.lat());
        routePlan.setSourceLon(source.lon());
        routePlan.setDestinationLat(destination.lat());
        routePlan.setDestinationLon(destination.lon());
        routePlan.setDistanceKm(round(routeResult.distanceKm()));
        routePlan.setDurationMinutes(round(routeResult.durationMinutes()));
        routePlan.setWeatherSummary(routeResult.weatherSummary());
        routePlan.setTemperatureC(round(routeResult.temperatureC()));
        routePlan.setRouteGeometry(routeResult.geometry());

        RoutePlan saved = routePlanRepository.save(routePlan);
        return toResponse(saved);
    }

    public List<RoutePlanResponse> getHistory(Long userId) {
        return routePlanRepository.findByUserIdOrderByCreatedAtDesc(userId).stream().map(this::toResponse).toList();
    }

    private RoutePlanResponse toResponse(RoutePlan routePlan) {
        JsonNode geometryNode;
        try {
            geometryNode = objectMapper.readTree(routePlan.getRouteGeometry());
        } catch (Exception ex) {
            geometryNode = objectMapper.createArrayNode();
        }

        return new RoutePlanResponse(
                routePlan.getId(),
                routePlan.getSourceName(),
                routePlan.getDestinationName(),
                routePlan.getDistanceKm(),
                routePlan.getDurationMinutes(),
                routePlan.getWeatherSummary(),
                routePlan.getTemperatureC(),
                geometryNode,
                routePlan.getCreatedAt());
    }

    private double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
