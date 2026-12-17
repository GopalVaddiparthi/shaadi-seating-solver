"""Unit and performance tests for Shaadi Seating Solver."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from shaadi_solver import (
    ConstraintRule,
    Guest,
    SolveRequest,
    TableConfig,
    build_demo_preset,
    build_stress_400_preset,
    solve_seating,
)


def _make_guests(count: int) -> list[Guest]:
    return [
        Guest(
            id=f"G{i + 1}",
            name=f"Guest {i + 1}",
            side="bride" if i % 2 == 0 else "groom",
            group=f"Group_{(i // 4) + 1}",
            age_group="elder" if i % 5 == 0 else "adult",
            vip=(i % 7 == 0),
        )
        for i in range(count)
    ]


def test_hard_together_and_separate_zero_violations() -> None:
    """Hard MUST_SIT_TOGETHER and MUST_SEPARATE rules must be satisfied with 0 violations."""
    guests = _make_guests(16)
    tables = [
        TableConfig(id="T1", label="Table 1", capacity=4, zone="mandap", x=20, y=20),
        TableConfig(id="T2", label="Table 2", capacity=4, zone="buffet", x=80, y=20),
        TableConfig(id="T3", label="Table 3", capacity=4, zone="general", x=20, y=80),
        TableConfig(id="T4", label="Table 4", capacity=4, zone="quiet", x=80, y=80),
    ]
    rules = [
        ConstraintRule(id="R1", type="MUST_SIT_TOGETHER", guest_a="G1", guest_b="G2"),
        ConstraintRule(id="R2", type="MUST_SIT_TOGETHER", guest_a="G2", guest_b="G3"),
        ConstraintRule(id="R3", type="MUST_SEPARATE", guest_a="G1", guest_b="G4"),
        ConstraintRule(id="R4", type="MUST_SEPARATE", guest_a="G5", guest_b="G6"),
    ]
    req = SolveRequest(
        guests=guests,
        tables=tables,
        rules=rules,
        time_budget_ms=500,
        seed=123,
    )
    res = solve_seating(req)

    assert res.status in ("optimal", "feasible")
    assert res.metrics.hard_violations == 0

    guest_to_table = {
        g.id: assignment.table.id
        for assignment in res.assignments
        for g in assignment.guests
    }
    assert guest_to_table["G1"] == guest_to_table["G2"] == guest_to_table["G3"]
    assert guest_to_table["G1"] != guest_to_table["G4"]
    assert guest_to_table["G5"] != guest_to_table["G6"]


def test_must_be_in_zone_elders_buffet_and_vips_mandap() -> None:
    """MUST_BE_IN_ZONE places elders in buffet and VIPs in mandap."""
    guests = [
        Guest(id="E1", name="Elder 1", side="bride", group="F1", age_group="elder"),
        Guest(id="E2", name="Elder 2", side="groom", group="F2", age_group="elder"),
        Guest(id="V1", name="VIP 1", side="bride", group="F1", age_group="adult", vip=True),
        Guest(id="V2", name="VIP 2", side="groom", group="F2", age_group="adult", vip=True),
        Guest(id="A1", name="Adult 1", side="mutual", group="F3", age_group="adult"),
        Guest(id="A2", name="Adult 2", side="mutual", group="F3", age_group="adult"),
        Guest(id="A3", name="Adult 3", side="mutual", group="F3", age_group="youth"),
        Guest(id="A4", name="Adult 4", side="mutual", group="F3", age_group="youth"),
    ]
    tables = [
        TableConfig(id="TM", label="Mandap", capacity=4, zone="mandap", x=50, y=15),
        TableConfig(id="TB", label="Buffet", capacity=4, zone="buffet", x=80, y=60),
        TableConfig(id="TG", label="General", capacity=4, zone="general", x=20, y=60),
    ]
    rules = [
        ConstraintRule(id="Z1", type="MUST_BE_IN_ZONE", guest_a="E1", target_zone="buffet"),
        ConstraintRule(id="Z2", type="MUST_BE_IN_ZONE", guest_a="E2", target_zone="buffet"),
        ConstraintRule(id="Z3", type="MUST_BE_IN_ZONE", guest_a="V1", target_zone="mandap"),
        ConstraintRule(id="Z4", type="MUST_BE_IN_ZONE", guest_a="V2", target_zone="mandap"),
    ]
    req = SolveRequest(guests=guests, tables=tables, rules=rules, time_budget_ms=400, seed=7)
    res = solve_seating(req)

    assert res.metrics.hard_violations == 0
    guest_zone = {
        g.id: assignment.table.zone
        for assignment in res.assignments
        for g in assignment.guests
    }
    assert guest_zone["E1"] == "buffet"
    assert guest_zone["E2"] == "buffet"
    assert guest_zone["V1"] == "mandap"
    assert guest_zone["V2"] == "mandap"


def test_capacity_and_400_guest_cap_validation() -> None:
    """Enforce table capacity, 400-guest cap, auto-table generation, and time clamping."""
    # 401 guests must fail validation
    too_many = _make_guests(401)
    with pytest.raises(ValidationError):
        SolveRequest(guests=too_many)

    # Insufficient explicit table capacity must fail validation
    guests_10 = _make_guests(10)
    small_tables = [
        TableConfig(id="T1", label="T1", capacity=4, zone="general", x=10, y=10),
        TableConfig(id="T2", label="T2", capacity=4, zone="general", x=20, y=20),
    ]
    with pytest.raises(ValidationError):
        SolveRequest(guests=guests_10, tables=small_tables)

    # Omitting tables auto-generates balanced tables and clamps time_budget_ms
    req = SolveRequest(guests=_make_guests(24), seats_per_table=6, time_budget_ms=99999, seed=1)
    assert req.time_budget_ms == 15000
    assert sum(t.capacity for t in req.tables) >= 24

    res = solve_seating(req)
    assigned_count = sum(a.occupancy for a in res.assignments)
    assert assigned_count == 24
    for a in res.assignments:
        assert a.occupancy <= a.table.capacity


def test_demo_preset_solves_cleanly() -> None:
    """Demo 32-guest preset solves with 0 hard violations and generates semantic insights."""
    req = build_demo_preset(seed=42)
    res = solve_seating(req)

    assert res.status in ("optimal", "feasible")
    assert res.metrics.hard_violations == 0
    assert sum(a.occupancy for a in res.assignments) == 32
    assert len(res.semantic_insights) >= 3


def test_stress_400_guests_65_rules_benchmark() -> None:
    """400-guest + 65-rule stress benchmark must achieve 0 hard violations under 5000ms."""
    req = build_stress_400_preset(seed=42)
    assert len(req.guests) == 400
    assert len(req.tables) == 50
    assert len(req.rules) == 65

    res = solve_seating(req)

    assert res.status in ("optimal", "feasible")
    assert res.metrics.hard_violations == 0
    assert res.metrics.elapsed_ms < 5000.0
    assert sum(a.occupancy for a in res.assignments) == 400
    for a in res.assignments:
        assert a.occupancy <= a.table.capacity


def test_contradictory_rules_report_infeasible_hard() -> None:
    """Contradictory hard rules return infeasible_hard without crashing."""
    guests = _make_guests(4)
    tables = [
        TableConfig(id="T1", label="T1", capacity=2, zone="mandap", x=20, y=20),
        TableConfig(id="T2", label="T2", capacity=2, zone="buffet", x=80, y=20),
    ]
    rules = [
        ConstraintRule(id="C1", type="MUST_SIT_TOGETHER", guest_a="G1", guest_b="G2"),
        ConstraintRule(id="C2", type="MUST_SEPARATE", guest_a="G1", guest_b="G2"),
    ]
    req = SolveRequest(guests=guests, tables=tables, rules=rules, time_budget_ms=300, seed=5)
    res = solve_seating(req)

    assert res.status == "infeasible_hard"
    assert res.metrics.hard_violations >= 1
    failed = [e for e in res.rule_evaluations if e.is_hard and not e.satisfied]
    assert len(failed) == res.metrics.hard_violations
    assert any("Hard constraint conflicts" in s for s in res.semantic_insights)
