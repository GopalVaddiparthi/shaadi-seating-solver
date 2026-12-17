"""Realistic demo and 400-guest stress-test presets for Shaadi Seating Solver."""

from __future__ import annotations

import random

from .models import (
    AgeGroup,
    ConstraintRule,
    Guest,
    Side,
    SolveRequest,
    TableConfig,
    TableZone,
)


def build_demo_preset(seed: int | None = 42) -> SolveRequest:
    """Build a realistic 32-guest Indian wedding dataset across 4 zones and 12 rules."""
    guests = [
        # Bride's immediate & extended family (14)
        Guest(id="G01", name="Aarav Sharma", side="bride", group="Sharma Immediate", age_group="adult", vip=True, notes="Bride's brother"),
        Guest(id="G02", name="Meera Sharma", side="bride", group="Sharma Immediate", age_group="adult", vip=True, notes="Sister-in-law"),
        Guest(id="G03", name="Dadi Kamala Sharma", side="bride", group="Sharma Elders", age_group="elder", vip=True, dietary="Jain"),
        Guest(id="G04", name="Nana Harish Verma", side="bride", group="Verma Elders", age_group="elder", vip=False, dietary="Low-sodium"),
        Guest(id="G05", name="Nani Shanti Verma", side="bride", group="Verma Elders", age_group="elder", vip=False, dietary="Low-sodium"),
        Guest(id="G06", name="Chacha Rajesh Sharma", side="bride", group="Sharma Uncles", age_group="adult", vip=False),
        Guest(id="G07", name="Chachi Sunita Sharma", side="bride", group="Sharma Uncles", age_group="adult", vip=False),
        Guest(id="G08", name="Bua Kavita Malhotra", side="bride", group="Malhotra Clan", age_group="adult", vip=False, notes="Rival with Fufaji's cousin"),
        Guest(id="G09", name="Fufaji Vikram Malhotra", side="bride", group="Malhotra Clan", age_group="adult", vip=False),
        Guest(id="G10", name="Riya Sharma", side="bride", group="Bride Cousins", age_group="youth", vip=False),
        Guest(id="G11", name="Kabir Sharma", side="bride", group="Bride Cousins", age_group="youth", vip=False),
        Guest(id="G12", name="Ananya Verma", side="bride", group="Bride Cousins", age_group="youth", vip=False, dietary="Vegan"),
        Guest(id="G13", name="Diya Malhotra", side="bride", group="Bride Kids", age_group="child", vip=False),
        Guest(id="G14", name="Vihaan Sharma", side="bride", group="Bride Kids", age_group="child", vip=False),

        # Groom's immediate & extended family (12)
        Guest(id="G15", name="Rohan Kapoor", side="groom", group="Kapoor Immediate", age_group="adult", vip=True, notes="Groom's brother"),
        Guest(id="G16", name="Nisha Kapoor", side="groom", group="Kapoor Immediate", age_group="adult", vip=True),
        Guest(id="G17", name="Dada Mohan Kapoor", side="groom", group="Kapoor Elders", age_group="elder", vip=True, dietary="Vegetarian"),
        Guest(id="G18", name="Dadi Savitri Kapoor", side="groom", group="Kapoor Elders", age_group="elder", vip=True, dietary="Vegetarian"),
        Guest(id="G19", name="Mama Suresh Khanna", side="groom", group="Khanna Clan", age_group="adult", vip=False),
        Guest(id="G20", name="Mami Priya Khanna", side="groom", group="Khanna Clan", age_group="adult", vip=False),
        Guest(id="G21", name="Tauji Ashok Kapoor", side="groom", group="Kapoor Uncles", age_group="elder", vip=False),
        Guest(id="G22", name="Taiji Geeta Kapoor", side="groom", group="Kapoor Uncles", age_group="elder", vip=False),
        Guest(id="G23", name="Arjun Kapoor", side="groom", group="Groom Cousins", age_group="youth", vip=False),
        Guest(id="G24", name="Siddharth Khanna", side="groom", group="Groom Cousins", age_group="youth", vip=False),
        Guest(id="G25", name="Tara Kapoor", side="groom", group="Groom Cousins", age_group="youth", vip=False),
        Guest(id="G26", name="Aryan Khanna", side="groom", group="Groom Kids", age_group="child", vip=False),

        # Mutual friends & colleagues (6)
        Guest(id="G27", name="Dev Patel", side="mutual", group="College Crew", age_group="youth", vip=False),
        Guest(id="G28", name="Zoya Khan", side="mutual", group="College Crew", age_group="youth", vip=False, dietary="Halal"),
        Guest(id="G29", name="Ishaan Nair", side="mutual", group="College Crew", age_group="youth", vip=False),
        Guest(id="G30", name="Dr. Sanjay Mehta", side="mutual", group="Family Friends", age_group="elder", vip=True),
        Guest(id="G31", name="Mrs. Alka Mehta", side="mutual", group="Family Friends", age_group="elder", vip=False),
        Guest(id="G32", name="Neha Joshi", side="mutual", group="Work Friends", age_group="adult", vip=False, dietary="Gluten-free"),
    ]

    tables = [
        TableConfig(id="T1", label="Mandap Royal 1", capacity=8, zone="mandap", x=28.0, y=18.0),
        TableConfig(id="T2", label="Mandap Royal 2", capacity=8, zone="mandap", x=72.0, y=18.0),
        TableConfig(id="T3", label="Buffet Courtyard", capacity=8, zone="buffet", x=78.0, y=62.0),
        TableConfig(id="T4", label="Sangeet Central", capacity=8, zone="general", x=35.0, y=55.0),
        TableConfig(id="T5", label="Lotus Quiet Lounge", capacity=8, zone="quiet", x=35.0, y=85.0),
    ]

    rules = [
        # Hard constraints (6)
        ConstraintRule(
            id="R01",
            type="MUST_SIT_TOGETHER",
            guest_a="G01",
            guest_b="G02",
            reason="Married couple (Aarav & Meera)",
        ),
        ConstraintRule(
            id="R02",
            type="MUST_SIT_TOGETHER",
            guest_a="G04",
            guest_b="G05",
            reason="Nana & Nani must sit together",
        ),
        ConstraintRule(
            id="R03",
            type="MUST_SIT_TOGETHER",
            guest_a="G17",
            guest_b="G18",
            reason="Dada & Dadi Kapoor must sit together",
        ),
        ConstraintRule(
            id="R04",
            type="MUST_SEPARATE",
            guest_a="G08",
            guest_b="G19",
            reason="Old family feud between Bua Kavita and Mama Suresh",
        ),
        ConstraintRule(
            id="R05",
            type="MUST_BE_IN_ZONE",
            guest_a="G03",
            target_zone="mandap",
            reason="Dadi Kamala is VIP and wants Mandap view",
        ),
        ConstraintRule(
            id="R06",
            type="MUST_BE_IN_ZONE",
            guest_a="G04",
            target_zone="buffet",
            reason="Nana Harish needs easy access to Buffet",
        ),
        # Soft preferences (6)
        ConstraintRule(
            id="R07",
            type="PREFER_ZONE",
            guest_a="G15",
            target_zone="mandap",
            weight=15.0,
            reason="Groom's brother prefers Mandap proximity",
        ),
        ConstraintRule(
            id="R08",
            type="PREFER_ZONE",
            guest_a="G30",
            target_zone="quiet",
            weight=12.0,
            reason="Dr. Mehta prefers Quiet Lounge",
        ),
        ConstraintRule(
            id="R09",
            type="PREFER_TOGETHER",
            guest_a="G27",
            guest_b="G28",
            weight=14.0,
            reason="College friends Dev & Zoya",
        ),
        ConstraintRule(
            id="R10",
            type="PREFER_TOGETHER",
            guest_a="G28",
            guest_b="G29",
            weight=14.0,
            reason="College friends Zoya & Ishaan",
        ),
        ConstraintRule(
            id="R11",
            type="PREFER_SEPARATE",
            guest_a="G06",
            guest_b="G21",
            weight=10.0,
            reason="Avoid political debates between uncles",
        ),
        ConstraintRule(
            id="R12",
            type="PREFER_ZONE",
            guest_a="G21",
            target_zone="buffet",
            weight=10.0,
            reason="Elder uncle prefers Buffet proximity",
        ),
    ]

    return SolveRequest(
        guests=guests,
        tables=tables,
        seats_per_table=8,
        rules=rules,
        time_budget_ms=1500,
        seed=seed,
    )


