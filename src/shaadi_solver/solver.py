"""Constraint-aware O(1) incremental-delta Simulated Annealing seating solver."""

from __future__ import annotations

import math
import random
import time
from collections import defaultdict

from .models import (
    HARD_RULE_TYPES,
    ConstraintRule,
    Guest,
    RuleEvaluation,
    SolveMetrics,
    SolveRequest,
    SolveResponse,
    SolveStatus,
    TableAssignment,
    TableConfig,
    TableZone,
)

HARD_PENALTY = 10_000.0
GROUP_COHESION_BONUS = 1.5
SIDE_COHESION_BONUS = 0.25

_SIDE_INDEX: dict[str, int] = {"bride": 0, "groom": 1, "mutual": 2}
_PAIR_RULE_TYPES = frozenset(
    {"MUST_SIT_TOGETHER", "MUST_SEPARATE", "PREFER_TOGETHER", "PREFER_SEPARATE"}
)
_TOGETHER_RULE_TYPES = frozenset({"MUST_SIT_TOGETHER", "PREFER_TOGETHER"})
_SEPARATE_RULE_TYPES = frozenset({"MUST_SEPARATE", "PREFER_SEPARATE"})


class _UnionFind:
    """Disjoint-set structure for clustering MUST_SIT_TOGETHER guests."""

    def __init__(self, n: int) -> None:
        self.parent = list(range(n))
        self.rank = [0] * n

    def find(self, x: int) -> int:
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x

    def union(self, a: int, b: int) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra == rb:
            return
        if self.rank[ra] < self.rank[rb]:
            ra, rb = rb, ra
        self.parent[rb] = ra
        if self.rank[ra] == self.rank[rb]:
            self.rank[ra] += 1


class _IndexedProblem:
    """Pre-indexed integer representation of guests, tables, and rules for O(degree) delta eval."""

    def __init__(self, request: SolveRequest) -> None:
        self.guests = request.guests
        self.tables = request.tables
        self.rules = request.rules
        self.n_guests = len(request.guests)
        self.n_tables = len(request.tables)
        self.n_rules = len(request.rules)

        self.guest_idx_by_id: dict[str, int] = {
            g.id: i for i, g in enumerate(request.guests)
        }
        self.table_cap: list[int] = [t.capacity for t in request.tables]
        self.table_zone: list[TableZone] = [t.zone for t in request.tables]

        # Map groups to compact integer IDs
        group_map: dict[str, int] = {}
        self.guest_group: list[int] = []
        self.guest_side: list[int] = []
        for g in request.guests:
            gid = group_map.setdefault(g.group, len(group_map))
            self.guest_group.append(gid)
            self.guest_side.append(_SIDE_INDEX[g.side])
        self.n_groups = len(group_map)

        # Pre-index rules into compact arrays and per-guest adjacency lists
        # Pair rules: (idx_a, idx_b, is_hard, want_together, weight)
        self.pair_rules: list[tuple[int, int, bool, bool, float]] = []
        # Zone rules: (idx_a, is_hard, target_zone, weight)
        self.zone_rules: list[tuple[int, bool, TableZone, float]] = []

        self.pair_adj: list[list[tuple[int, int]]] = [[] for _ in range(self.n_guests)]
        self.zone_adj: list[list[int]] = [[] for _ in range(self.n_guests)]
        self.must_together_edges: list[tuple[int, int]] = []
        self.must_separate_adj: list[set[int]] = [set() for _ in range(self.n_guests)]
        self.hard_zone_req: list[TableZone | None] = [None] * self.n_guests
        self.soft_zone_pref: list[TableZone | None] = [None] * self.n_guests

        for r in request.rules:
            ia = self.guest_idx_by_id[r.guest_a]
            is_hard = r.type in HARD_RULE_TYPES
            if r.type in _PAIR_RULE_TYPES:
                assert r.guest_b is not None
                ib = self.guest_idx_by_id[r.guest_b]
                want_together = r.type in _TOGETHER_RULE_TYPES
                pr_idx = len(self.pair_rules)
                self.pair_rules.append((ia, ib, is_hard, want_together, r.weight))
                self.pair_adj[ia].append((ib, pr_idx))
                self.pair_adj[ib].append((ia, pr_idx))
                if is_hard and want_together:
                    self.must_together_edges.append((ia, ib))
                elif is_hard and not want_together:
                    self.must_separate_adj[ia].add(ib)
                    self.must_separate_adj[ib].add(ia)
            else:
                assert r.target_zone is not None
                zr_idx = len(self.zone_rules)
                self.zone_rules.append((ia, is_hard, r.target_zone, r.weight))
                self.zone_adj[ia].append(zr_idx)
                if is_hard:
                    self.hard_zone_req[ia] = r.target_zone
                elif self.soft_zone_pref[ia] is None:
                    self.soft_zone_pref[ia] = r.target_zone


