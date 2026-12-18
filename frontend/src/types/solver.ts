export type SideType = "bride" | "groom" | "both";
export type ZoneType =
  | "mandap_front"
  | "bride_pavilion"
  | "groom_pavilion"
  | "buffet_zone"
  | "garden_lounge";
export type ConstraintType =
  | "must_separate"
  | "must_sit_together"
  | "prefer_together"
  | "zone_preference";

export const VALID_ZONES: readonly ZoneType[] = [
  "mandap_front",
  "bride_pavilion",
  "groom_pavilion",
  "buffet_zone",
  "garden_lounge",
] as const;

export const ZONE_LABELS: Record<ZoneType, { label: string; subtitle: string }> = {
  mandap_front: {
    label: "Mandap Front",
    subtitle: "T01–T08 • VIP elders, immediate family & ceremonial front row",
  },
  bride_pavilion: {
    label: "Bride Pavilion",
    subtitle: "T09–T16 • Left wing for bride's family & close relatives",
  },
  groom_pavilion: {
    label: "Groom Pavilion",
    subtitle: "T17–T24 • Right wing for groom's family & baraat elders",
  },
  buffet_zone: {
    label: "Buffet Zone",
    subtitle: "T25–T32 • Central dining & wheelchair/elder-accessible zone",
  },
  garden_lounge: {
    label: "Garden Lounge",
    subtitle: "T33–T40 • Rear youth, college friends & music lounge",
  },
};

export const MAX_GUESTS = 500;
export const MAX_TABLES = 60;
export const MAX_ITERATIONS = 500_000;

export interface Guest {
  id: string;
  name: string;
  side: SideType;
  group?: string | null;
  relation?: string;
  role?: string;
  vip: boolean;
  wheelchair?: boolean;
  avoid_draught?: boolean;
  wants_warm?: boolean;
  dietary?: string | null;
  special_note?: string;
  notes?: string;
  fixed_table_id?: string | null;
}

export interface Table {
  id: string;
  name: string;
  capacity: number;
  zone: ZoneType;
  warm?: boolean;
  wheelchair_accessible?: boolean;
}

export interface ConstraintRule {
  id: string;
  type: ConstraintType;
  guest_a: string;
  guest_b?: string | null;
  target_zone?: ZoneType | null;
  weight: number;
  reason?: string | null;
}

export interface SolveRequest {
  guests: Guest[];
  tables: Table[];
  constraints: ConstraintRule[];
  same_group_bonus: number;
  vip_mandap_bonus: number;
  warm_preference_bonus?: number;
  previous_assignments?: Record<string, string>;
  churn_penalty?: number;
  seed: number;
  auto_converge: boolean;
  max_time_ms: number;
  iterations?: number | null;
}

export interface ConstraintViolation {
  rule_id: string | null;
  type: "must_separate" | "must_sit_together" | "zone_preference" | "fixed_table" | "capacity" | "draught_zone" | "wheelchair_access";
  severity: "hard" | "soft";
  guest_ids: string[];
  table_id: string | null;
  message: string;
}

export interface TableMetrics {
  occupancy: number;
  capacity: number;
  utilization_pct: number;
  vip_count: number;
  wheelchair_count?: number;
  seat_units_used?: number;
  sides: Record<string, number>;
  affinity_score: number;
  hard_violations: number;
}

export interface TableAssignment {
  table_id: string;
  table_name: string;
  zone: ZoneType;
  capacity: number;
  warm?: boolean;
  wheelchair_accessible?: boolean;
  guests: Guest[];
  affinity_score: number;
  metrics: TableMetrics;
  violations: ConstraintViolation[];
}

export interface SolveResponse {
  status: "optimal" | "feasible" | "infeasible";
  affinity_score: number;
  objective_score: number;
  hard_violations: number;
  soft_violations: number;
  violations: ConstraintViolation[];
  conflict_explanations?: string[];
  solve_time_ms: number;
  iterations_run: number;
  iterations_executed?: number;
  converged_reason?: string;
  guests_shifted?: number;
  warm_requests_met?: number;
  warm_requests_total?: number;
  assignments: TableAssignment[];
  unassigned_guests: string[];
}
