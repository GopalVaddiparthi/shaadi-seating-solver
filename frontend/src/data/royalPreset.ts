import type { ConstraintRule, Guest, Table, ZoneType } from "../types/solver";

const BRIDE_FIRST_NAMES = [
  "Ananya", "Diya", "Isha", "Kavya", "Meera", "Nandini", "Priya", "Rhea",
  "Sanya", "Tara", "Aadhya", "Bhavna", "Charu", "Devika", "Esha", "Gauri",
  "Hina", "Jhanvi", "Kritika", "Lavanya", "Mira", "Nisha", "Ojasvi", "Pooja",
];

const GROOM_FIRST_NAMES = [
  "Aarav", "Vivaan", "Aditya", "Rohan", "Kabir", "Arjun", "Siddharth", "Vikram",
  "Karan", "Nikhil", "Pranav", "Rahul", "Dev", "Ishaan", "Kunal", "Manav",
  "Naman", "Om", "Parth", "Rajesh", "Samar", "Tanmay", "Uday", "Varun",
];

const LAST_NAMES = [
  "Sharma", "Verma", "Kapoor", "Malhotra", "Mehta", "Patel", "Agarwal", "Singhania",
  "Khanna", "Bhatia", "Joshi", "Rao", "Nair", "Iyer", "Chatterjee", "Desai",
];

const DIETARY_OPTIONS = ["Vegetarian", "Jain", "Vegan", "Gluten-Free", null, null, null];

export interface RoyalPreset {
  guests: Guest[];
  tables: Table[];
  constraints: ConstraintRule[];
}

export function buildDefaultTables(): Table[] {
  const zonePlan: { zone: ZoneType; count: number; prefix: string }[] = [
    { zone: "mandap_front", count: 8, prefix: "Mandap Front" },
    { zone: "bride_pavilion", count: 8, prefix: "Bride Pavilion" },
    { zone: "groom_pavilion", count: 8, prefix: "Groom Pavilion" },
    { zone: "buffet_zone", count: 8, prefix: "Buffet Zone" },
    { zone: "garden_lounge", count: 8, prefix: "Garden Lounge" },
  ];

  const tables: Table[] = [];
  let tNum = 1;
  for (const plan of zonePlan) {
    for (let k = 1; k <= plan.count; k++) {
      tables.push({
        id: `T${String(tNum).padStart(2, "0")}`,
        name: `${plan.prefix} ${k}`,
        capacity: 10,
        zone: plan.zone,
      });
      tNum += 1;
    }
  }
  return tables;
}

export function buildRoyalWeddingPreset(): RoyalPreset {
  const guests: Guest[] = [];
  const familyGroups = [
    "Sharma Parivar",
    "Kapoor Clan",
    "Verma Parivar",
    "Malhotra Family",
    "Delhi Cousins",
    "Mumbai Friends",
    "IIT Alumni",
    "NRI Relatives",
    "Sangeet Squad",
    "Corporate VIPs",
  ];

  for (let i = 0; i < 400; i++) {
    const id = `G${String(i + 1).padStart(3, "0")}`;
    const side = i < 185 ? "bride" : i < 370 ? "groom" : "both";
    const firstPool = side === "bride" ? BRIDE_FIRST_NAMES : GROOM_FIRST_NAMES;
    const first = firstPool[i % firstPool.length];
    const last = LAST_NAMES[(i * 7) % LAST_NAMES.length];
    const group = familyGroups[Math.floor(i / 40) % familyGroups.length];
    const vip = i < 24 || (i >= 185 && i < 201);
    const dietary = DIETARY_OPTIONS[i % DIETARY_OPTIONS.length];

    guests.push({
      id,
      name: `${first} ${last}`,
      side,
      group,
      relation: vip ? "Grandparent" : i % 5 === 0 ? "Cousin" : "Family Guest",
      role: vip ? "Grandparent" : i % 5 === 0 ? "Cousin" : "Family Guest",
      vip,
      dietary,
      special_note: vip && i >= 12 && i < 20 ? "Near Buffet" : "",
      notes: vip && i >= 12 && i < 20 ? "Wheelchair & Near Buffet" : vip ? "VIP Elder / Immediate Family" : "",
      fixed_table_id: i < 4 ? "T01" : null,
    });
  }

  const tables = buildDefaultTables();

  const constraints: ConstraintRule[] = [];

  // 30 hard grudges (must_separate)
  for (let idx = 0; idx < 30; idx++) {
    const a = idx * 2 + 10;
    const b = a + 1;
    constraints.push({
      id: `SEP_${String(idx + 1).padStart(2, "0")}`,
      type: "must_separate",
      guest_a: guests[a].id,
      guest_b: guests[b].id,
      weight: 100.0,
      reason: idx % 2 === 0 ? "Old property dispute" : "In-law rivalry",
    });
  }

  // 40 couples / close pairs (must_sit_together)
  for (let idx = 0; idx < 40; idx++) {
    const a = 100 + idx * 2;
    const b = a + 1;
    constraints.push({
      id: `TOG_${String(idx + 1).padStart(2, "0")}`,
      type: "must_sit_together",
      guest_a: guests[a].id,
      guest_b: guests[b].id,
      weight: 100.0,
      reason: "Married couple",
    });
  }

  // 15 soft prefer_together rules
  for (let idx = 0; idx < 15; idx++) {
    const a = 220 + idx * 3;
    const b = a + 2;
    constraints.push({
      id: `PREF_${String(idx + 1).padStart(2, "0")}`,
      type: "prefer_together",
      guest_a: guests[a].id,
      guest_b: guests[b].id,
      weight: 15.0,
      reason: "College friends reunion",
    });
  }

  // 10 zone_preference rules
  for (let idx = 0; idx < 10; idx++) {
    const gIdx = idx < 5 ? idx + 4 : 260 + idx;
    const targetZone: ZoneType = idx < 5 ? "mandap_front" : "buffet_zone";
    constraints.push({
      id: `ZONE_${String(idx + 1).padStart(2, "0")}`,
      type: "zone_preference",
      guest_a: guests[gIdx].id,
      target_zone: targetZone,
      weight: 20.0,
      reason: idx < 5 ? "Elder wants clear mandap view" : "Near DJ & dance floor",
    });
  }

  return { guests, tables, constraints };
}
