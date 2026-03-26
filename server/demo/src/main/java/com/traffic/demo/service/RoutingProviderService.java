package com.traffic.demo.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Comparator;
import java.util.Locale;
import org.springframework.stereotype.Service;

@Service
public class RoutingProviderService {

    private final HttpClient httpClient = HttpClient.newHttpClient();
    private final ObjectMapper objectMapper = new ObjectMapper();

    public GeoPoint geocode(String place) {
        String encodedPlace = URLEncoder.encode(place, StandardCharsets.UTF_8);
        String url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + encodedPlace;

        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("User-Agent", "TrafficRouteController/1.0")
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            JsonNode array = objectMapper.readTree(response.body());
            if (!array.isArray() || array.isEmpty()) {
                throw new IllegalArgumentException("Location not found: " + place);
            }

            JsonNode first = array.get(0);
            double lat = Double.parseDouble(first.get("lat").asText());
            double lon = Double.parseDouble(first.get("lon").asText());
            return new GeoPoint(lat, lon, place);
        } catch (IOException | InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Failed to geocode location.", ex);
        }
    }

    public RouteWeatherResult getBestRoute(GeoPoint source, GeoPoint destination) {
        String url = String.format(
                Locale.ROOT,
                "https://router.project-osrm.org/route/v1/driving/%f,%f;%f,%f?overview=full&geometries=geojson&alternatives=true&steps=true",
                source.lon(),
                source.lat(),
                destination.lon(),
                destination.lat());

        try {
            HttpRequest routeRequest = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("User-Agent", "TrafficRouteController/1.0")
                    .GET()
                    .build();

            HttpResponse<String> routeResponse = httpClient.send(routeRequest, HttpResponse.BodyHandlers.ofString());
            JsonNode routeJson = objectMapper.readTree(routeResponse.body());
            JsonNode routes = routeJson.get("routes");

            if (routes == null || !routes.isArray() || routes.isEmpty()) {
                throw new IllegalStateException("No route available for these locations.");
            }

            JsonNode best = findBestRouteByDuration(routes);
            double distanceKm = best.get("distance").asDouble() / 1000.0;
            double durationMinutes = best.get("duration").asDouble() / 60.0;
            JsonNode geometry = best.path("geometry").path("coordinates");

            WeatherSnapshot weatherSnapshot = getWeather(destination.lat(), destination.lon());
            return new RouteWeatherResult(distanceKm, durationMinutes, geometry.toString(), weatherSnapshot.summary(), weatherSnapshot.temperatureC());
        } catch (IOException | InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Failed to calculate route.", ex);
        }
    }

    private WeatherSnapshot getWeather(double lat, double lon) throws IOException, InterruptedException {
        String url = String.format(
                Locale.ROOT,
                "https://api.open-meteo.com/v1/forecast?latitude=%f&longitude=%f&current=temperature_2m,weather_code",
                lat,
                lon);

        HttpRequest weatherRequest = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .header("User-Agent", "TrafficRouteController/1.0")
                .GET()
                .build();

        HttpResponse<String> weatherResponse = httpClient.send(weatherRequest, HttpResponse.BodyHandlers.ofString());
        JsonNode weatherJson = objectMapper.readTree(weatherResponse.body());
        JsonNode current = weatherJson.path("current");

        double temperature = current.path("temperature_2m").asDouble(0.0);
        int weatherCode = current.path("weather_code").asInt(0);
        return new WeatherSnapshot(mapWeatherCode(weatherCode), temperature);
    }

    private JsonNode findBestRouteByDuration(JsonNode routes) {
        return java.util.stream.StreamSupport.stream(routes.spliterator(), false)
                .min(Comparator.comparingDouble(route -> route.path("duration").asDouble(Double.MAX_VALUE)))
                .orElse(routes.get(0));
    }

    private String mapWeatherCode(int code) {
        return switch (code) {
            case 0 -> "Clear";
            case 1, 2, 3 -> "Partly cloudy";
            case 45, 48 -> "Fog";
            case 51, 53, 55, 56, 57 -> "Drizzle";
            case 61, 63, 65, 66, 67 -> "Rain";
            case 71, 73, 75, 77 -> "Snow";
            case 80, 81, 82 -> "Rain showers";
            case 85, 86 -> "Snow showers";
            case 95, 96, 99 -> "Thunderstorm";
            default -> "Unknown";
        };
    }

    public record GeoPoint(double lat, double lon, String label) {}

    public record RouteWeatherResult(
            double distanceKm,
            double durationMinutes,
            String geometry,
            String weatherSummary,
            double temperatureC) {}

    private record WeatherSnapshot(String summary, double temperatureC) {}
}