def _greedy_initialize(
    prob: _IndexedProblem, rng: random.Random, randomize: bool
) -> list[int]:
    """Place MUST_BE_IN_ZONE and MUST_SIT_TOGETHER clusters first, respecting capacity."""
    uf = _UnionFind(prob.n_guests)
    for a, b in prob.must_together_edges:
        uf.union(a, b)

    clusters_map: dict[int, list[int]] = defaultdict(list)
    for i in range(prob.n_guests):
        clusters_map[uf.find(i)].append(i)

    clusters = list(clusters_map.values())

    def cluster_priority(cl: list[int]) -> tuple[int, int, int, float]:
        has_hard_zone = 1 if any(prob.hard_zone_req[g] is not None for g in cl) else 0
        degree = sum(len(prob.pair_adj[g]) + len(prob.zone_adj[g]) for g in cl)
        jitter = rng.random() if randomize else 0.0
        return (-has_hard_zone, -len(cl), -degree, jitter)

    clusters.sort(key=cluster_priority)

    guest_table = [-1] * prob.n_guests
    occ = [0] * prob.n_tables
    table_guests: list[list[int]] = [[] for _ in range(prob.n_tables)]

    def pick_best_table(
        guest_subset: list[int], preferred_zone: TableZone | None
    ) -> int:
        need = len(guest_subset)
        best_t = -1
        best_key: tuple[int, int, int, float] | None = None

        for t in range(prob.n_tables):
            free = prob.table_cap[t] - occ[t]
            if free < need:
                continue
            # Count hard separation conflicts with guests already at table t
            conflicts = 0
            for g in guest_subset:
                sep = prob.must_separate_adj[g]
                if sep:
                    for seated in table_guests[t]:
                        if seated in sep:
                            conflicts += 1
            zone_mismatch = (
                0
                if (preferred_zone is None or prob.table_zone[t] == preferred_zone)
                else 1
            )
            # Prefer tables that match group/side cohesion lightly, or have tight fit
            jitter = rng.random() if randomize else 0.0
            key = (conflicts, zone_mismatch, free - need, jitter)
            if best_key is None or key < best_key:
                best_key = key
                best_t = t
        return best_t

    for cl in clusters:
        # Determine dominant zone requirement/preference for this cluster
        zone_votes: dict[TableZone, int] = defaultdict(int)
        for g in cl:
            hz = prob.hard_zone_req[g]
            if hz is not None:
                zone_votes[hz] += 100
            sz = prob.soft_zone_pref[g]
            if sz is not None:
                zone_votes[sz] += 1
        pref_zone: TableZone | None = (
            max(zone_votes, key=lambda z: zone_votes[z]) if zone_votes else None
        )

        chosen = pick_best_table(cl, pref_zone)
        if chosen != -1:
            for g in cl:
                guest_table[g] = chosen
                table_guests[chosen].append(g)
            occ[chosen] += len(cl)
        else:
            # Cluster doesn't fit in a single table; place guests individually
            for g in cl:
                g_zone = prob.hard_zone_req[g] or prob.soft_zone_pref[g] or pref_zone
                t = pick_best_table([g], g_zone)
                guest_table[g] = t
                table_guests[t].append(g)
                occ[t] += 1

    return guest_table


