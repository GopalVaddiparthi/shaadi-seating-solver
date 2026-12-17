"""Shaadi Seating Solver package."""

from .models import (
    AgeGroup,
    ConstraintRule,
    Guest,
    RuleEvaluation,
    RuleType,
    Side,
    SolveMetrics,
    SolveRequest,
    SolveResponse,
    SolveStatus,
    TableAssignment,
    TableConfig,
    TableZone,
)
from .presets import build_demo_preset, build_stress_400_preset
from .solver import solve_seating

__version__ = "1.0.0"

__all__ = [
    "__version__",
    "AgeGroup",
    "ConstraintRule",
    "Guest",
    "RuleEvaluation",
    "RuleType",
    "Side",
    "SolveMetrics",
    "SolveRequest",
    "SolveResponse",
    "SolveStatus",
    "TableAssignment",
    "TableConfig",
    "TableZone",
    "build_demo_preset",
    "build_stress_400_preset",
    "solve_seating",
]
