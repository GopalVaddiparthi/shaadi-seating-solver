export type Side = "bride" | "groom" | "mutual";
export type AgeGroup = "elder" | "adult" | "youth" | "child";
export type TableZone = "mandap" | "buffet" | "general" | "quiet";
export type RuleType =
  | "MUST_SIT_TOGETHER"
  | "MUST_SEPARATE"
  | "MUST_BE_IN_ZONE"
  | "PREFER_TOGETHER"
  | "PREFER_SEPARATE"
  | "PREFER_ZONE";

export type SolveStatus = "optimal" | "feasible" | "infeasible_hard";

export interface Guest {
  id: string;
  name: string;
  side: Side;
  group: string;
  age_group: AgeGroup;
  vip: boolean;
  dietary?: string | null;
  notes?: string | null;
}

export interface TableConfig {
  id: string;
  label: string;
  capacity: number;
  zone: TableZone;
  x: number;
  y: number;
}

export interface ConstraintRule {
  id: string;
  type: RuleType;
  guest_a: string;
  guest_b?: string | null;
  target_zone?: TableZone | null;
  weight: number;
  reason?: string | null;
}

export interface SolveRequest {
  guests: Guest[];
  tables: TableConfig[];
  seats_per_table: number;
  rules: ConstraintRule[];
  time_budget_ms: number;
  seed?: number | null;
}

export interface RuleEvaluation {
  rule_id: string;
  type: RuleType;
  satisfied: boolean;
  is_hard: boolean;
  message: string;
}

export interface TableAssignment {
  table: TableConfig;
  guests: Guest[];
  occupancy: number;
  utilization_pct: number;
}

export interface SolveMetrics {
  hard_violations: number;
  hard_total: number;
  soft_satisfied: number;
  soft_total: number;
  soft_satisfaction_pct: number;
  total_score: number;
  elapsed_ms: number;
  iterations: number;
  restarts: number;
}

export interface SolveResponse {
  status: SolveStatus;
  assignments: TableAssignment[];
  metrics: SolveMetrics;
  rule_evaluations: RuleEvaluation[];
  semantic_insights: string[];
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
}
