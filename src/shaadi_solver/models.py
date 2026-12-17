"""Pydantic v2 data models for the Shaadi Seating Solver."""

from __future__ import annotations

import math
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

Side = Literal["bride", "groom", "mutual"]
AgeGroup = Literal["elder", "adult", "youth", "child"]
TableZone = Literal["mandap", "buffet", "general", "quiet"]
RuleType = Literal[
    "MUST_SIT_TOGETHER",
    "MUST_SEPARATE",
    "MUST_BE_IN_ZONE",
    "PREFER_TOGETHER",
    "PREFER_SEPARATE",
    "PREFER_ZONE",
]
SolveStatus = Literal["optimal", "feasible", "infeasible_hard"]

HARD_RULE_TYPES: frozenset[RuleType] = frozenset(
    {"MUST_SIT_TOGETHER", "MUST_SEPARATE", "MUST_BE_IN_ZONE"}
)
ZONE_ORDER: tuple[TableZone, ...] = ("mandap", "buffet", "general", "quiet")


class Guest(BaseModel):
    """Represents an individual wedding guest."""

    id: str = Field(..., min_length=1)
    name: str = Field(..., min_length=1)
    side: Side
    group: str = Field(..., min_length=1)
    age_group: AgeGroup
    vip: bool = False
    dietary: str | None = None
    notes: str | None = None


class TableConfig(BaseModel):
    """Represents a banquet table and its 2D hall coordinates."""

    id: str = Field(..., min_length=1)
    label: str = Field(..., min_length=1)
    capacity: int = Field(..., ge=2)
    zone: TableZone
    x: float = Field(..., ge=0.0, le=100.0)
    y: float = Field(..., ge=0.0, le=100.0)


class ConstraintRule(BaseModel):
    """Represents a hard constraint or soft seating preference."""

    id: str = Field(..., min_length=1)
    type: RuleType
    guest_a: str = Field(..., min_length=1)
    guest_b: str | None = None
    target_zone: TableZone | None = None
    weight: float = Field(default=10.0, gt=0.0)
    reason: str | None = None

    @model_validator(mode="after")
    def _validate_rule_targets(self) -> ConstraintRule:
        pair_rules = {
            "MUST_SIT_TOGETHER",
            "MUST_SEPARATE",
            "PREFER_TOGETHER",
            "PREFER_SEPARATE",
        }
        zone_rules = {"MUST_BE_IN_ZONE", "PREFER_ZONE"}

        if self.type in pair_rules:
            if not self.guest_b:
                raise ValueError(f"Rule '{self.id}' of type {self.type} requires guest_b.")
            if self.guest_a == self.guest_b:
                raise ValueError(
                    f"Rule '{self.id}' cannot reference the same guest '{self.guest_a}' twice."
                )
        elif self.type in zone_rules:
            if self.target_zone is None:
                raise ValueError(
                    f"Rule '{self.id}' of type {self.type} requires target_zone."
                )
        return self