def build_stress_400_preset(seed: int = 42) -> SolveRequest:
    """Build a deterministic 400-guest, 50-table, 65-rule stress-test dataset."""
    rng = random.Random(seed)

    first_names = [
        "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Ayaan",
        "Ananya", "Diya", "Saanvi", "Aadhya", "Kiara", "Myra", "Pari", "Riya",
        "Rohan", "Kabir", "Ishaan", "Dev", "Neha", "Priya", "Meera", "Kavita",
        "Rajesh", "Suresh", "Mohan", "Harish", "Sunita", "Geeta", "Alka", "Nisha",
    ]
    last_names = [
        "Sharma", "Kapoor", "Verma", "Khanna", "Malhotra", "Patel", "Nair", "Joshi",
        "Mehta", "Gupta", "Bhatia", "Agarwal", "Singhania", "Chopra", "Iyer", "Rao",
    ]
    dietary_opts: list[str | None] = [None, None, None, "Vegetarian", "Jain", "Vegan", "Gluten-free"]

    guests: list[Guest] = []
    for i in range(400):
        idx = i + 1
        side: Side = "bride" if i < 180 else ("groom" if i < 360 else "mutual")
        group = f"{side.title()}_Family_{(i % 40) + 1:02d}"
        if i % 10 == 0:
            age: AgeGroup = "elder"
        elif i % 10 in (1, 2):
            age = "youth"
        elif i % 20 == 19:
            age = "child"
        else:
            age = "adult"
        vip = i % 25 == 0
        name = f"{first_names[i % len(first_names)]} {last_names[(i // len(first_names)) % len(last_names)]} {idx}"
        guests.append(
            Guest(
                id=f"G{idx:03d}",
                name=name,
                side=side,
                group=group,
                age_group=age,
                vip=vip,
                dietary=rng.choice(dietary_opts),
            )
        )

    # 50 tables of capacity 8 = 400 seats across 4 zones
    zone_counts: list[tuple[TableZone, int]] = [
        ("mandap", 12),
        ("buffet", 12),
        ("general", 16),
        ("quiet", 10),
    ]
    zone_boxes: dict[TableZone, tuple[float, float, float, float]] = {
        "mandap": (12.0, 88.0, 8.0, 30.0),
        "buffet": (58.0, 92.0, 40.0, 88.0),
        "general": (10.0, 52.0, 38.0, 70.0),
        "quiet": (10.0, 52.0, 76.0, 94.0),
    }

    tables: list[TableConfig] = []
    t_num = 1
    for zone, count in zone_counts:
        x_min, x_max, y_min, y_max = zone_boxes[zone]
        cols = 4
        rows = max(1, (count + cols - 1) // cols)
        for j in range(count):
            r, c = divmod(j, cols)
            x = x_min + (x_max - x_min) * (c / max(1, cols - 1))
            y = y_min + (y_max - y_min) * (r / max(1, rows - 1))
            tables.append(
                TableConfig(
                    id=f"T{t_num:02d}",
                    label=f"Table {t_num} ({zone.title()})",
                    capacity=8,
                    zone=zone,
                    x=round(x, 2),
                    y=round(y, 2),
                )
            )
            t_num += 1

    rules: list[ConstraintRule] = []
    r_num = 1

    # 15 disjoint MUST_SIT_TOGETHER rules (guests 0..29)
    for k in range(15):
        a = guests[2 * k].id
        b = guests[2 * k + 1].id
        rules.append(
            ConstraintRule(
                id=f"R{r_num:02d}",
                type="MUST_SIT_TOGETHER",
                guest_a=a,
                guest_b=b,
                reason="Couple / nuclear family pair",
            )
        )
        r_num += 1

    # 15 disjoint MUST_SEPARATE rules (guests 30..59)
    for k in range(15):
        a = guests[30 + 2 * k].id
        b = guests[30 + 2 * k + 1].id
        rules.append(
            ConstraintRule(
                id=f"R{r_num:02d}",
                type="MUST_SEPARATE",
                guest_a=a,
                guest_b=b,
                reason="Rival / conflict pair",
            )
        )
        r_num += 1

    # 10 MUST_BE_IN_ZONE rules (5 elders in buffet, 5 VIPs in mandap, guests 60..69)
    for k in range(5):
        rules.append(
            ConstraintRule(
                id=f"R{r_num:02d}",
                type="MUST_BE_IN_ZONE",
                guest_a=guests[60 + k].id,
                target_zone="buffet",
                reason="Elder requires Buffet Zone",
            )
        )
        r_num += 1
    for k in range(5):
        rules.append(
            ConstraintRule(
                id=f"R{r_num:02d}",
                type="MUST_BE_IN_ZONE",
                guest_a=guests[65 + k].id,
                target_zone="mandap",
                reason="VIP requires Mandap Zone",
            )
        )
        r_num += 1

    # 10 PREFER_TOGETHER rules (guests 80..99)
    for k in range(10):
        rules.append(
            ConstraintRule(
                id=f"R{r_num:02d}",
                type="PREFER_TOGETHER",
                guest_a=guests[80 + 2 * k].id,
                guest_b=guests[80 + 2 * k + 1].id,
                weight=12.0,
                reason="Friends prefer same table",
            )
        )
        r_num += 1

    # 8 PREFER_SEPARATE rules (guests 100..115)
    for k in range(8):
        rules.append(
            ConstraintRule(
                id=f"R{r_num:02d}",
                type="PREFER_SEPARATE",
                guest_a=guests[100 + 2 * k].id,
                guest_b=guests[100 + 2 * k + 1].id,
                weight=10.0,
                reason="Mildly prefer separation",
            )
        )
        r_num += 1

    # 7 PREFER_ZONE rules (guests 120..126)
    pref_zones: list[TableZone] = ["quiet", "buffet", "mandap", "general", "quiet", "buffet", "mandap"]
    for k, z in enumerate(pref_zones):
        rules.append(
            ConstraintRule(
                id=f"R{r_num:02d}",
                type="PREFER_ZONE",
                guest_a=guests[120 + k].id,
                target_zone=z,
                weight=8.0,
                reason=f"Prefers {z} zone",
            )
        )
        r_num += 1

    assert len(rules) == 65

    return SolveRequest(
        guests=guests,
        tables=tables,
        seats_per_table=8,
        rules=rules,
        time_budget_ms=2500,
        seed=seed,
    )
