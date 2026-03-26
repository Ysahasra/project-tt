package com.traffic.demo.dto;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDateTime;

public class RoutePlanResponse {

    private Long routeId;
    private String source;
    private String destination;
    private double distanceKm;
    private double durationMinutes;
    private String durationLabel;
    private String weatherSummary;
    private double temperatureC;
    private JsonNode geometry;
    private LocalDateTime createdAt;

    public RoutePlanResponse(
            Long routeId,
            String source,
            String destination,
            double distanceKm,
            double durationMinutes,
            String weatherSummary,
            double temperatureC,
            JsonNode geometry,
            LocalDateTime createdAt) {
        this.routeId = routeId;
        this.source = source;
        this.destination = destination;
        this.distanceKm = distanceKm;
        this.durationMinutes = durationMinutes;
        this.durationLabel = formatDuration(durationMinutes);
        this.weatherSummary = weatherSummary;
        this.temperatureC = temperatureC;
        this.geometry = geometry;
        this.createdAt = createdAt;
    }

    public Long getRouteId() {
        return routeId;
    }

    public String getSource() {
        return source;
    }

    public String getDestination() {
        return destination;
    }

    public double getDistanceKm() {
        return distanceKm;
    }

    public double getDurationMinutes() {
        return durationMinutes;
    }

    public String getDurationLabel() {
        return durationLabel;
    }

    public String getWeatherSummary() {
        return weatherSummary;
    }

    public double getTemperatureC() {
        return temperatureC;
    }

    public JsonNode getGeometry() {
        return geometry;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    private String formatDuration(double minutesValue) {
        long totalMinutes = Math.max(0, Math.round(minutesValue));
        long hours = totalMinutes / 60;
        long minutes = totalMinutes % 60;

        if (hours == 0) {
            return minutes + " min";
        }

        if (minutes == 0) {
            return hours + " hr";
        }

        return hours + " hr " + minutes + " min";
    }
}