def _generate_balanced_tables(guest_count: int, seats_per_table: int) -> list[TableConfig]:
    """Auto-generate balanced tables across mandap, buffet, general, and quiet zones."""
    num_tables = max(1, math.ceil(guest_count / seats_per_table))

    # Proportional distribution across zones: general gets slightly more, then mandap/buffet/quiet.
    zone_weights: dict[TableZone, float] = {
        "mandap": 0.25,
        "buffet": 0.25,
        "general": 0.30,
        "quiet": 0.20,
    }
    counts: dict[TableZone, int] = {
        z: int(num_tables * w) for z, w in zone_weights.items()
    }
    remainder = num_tables - sum(counts.values())
    priority: tuple[TableZone, ...] = ("general", "mandap", "buffet", "quiet")
    for idx in range(remainder):
        counts[priority[idx % len(priority)]] += 1

    # 2D hall layout anchors (x, y in 0..100) per zone
    zone_boxes: dict[TableZone, tuple[float, float, float, float]] = {
        "mandap": (15.0, 85.0, 10.0, 32.0),
        "buffet": (60.0, 92.0, 42.0, 88.0),
        "general": (12.0, 54.0, 38.0, 72.0),
        "quiet": (12.0, 54.0, 76.0, 94.0),
    }

    tables: list[TableConfig] = []
    table_num = 1
    for zone in ZONE_ORDER:
        z_count = counts[zone]
        if z_count == 0:
            continue
        x_min, x_max, y_min, y_max = zone_boxes[zone]
        cols = max(1, math.ceil(math.sqrt(z_count)))
        rows = max(1, math.ceil(z_count / cols))
        for i in range(z_count):
            r = i // cols
            c = i % cols
            x = (
                (x_min + x_max) / 2.0
                if cols == 1
                else x_min + (x_max - x_min) * (c / (cols - 1))
            )
            y = (
                (y_min + y_max) / 2.0
                if rows == 1
                else y_min + (y_max - y_min) * (r / (rows - 1))
            )
            tables.append(
                TableConfig(
                    id=f"T{table_num}",
                    label=f"Table {table_num} ({zone.title()})",
                    capacity=seats_per_table,
                    zone=zone,
                    x=round(x, 2),
                    y=round(y, 2),
                )
            )
            table_num += 1
    return tables


class SolveRequest(BaseModel):
    """Input payload for the seating solver."""

    guests: list[Guest] = Field(..., min_length=1, max_length=400)
    tables: list[TableConfig] = Field(default_factory=list)
    seats_per_table: int = Field(default=8, ge=2, le=24)
    rules: list[ConstraintRule] = Field(default_factory=list)
    time_budget_ms: int = Field(default=2500)
    seed: int | None = None

    @field_validator("time_budget_ms", mode="before")
    @classmethod
    def _clamp_time_budget(cls, value: int | float) -> int:
        ms = int(value)
        return max(200, min(15000, ms))

    @model_validator(mode="after")
    def _finalize_request(self) -> SolveRequest:
        guest_ids = [g.id for g in self.guests]
        if len(set(guest_ids)) != len(guest_ids):
            raise ValueError("Duplicate guest IDs found in guests list.")

        if not self.tables:
            self.tables = _generate_balanced_tables(
                len(self.guests), self.seats_per_table
            )
        else:
            table_ids = [t.id for t in self.tables]
            if len(set(table_ids)) != len(table_ids):
                raise ValueError("Duplicate table IDs found in tables list.")

        total_capacity = sum(t.capacity for t in self.tables)
        if total_capacity < len(self.guests):
            raise ValueError(
                f"Insufficient total table capacity ({total_capacity}) for {len(self.guests)} guests."
            )

        guest_id_set = set(guest_ids)
        for rule in self.rules:
            if rule.guest_a not in guest_id_set:
                raise ValueError(
                    f"Rule '{rule.id}' references unknown guest_a '{rule.guest_a}'."
                )
            if rule.guest_b is not None and rule.guest_b not in guest_id_set:
                raise ValueError(
                    f"Rule '{rule.id}' references unknown guest_b '{rule.guest_b}'."
                )

        return self


class RuleEvaluation(BaseModel):
    """Evaluation outcome for a single constraint rule."""

    rule_id: str
    type: RuleType
    satisfied: bool
    is_hard: bool
    message: str


class TableAssignment(BaseModel):
    """Final seating assignment for a single table."""

    table: TableConfig
    guests: list[Guest]
    occupancy: int
    utilization_pct: float


class SolveMetrics(BaseModel):
    """Quantitative metrics from the solver run."""

    hard_violations: int
    hard_total: int
    soft_satisfied: int
    soft_total: int
    soft_satisfaction_pct: float
    total_score: float
    elapsed_ms: float
    iterations: int
    restarts: int


class SolveResponse(BaseModel):
    """Complete solver output including assignments, metrics, evaluations, and insights."""

    status: SolveStatus
    assignments: list[TableAssignment]
    metrics: SolveMetrics
    rule_evaluations: list[RuleEvaluation]
    semantic_insights: list[str]
