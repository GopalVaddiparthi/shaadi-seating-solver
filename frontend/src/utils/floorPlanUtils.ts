import type {
  ConstraintRule,
  ConstraintViolation,
  Guest,
  SolveResponse,
  TableAssignment,
} from "../types/solver";

export function applyGuestSwapOrMove(
  solution: SolveResponse,
  constraints: ConstraintRule[],
  sourceTableId: string,
  sourceGuestId: string,
  targetTableId: string,
  targetGuestId: string | null
): SolveResponse {
  if (sourceTableId === targetTableId && (targetGuestId === null || targetGuestId === sourceGuestId)) {
    return solution;
  }

  const nextAssignments: TableAssignment[] = solution.assignments.map((a) => ({
    ...a,
    guests: [...a.guests],
    metrics: { ...a.metrics, sides: { ...a.metrics.sides } },
    violations: [],
  }));

  const srcTable = nextAssignments.find((t) => t.table_id === sourceTableId);
  const dstTable = nextAssignments.find((t) => t.table_id === targetTableId);
  if (!srcTable || !dstTable) return solution;

  const srcIdx = srcTable.guests.findIndex((g) => g.id === sourceGuestId);
  if (srcIdx === -1) return solution;
  const srcGuest = srcTable.guests[srcIdx];

  if (targetGuestId !== null) {
    const dstIdx = dstTable.guests.findIndex((g) => g.id === targetGuestId);
    if (dstIdx === -1) return solution;
    const dstGuest = dstTable.guests[dstIdx];
    srcTable.guests[srcIdx] = dstGuest;
    dstTable.guests[dstIdx] = srcGuest;
  } else {
    if (dstTable.guests.length >= dstTable.capacity) return solution;
    srcTable.guests.splice(srcIdx, 1);
    dstTable.guests.push(srcGuest);
  }

  // Rebuild guest -> table lookup
  const guestToTable = new Map<string, TableAssignment>();
  const guestMap = new Map<string, Guest>();
  for (const table of nextAssignments) {
    for (const g of table.guests) {
      guestToTable.set(g.id, table);
      guestMap.set(g.id, g);
    }
  }

  const allViolations: ConstraintViolation[] = [];
  let hardViolations = 0;
  let softViolations = 0;

  for (const rule of constraints) {
    const tA = guestToTable.get(rule.guest_a);
    if (!tA) continue;

    if (rule.type === "zone_preference") {
      if (rule.target_zone && tA.zone !== rule.target_zone) {
        softViolations += 1;
        const viol: ConstraintViolation = {
          rule_id: rule.id,
          type: "zone_preference",
          severity: "soft",
          guest_ids: [rule.guest_a],
          table_id: tA.table_id,
          message: rule.reason || `Zone preference (${rule.target_zone}): ${rule.guest_a}`,
        };
        tA.violations.push(viol);
        allViolations.push(viol);
      }
      continue;
    }

    if (!rule.guest_b) continue;
    const tB = guestToTable.get(rule.guest_b);
    if (!tB) continue;

    if (rule.type === "must_separate" && tA.table_id === tB.table_id) {
      hardViolations += 1;
      const viol: ConstraintViolation = {
        rule_id: rule.id,
        type: "must_separate",
        severity: "hard",
        guest_ids: [rule.guest_a, rule.guest_b],
        table_id: tA.table_id,
        message: rule.reason || `Conflict: ${rule.guest_a} & ${rule.guest_b}`,
      };
      tA.violations.push(viol);
      allViolations.push(viol);
    } else if (rule.type === "must_sit_together" && tA.table_id !== tB.table_id) {
      hardViolations += 1;
      const viol: ConstraintViolation = {
        rule_id: rule.id,
        type: "must_sit_together",
        severity: "hard",
        guest_ids: [rule.guest_a, rule.guest_b],
        table_id: tA.table_id,
        message: rule.reason || `Must sit together: ${rule.guest_a} & ${rule.guest_b}`,
      };
      tA.violations.push(viol);
      allViolations.push(viol);
    }
  }

  // Recompute per-table metrics
  for (const table of nextAssignments) {
    const sides: Record<string, number> = { bride: 0, groom: 0, both: 0 };
    let vipCount = 0;
    for (const g of table.guests) {
      if (g.vip) vipCount += 1;
      sides[g.side] = (sides[g.side] ?? 0) + 1;
    }
    const occupancy = table.guests.length;
    const utilizationPct =
      table.capacity > 0 ? Math.round((occupancy / table.capacity) * 1000) / 10 : 0;
    const tableHard = table.violations.filter((v) => v.severity === "hard").length;

    table.metrics = {
      occupancy,
      capacity: table.capacity,
      utilization_pct: utilizationPct,
      vip_count: vipCount,
      sides,
      affinity_score: table.affinity_score,
      hard_violations: tableHard,
    };
  }

  return {
    ...solution,
    status: hardViolations === 0 ? "optimal" : "feasible",
    hard_violations: hardViolations,
    soft_violations: softViolations,
    violations: allViolations,
    assignments: nextAssignments,
  };
}
