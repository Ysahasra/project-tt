package com.traffic.demo.repository;

import com.traffic.demo.model.RoutePlan;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RoutePlanRepository extends JpaRepository<RoutePlan, Long> {

    List<RoutePlan> findByUserIdOrderByCreatedAtDesc(Long userId);
}
