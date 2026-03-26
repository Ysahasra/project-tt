package com.traffic.demo.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.traffic.demo.config.GlobalExceptionHandler;
import com.traffic.demo.dto.RoutePlanRequest;
import com.traffic.demo.dto.RoutePlanResponse;
import com.traffic.demo.service.RoutePlanService;
import java.util.Objects;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(RouteController.class)
@Import(GlobalExceptionHandler.class)
class RouteControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

        @MockitoBean
    private RoutePlanService routePlanService;

    @Test
    void planRouteReturnsOkResponse() throws Exception {
        RoutePlanRequest request = new RoutePlanRequest();
        request.setUserId(7L);
        request.setSource("Warangal");
        request.setDestination("Hyderabad");

        JsonNode geometry = objectMapper.readTree("[[78.15,17.98],[78.48,17.38]]");
        RoutePlanResponse response = new RoutePlanResponse(
                25L,
                "Warangal",
                "Hyderabad",
                150.85,
                126.67,
                "Partly cloudy",
                25.0,
                geometry,
                LocalDateTime.now());

        when(routePlanService.createRoutePlan(any(RoutePlanRequest.class))).thenReturn(response);

        mockMvc.perform(post("/api/routes/plan")
                        .contentType(Objects.requireNonNull(MediaType.APPLICATION_JSON))
                        .content(Objects.requireNonNull(objectMapper.writeValueAsString(request))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.routeId").value(25))
                .andExpect(jsonPath("$.source").value("Warangal"))
                .andExpect(jsonPath("$.destination").value("Hyderabad"));
    }

    @Test
    void planRouteReturnsBadRequestWhenUserIdMissing() throws Exception {
        RoutePlanRequest request = new RoutePlanRequest();
        request.setSource("Warangal");
        request.setDestination("Hyderabad");

        mockMvc.perform(post("/api/routes/plan")
                        .contentType(Objects.requireNonNull(MediaType.APPLICATION_JSON))
                        .content(Objects.requireNonNull(objectMapper.writeValueAsString(request))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").exists());
    }

    @Test
    void getHistoryReturnsList() throws Exception {
        JsonNode geometry = objectMapper.readTree("[[78.15,17.98],[78.48,17.38]]");
        List<RoutePlanResponse> history = List.of(
                new RoutePlanResponse(
                        25L,
                        "Warangal",
                        "Hyderabad",
                        150.85,
                        126.67,
                        "Partly cloudy",
                        25.0,
                        geometry,
                        LocalDateTime.now()));

        when(routePlanService.getHistory(eq(7L))).thenReturn(history);

        mockMvc.perform(get("/api/routes/history/7"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].routeId").value(25))
                .andExpect(jsonPath("$[0].weatherSummary").value("Partly cloudy"));
    }
}