def _compute_full_state(
    prob: _IndexedProblem, guest_table: list[int]
) -> tuple[
    float,
    int,
    list[int],
    list[dict[int, int]],
    list[list[int]],
]:
    """Compute exact score, hard violations, occupancy, group counts, and side counts."""
    occ = [0] * prob.n_tables
    group_counts: list[dict[int, int]] = [defaultdict(int) for _ in range(prob.n_tables)]
    side_counts: list[list[int]] = [[0, 0, 0] for _ in range(prob.n_tables)]

    for g, t in enumerate(guest_table):
        occ[t] += 1
        group_counts[t][prob.guest_group[g]] += 1
        side_counts[t][prob.guest_side[g]] += 1

    score = 0.0
    hard_violations = 0

    for ia, ib, is_hard, want_together, weight in prob.pair_rules:
        same = guest_table[ia] == guest_table[ib]
        satisfied = same if want_together else (not same)
        if is_hard:
            if not satisfied:
                hard_violations += 1
                score -= HARD_PENALTY
        else:
            if satisfied:
                score += weight

    for ia, is_hard, target_zone, weight in prob.zone_rules:
        satisfied = prob.table_zone[guest_table[ia]] == target_zone
        if is_hard:
            if not satisfied:
                hard_violations += 1
                score -= HARD_PENALTY
        else:
            if satisfied:
                score += weight

    # Family & side cohesion bonus
    for t in range(prob.n_tables):
        for cnt in group_counts[t].values():
            if cnt > 1:
                score += GROUP_COHESION_BONUS * (cnt * (cnt - 1) // 2)
        for cnt in side_counts[t]:
            if cnt > 1:
                score += SIDE_COHESION_BONUS * (cnt * (cnt - 1) // 2)

    return score, hard_violations, occ, group_counts, side_counts


def _delta_relocate(
    prob: _IndexedProblem,
    guest_table: list[int],
    group_counts: list[dict[int, int]],
    side_counts: list[list[int]],
    u: int,
    t1: int,
    t2: int,
) -> tuple[float, int]:
    """Compute O(degree) score and hard-violation delta for moving guest u from t1 to t2."""
    delta_score = 0.0
    delta_hard = 0

    # Pair rules incident to u
    for other, pr_idx in prob.pair_adj[u]:
        t_other = guest_table[other]
        was_same = t_other == t1
        now_same = t_other == t2
        if was_same == now_same:
            continue
        _, _, is_hard, want_together, weight = prob.pair_rules[pr_idx]
        was_sat = was_same if want_together else (not was_same)
        now_sat = now_same if want_together else (not now_same)
        if is_hard:
            if was_sat and not now_sat:
                delta_hard += 1
                delta_score -= HARD_PENALTY
            elif not was_sat and now_sat:
                delta_hard -= 1
                delta_score += HARD_PENALTY
        else:
            delta_score += weight if now_sat else -weight

    # Zone rules on u
    z1 = prob.table_zone[t1]
    z2 = prob.table_zone[t2]
    if z1 != z2:
        for zr_idx in prob.zone_adj[u]:
            _, is_hard, target_zone, weight = prob.zone_rules[zr_idx]
            was_sat = z1 == target_zone
            now_sat = z2 == target_zone
            if was_sat == now_sat:
                continue
            if is_hard:
                if was_sat and not now_sat:
                    delta_hard += 1
                    delta_score -= HARD_PENALTY
                elif not was_sat and now_sat:
                    delta_hard -= 1
                    delta_score += HARD_PENALTY
            else:
                delta_score += weight if now_sat else -weight

    # Cohesion delta
    gu = prob.guest_group[u]
    c1 = group_counts[t1].get(gu, 0)
    c2 = group_counts[t2].get(gu, 0)
    delta_score += GROUP_COHESION_BONUS * (c2 - (c1 - 1))

    su = prob.guest_side[u]
    sc1 = side_counts[t1][su]
    sc2 = side_counts[t2][su]
    delta_score += SIDE_COHESION_BONUS * (sc2 - (sc1 - 1))

    return delta_score, delta_hard


def _delta_swap(
    prob: _IndexedProblem,
    guest_table: list[int],
    group_counts: list[dict[int, int]],
    side_counts: list[list[int]],
    u: int,
    v: int,
    t1: int,
    t2: int,
) -> tuple[float, int]:
    """Compute O(degree) score and hard-violation delta for swapping u (at t1) and v (at t2)."""
    delta_score = 0.0
    delta_hard = 0

    # Pair rules incident to u (skip direct u-v edges since both remain at different tables)
    for other, pr_idx in prob.pair_adj[u]:
        if other == v:
            continue
        t_other = guest_table[other]
        was_same = t_other == t1
        now_same = t_other == t2
        if was_same == now_same:
            continue
        _, _, is_hard, want_together, weight = prob.pair_rules[pr_idx]
        was_sat = was_same if want_together else (not was_same)
        now_sat = now_same if want_together else (not now_same)
        if is_hard:
            if was_sat and not now_sat:
                delta_hard += 1
                delta_score -= HARD_PENALTY
            elif not was_sat and now_sat:
                delta_hard -= 1
                delta_score += HARD_PENALTY
        else:
            delta_score += weight if now_sat else -weight

    # Pair rules incident to v
    for other, pr_idx in prob.pair_adj[v]:
        if other == u:
            continue
        t_other = guest_table[other]
        was_same = t_other == t2
        now_same = t_other == t1
        if was_same == now_same:
            continue
        _, _, is_hard, want_together, weight = prob.pair_rules[pr_idx]
        was_sat = was_same if want_together else (not was_same)
        now_sat = now_same if want_together else (not now_same)
        if is_hard:
            if was_sat and not now_sat:
                delta_hard += 1
                delta_score -= HARD_PENALTY
            elif not was_sat and now_sat:
                delta_hard -= 1
                delta_score += HARD_PENALTY
        else:
            delta_score += weight if now_sat else -weight

    # Zone rules on u and v
    z1 = prob.table_zone[t1]
    z2 = prob.table_zone[t2]
    if z1 != z2:
        for zr_idx in prob.zone_adj[u]:
            _, is_hard, target_zone, weight = prob.zone_rules[zr_idx]
            was_sat = z1 == target_zone
            now_sat = z2 == target_zone
            if was_sat != now_sat:
                if is_hard:
                    delta_hard += 1 if was_sat else -1
                    delta_score += -HARD_PENALTY if was_sat else HARD_PENALTY
                else:
                    delta_score += weight if now_sat else -weight

        for zr_idx in prob.zone_adj[v]:
            _, is_hard, target_zone, weight = prob.zone_rules[zr_idx]
            was_sat = z2 == target_zone
            now_sat = z1 == target_zone
            if was_sat != now_sat:
                if is_hard:
                    delta_hard += 1 if was_sat else -1
                    delta_score += -HARD_PENALTY if was_sat else HARD_PENALTY
                else:
                    delta_score += weight if now_sat else -weight

    # Group cohesion delta
    gu = prob.guest_group[u]
    gv = prob.guest_group[v]
    if gu != gv:
        # u leaves t1, enters t2; v leaves t2, enters t1
        u_t1 = group_counts[t1].get(gu, 0)
        u_t2 = group_counts[t2].get(gu, 0)
        v_t1 = group_counts[t1].get(gv, 0)
        v_t2 = group_counts[t2].get(gv, 0)
        delta_score += GROUP_COHESION_BONUS * ((u_t2 - (u_t1 - 1)) + (v_t1 - (v_t2 - 1)))

    # Side cohesion delta
    su = prob.guest_side[u]
    sv = prob.guest_side[v]
    if su != sv:
        su_t1 = side_counts[t1][su]
        su_t2 = side_counts[t2][su]
        sv_t1 = side_counts[t1][sv]
        sv_t2 = side_counts[t2][sv]
        delta_score += SIDE_COHESION_BONUS * (
            (su_t2 - (su_t1 - 1)) + (sv_t1 - (sv_t2 - 1))
        )

    return delta_score, delta_hard


def _evaluate_rules(
    prob: _IndexedProblem, guest_table: list[int]
) -> tuple[list[RuleEvaluation], int, int, int, int]:
    """Evaluate all rules on the final assignment and produce human-readable explanations."""
    evaluations: list[RuleEvaluation] = []
    hard_violations = 0
    hard_total = 0
    soft_satisfied = 0
    soft_total = 0

    for rule in prob.rules:
        ia = prob.guest_idx_by_id[rule.guest_a]
        ga = prob.guests[ia]
        is_hard = rule.type in HARD_RULE_TYPES

        if rule.type in _PAIR_RULE_TYPES:
            assert rule.guest_b is not None
            ib = prob.guest_idx_by_id[rule.guest_b]
            gb = prob.guests[ib]
            ta = prob.tables[guest_table[ia]]
            tb = prob.tables[guest_table[ib]]
            same = ta.id == tb.id
            want_together = rule.type in _TOGETHER_RULE_TYPES
            satisfied = same if want_together else (not same)

            if satisfied:
                if want_together:
                    msg = f"{ga.name} and {gb.name} are seated together at {ta.label}."
                else:
                    msg = f"{ga.name} ({ta.label}) and {gb.name} ({tb.label}) are separated."
            else:
                if want_together:
                    msg = f"Violation: {ga.name} ({ta.label}) and {gb.name} ({tb.label}) were separated."
                else:
                    msg = f"Violation: {ga.name} and {gb.name} were both placed at {ta.label}."
        else:
            assert rule.target_zone is not None
            ta = prob.tables[guest_table[ia]]
            satisfied = ta.zone == rule.target_zone
            if satisfied:
                msg = f"{ga.name} is seated in the {rule.target_zone} zone ({ta.label})."
            else:
                msg = f"Violation: {ga.name} is in {ta.zone} ({ta.label}) instead of {rule.target_zone}."

        if is_hard:
            hard_total += 1
            if not satisfied:
                hard_violations += 1
        else:
            soft_total += 1
            if satisfied:
                soft_satisfied += 1

        evaluations.append(
            RuleEvaluation(
                rule_id=rule.id,
                type=rule.type,
                satisfied=satisfied,
                is_hard=is_hard,
                message=msg,
            )
        )

    return evaluations, hard_violations, hard_total, soft_satisfied, soft_total


def _build_semantic_insights(
    prob: _IndexedProblem,
    guest_table: list[int],
    evaluations: list[RuleEvaluation],
    hard_violations: int,
) -> list[str]:
    """Generate concise semantic insights about the seating arrangement."""
    insights: list[str] = []

    # 1. Rival / separation summary
    sep_evals = [e for e in evaluations if e.type in _SEPARATE_RULE_TYPES]
    if sep_evals:
        sep_ok = sum(1 for e in sep_evals if e.satisfied)
        insights.append(
            f"Separated {sep_ok}/{len(sep_evals)} rival or conflict pairs across distinct tables."
        )

    # 2. Elder proximity to Buffet Zone
    elders = [i for i, g in enumerate(prob.guests) if g.age_group == "elder"]
    if elders:
        elders_buffet = sum(
            1 for i in elders if prob.table_zone[guest_table[i]] == "buffet"
        )
        elders_quiet = sum(
            1 for i in elders if prob.table_zone[guest_table[i]] == "quiet"
        )
        insights.append(
            f"Elder placement: {elders_buffet}/{len(elders)} elders seated in the Buffet Zone "
            f"and {elders_quiet}/{len(elders)} in the Quiet Zone."
        )

    # 3. VIP placement near Mandap
    vips = [i for i, g in enumerate(prob.guests) if g.vip]
    if vips:
        vips_mandap = sum(
            1 for i in vips if prob.table_zone[guest_table[i]] == "mandap"
        )
        insights.append(
            f"VIP placement: {vips_mandap}/{len(vips)} VIP guests seated in the Mandap Zone."
        )

    # 4. Family / group cohesion rate
    group_sizes: dict[int, int] = defaultdict(int)
    for g_grp in prob.guest_group:
        group_sizes[g_grp] += 1

    table_group_counts: dict[tuple[int, int], int] = defaultdict(int)
    for i, t in enumerate(guest_table):
        table_group_counts[(t, prob.guest_group[i])] += 1

    eligible = [i for i in range(prob.n_guests) if group_sizes[prob.guest_group[i]] > 1]
    if eligible:
        cohesive = sum(
            1
            for i in eligible
            if table_group_counts[(guest_table[i], prob.guest_group[i])] >= 2
        )
        rate = (cohesive / len(eligible)) * 100.0
        insights.append(
            f"Family cohesion rate: {rate:.1f}% ({cohesive}/{len(eligible)} multi-member group guests "
            f"seated with at least one family/circle member)."
        )

    # 5. Hard violation note if infeasible
    if hard_violations > 0:
        failed_ids = [e.rule_id for e in evaluations if e.is_hard and not e.satisfied]
        preview = ", ".join(failed_ids[:5])
        suffix = f" (+{len(failed_ids) - 5} more)" if len(failed_ids) > 5 else ""
        insights.append(
            f"Hard constraint conflicts detected ({hard_violations} violated: {preview}{suffix})."
        )

    return insights


def solve_seating(request: SolveRequest) -> SolveResponse:
    """Solve the wedding seating problem using greedy initialization + O(1) incremental SA."""
    start_time = time.perf_counter()
    budget_sec = request.time_budget_ms / 1000.0
    deadline = start_time + budget_sec
    rng = random.Random(request.seed)

    prob = _IndexedProblem(request)

    # Trivial single-table case
    if prob.n_tables == 1:
        best_assignment = [0] * prob.n_guests
        best_score, _, _, _, _ = _compute_full_state(prob, best_assignment)
        total_iterations = 0
        restarts = 1
    else:
        best_assignment = _greedy_initialize(prob, rng, randomize=False)
        best_score, best_hard, occ, group_counts, side_counts = _compute_full_state(
            prob, best_assignment
        )

        # Multi-restart adaptive Simulated Annealing
        total_iterations = 0
        restarts = 0

        # Multi-restart adaptive Simulated Annealing
        while time.perf_counter() < deadline:
            restarts += 1
            if restarts == 1:
                cur_assign = list(best_assignment)
                cur_score = best_score
                cur_hard = best_hard
            else:
                cur_assign = _greedy_initialize(prob, rng, randomize=True)
                cur_score, cur_hard, occ, group_counts, side_counts = _compute_full_state(
                    prob, cur_assign
                )

            # Adaptive temperature schedule per restart
            t_start = 400.0 if cur_hard > 0 else 25.0
            t_end = 0.05
            restart_budget = min(
                max(0.15, budget_sec * 0.35),
                max(0.01, deadline - time.perf_counter()),
            )
            restart_start = time.perf_counter()
            restart_end = restart_start + restart_budget

            # Precompute guest list for fast random sampling
            n_g = prob.n_guests
            n_t = prob.n_tables
            temp = t_start

            while True:
                if (total_iterations & 511) == 0:
                    now = time.perf_counter()
                    if now >= deadline or now >= restart_end:
                        break
                    frac = (now - restart_start) / restart_budget
                    if frac < 0.0:
                        frac = 0.0
                    elif frac > 1.0:
                        frac = 1.0
                    temp = t_start * ((t_end / t_start) ** frac)

                total_iterations += 1

                # 65% swap, 35% relocate (or 100% swap if all tables are full)
                if rng.random() < 0.65:
                    u = rng.randrange(n_g)
                    v = rng.randrange(n_g)
                    if u == v:
                        continue
                    t1 = cur_assign[u]
                    t2 = cur_assign[v]
                    if t1 == t2:
                        continue

                    d_score, d_hard = _delta_swap(
                        prob, cur_assign, group_counts, side_counts, u, v, t1, t2
                    )
                    if d_score >= 0.0 or rng.random() < math.exp(d_score / max(temp, 1e-9)):
                        # Apply swap
                        cur_assign[u] = t2
                        cur_assign[v] = t1
                        gu, gv = prob.guest_group[u], prob.guest_group[v]
                        if gu != gv:
                            group_counts[t1][gu] -= 1
                            group_counts[t2][gu] += 1
                            group_counts[t2][gv] -= 1
                            group_counts[t1][gv] += 1
                        su, sv = prob.guest_side[u], prob.guest_side[v]
                        if su != sv:
                            side_counts[t1][su] -= 1
                            side_counts[t2][su] += 1
                            side_counts[t2][sv] -= 1
                            side_counts[t1][sv] += 1
                        cur_score += d_score
                        cur_hard += d_hard

                        if (cur_hard < best_hard) or (
                            cur_hard == best_hard and cur_score > best_score
                        ):
                            best_hard = cur_hard
                            best_score = cur_score
                            best_assignment = list(cur_assign)
                else:
                    u = rng.randrange(n_g)
                    t1 = cur_assign[u]
                    t2 = rng.randrange(n_t)
                    if t1 == t2 or occ[t2] >= prob.table_cap[t2]:
                        continue

                    d_score, d_hard = _delta_relocate(
                        prob, cur_assign, group_counts, side_counts, u, t1, t2
                    )
                    if d_score >= 0.0 or rng.random() < math.exp(d_score / max(temp, 1e-9)):
                        # Apply relocate
                        cur_assign[u] = t2
                        occ[t1] -= 1
                        occ[t2] += 1
                        gu = prob.guest_group[u]
                        group_counts[t1][gu] -= 1
                        group_counts[t2][gu] += 1
                        su = prob.guest_side[u]
                        side_counts[t1][su] -= 1
                        side_counts[t2][su] += 1
                        cur_score += d_score
                        cur_hard += d_hard

                        if (cur_hard < best_hard) or (
                            cur_hard == best_hard and cur_score > best_score
                        ):
                            best_hard = cur_hard
                            best_score = cur_score
                            best_assignment = list(cur_assign)

            # Recompute exact state at end of restart to prevent any floating-point drift
            best_score, best_hard, _, _, _ = _compute_full_state(prob, best_assignment)
            # If we have 0 hard violations and all soft rules are satisfied with decent iterations,
            # we can still do one more quick polish or stop if max_soft == 0 and best_hard == 0.
            if best_hard == 0 and prob.n_rules == 0 and restarts >= 1:
                break

    # Build final response from exact evaluation of best_assignment
    best_score, _, _, _, _ = _compute_full_state(prob, best_assignment)
    evaluations, hard_violations, hard_total, soft_satisfied, soft_total = _evaluate_rules(
        prob, best_assignment
    )

    tables_buckets: list[list[Guest]] = [[] for _ in range(prob.n_tables)]
    for i, t_idx in enumerate(best_assignment):
        tables_buckets[t_idx].append(prob.guests[i])

    assignments: list[TableAssignment] = []
    for t_idx, table in enumerate(prob.tables):
        seated = tables_buckets[t_idx]
        occ_cnt = len(seated)
        util = round((occ_cnt / table.capacity) * 100.0, 2)
        assignments.append(
            TableAssignment(
                table=table,
                guests=seated,
                occupancy=occ_cnt,
                utilization_pct=util,
            )
        )

    soft_pct = (
        round((soft_satisfied / soft_total) * 100.0, 2) if soft_total > 0 else 100.0
    )
    elapsed_ms = round((time.perf_counter() - start_time) * 1000.0, 2)

    if hard_violations > 0:
        status: SolveStatus = "infeasible_hard"
    elif soft_satisfied == soft_total:
        status = "optimal"
    else:
        status = "feasible"

    insights = _build_semantic_insights(prob, best_assignment, evaluations, hard_violations)

    return SolveResponse(
        status=status,
        assignments=assignments,
        metrics=SolveMetrics(
            hard_violations=hard_violations,
            hard_total=hard_total,
            soft_satisfied=soft_satisfied,
            soft_total=soft_total,
            soft_satisfaction_pct=soft_pct,
            total_score=round(best_score, 2),
            elapsed_ms=elapsed_ms,
            iterations=total_iterations,
            restarts=restarts,
        ),
        rule_evaluations=evaluations,
        semantic_insights=insights,
    )
