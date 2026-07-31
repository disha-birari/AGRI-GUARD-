"""
Module I — Agronomic Irrigation & Fertiliser Planner (Python).
Computes FAO-56 crop evapotranspiration and soil-test-adjusted NPK plans
using crop-, soil-, location-, and equipment-specific parameters.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Tuple


@dataclass
class EquipmentConfig:
    emitters_per_acre: int
    emitter_flow_lph: float
    application_efficiency: float


def compute_irrigation_liters(
    et0_mm_day: float,
    kc: float,
    soil_factor: float,
    area_acres: float,
    equipment: EquipmentConfig,
) -> Tuple[float, float, int]:
    """Return (gross_liters, et_c_mm_day, run_minutes)."""
    et_c = round(max(0.1, et0_mm_day * kc * soil_factor), 2)
    net_liters_per_acre = et_c * 4046.86
    gross_liters_per_acre = net_liters_per_acre / max(0.3, min(1.0, equipment.application_efficiency))
    total_gross = round(gross_liters_per_acre * max(0.1, area_acres), 1)
    discharge_lph_acre = max(1.0, equipment.emitters_per_acre * equipment.emitter_flow_lph)
    run_minutes = max(1, round((gross_liters_per_acre / discharge_lph_acre) * 60))
    return total_gross, et_c, run_minutes
