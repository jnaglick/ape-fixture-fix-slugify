import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const LEVELS = ["associate", "consultant", "senior", "principal", "partner"];
const LEVEL_COST = { associate: 52, consultant: 68, senior: 95, principal: 128, partner: 165 };
const LEVEL_RATE = { associate: 145, consultant: 185, senior: 245, principal: 320, partner: 410 };

const CLIENT_NAMES = [
  ["Northwind Logistics", "transportation"],
  ["Calder Health Group", "healthcare"],
  ["Brightmoor Financial", "financial services"],
  ["Ardent Manufacturing", "industrial"],
  ["Halcyon Retail Partners", "retail"],
  ["Solstice Energy", "energy"],
  ["Vantage Media Holdings", "media"],
  ["Pinehurst Insurance", "insurance"],
  ["Marisol Foods", "consumer goods"],
  ["Ironvale Mining", "industrial"],
  ["Corvus Telecom", "telecommunications"],
  ["Lakeshore Education", "education"],
];

const FIRST = ["Amara","Beatriz","Caleb","Dagny","Elias","Farida","Gideon","Hana","Ivo","Junko","Kwame","Lucia","Mateo","Nadia","Omar","Priya","Quentin","Rosa","Soren","Tamsin","Ulrik","Vera","Wren","Xiomara","Yusuf","Zaina","Anders","Bianca","Cormac","Delphine"];
const LAST = ["Achebe","Bergstrom","Castellanos","Delacroix","Espinoza","Fontaine","Gallagher","Haverford","Ibarra","Jankowski","Kowalczyk","Lindqvist","Moreau","Nakamura","Okonkwo","Petrov","Quintero","Rasmussen","Sandoval","Thorne","Ueda","Valdez","Whitlock","Xavier","Yamada","Zielinski","Ashford","Brennan","Cheung","Dupont"];

const PROJECT_WORDS = ["Atlas","Beacon","Cinder","Dovetail","Ember","Foundry","Granite","Harbor","Ingot","Juniper","Keystone","Lantern","Meridian","Nimbus","Orchard","Pivot","Quarry","Ridgeline","Summit","Tideway","Umbra","Verdant","Wayfarer","Yardarm","Zephyr","Bramble","Cascade","Driftwood","Eastgate","Flint"];

function lcg(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const at = (text) => Date.parse(`${text}T00:00:00Z`);

function mondays(from, to) {
  const out = [];
  for (let ms = at(from); ms <= at(to); ms += 7 * DAY) out.push(iso(ms));
  return out;
}

const WEEKS = mondays("2026-01-05", "2026-09-28");
const Q2_FROM = "2026-04-01";
const Q2_TO = "2026-06-30";

function build(seed) {
  const rnd = lcg(seed);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const between = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));

  const clients = CLIENT_NAMES.map(([client_name, industry], i) => ({
    client_id: `CL-${String(i + 1).padStart(3, "0")}`,
    client_name,
    industry,
  }));

  const consultants = [];
  const usedNames = new Set();
  for (let i = 0; i < 60; i += 1) {
    let full_name = "";
    do {
      full_name = `${pick(FIRST)} ${pick(LAST)}`;
    } while (usedNames.has(full_name));
    usedNames.add(full_name);
    const level = LEVELS[Math.min(4, Math.floor(rnd() * rnd() * 5 + rnd() * 1.2))];
    const started = at("2019-01-07") + between(0, 2100) * DAY;
    const leftEarly = rnd() < 0.12;
    consultants.push({
      consultant_id: `CN-${String(i + 1).padStart(3, "0")}`,
      full_name,
      level,
      hourly_cost_usd: LEVEL_COST[level] + between(-7, 7),
      started_on: iso(started),
      left_on: leftEarly ? iso(at("2026-02-02") + between(0, 200) * DAY) : "",
    });
  }

  const projects = [];
  const rates = [];
  const usedProjectNames = new Set();
  for (let i = 0; i < 30; i += 1) {
    let word = "";
    do {
      word = pick(PROJECT_WORDS);
    } while (usedProjectNames.has(word));
    usedProjectNames.add(word);
    const client = pick(clients);
    const project_id = `PR-${String(i + 1).padStart(3, "0")}`;
    const started = at("2025-09-01") + between(0, 240) * DAY;
    const ended = rnd() < 0.35 ? iso(started + between(220, 420) * DAY) : "";
    projects.push({
      project_id,
      client_id: client.client_id,
      project_name: `Project ${word}`,
      billing_type: rnd() < 0.6 ? "time_and_materials" : "fixed_fee",
      started_on: iso(started),
      ended_on: ended,
    });
    const factor = 0.85 + rnd() * 0.4;
    for (const level of LEVELS) {
      rates.push({
        project_id,
        level,
        hourly_rate_usd: Math.round(LEVEL_RATE[level] * factor),
      });
    }
  }

  const assignments = [];
  const pairs = new Set();
  for (let i = 0; i < 260; i += 1) {
    const project = pick(projects);
    const consultant = pick(consultants);
    const pair = `${project.project_id}|${consultant.consultant_id}`;
    if (pairs.has(pair)) continue;
    const lo = Math.max(at(project.started_on), at("2026-01-05"));
    const hi = project.ended_on ? at(project.ended_on) : at("2026-09-28");
    if (hi - lo < 40 * DAY) continue;
    const startMs = lo + between(0, Math.floor((hi - lo) / DAY) - 35) * DAY;
    const endMs = Math.min(hi, startMs + between(56, 240) * DAY);
    pairs.add(pair);
    assignments.push({
      assignment_id: `AS-${String(assignments.length + 1).padStart(4, "0")}`,
      project_id: project.project_id,
      consultant_id: consultant.consultant_id,
      allocation_pct: pick([25, 50, 75, 100]),
      started_on: iso(startMs),
      ended_on: iso(endMs),
    });
  }

  const timesheets = [];
  const byId = new Map(consultants.map((c) => [c.consultant_id, c]));
  for (const assignment of assignments) {
    const { left_on } = byId.get(assignment.consultant_id);
    for (const week of WEEKS) {
      if (week < assignment.started_on || week > assignment.ended_on) continue;
      if (left_on && week > left_on) continue;
      if (rnd() < 0.08) continue;
      const target = (assignment.allocation_pct / 100) * 40;
      const hours = Math.max(1, Math.round((target * (0.7 + rnd() * 0.55)) * 4) / 4);
      const roll = rnd();
      const status = roll < 0.82 ? "approved" : roll < 0.93 ? "pending" : "rejected";
      timesheets.push({
        timesheet_id: `TS-${String(timesheets.length + 1).padStart(5, "0")}`,
        assignment_id: assignment.assignment_id,
        week_starting: week,
        hours: hours.toFixed(2),
        status,
      });
    }
  }

  return { clients, consultants, projects, rates, assignments, timesheets };
}

export function margins(data, opts = {}) {
  const client = new Map(data.clients.map((c) => [c.client_id, c]));
  const project = new Map(data.projects.map((p) => [p.project_id, p]));
  const consultant = new Map(data.consultants.map((c) => [c.consultant_id, c]));
  const assignment = new Map(data.assignments.map((a) => [a.assignment_id, a]));
  const rate = new Map(data.rates.map((r) => [`${r.project_id}|${r.level}`, Number(r.hourly_rate_usd)]));

  const totals = new Map();
  for (const sheet of data.timesheets) {
    if (!opts.ignoreStatus && sheet.status !== "approved") continue;
    if (!opts.ignoreDates && (sheet.week_starting < Q2_FROM || sheet.week_starting > Q2_TO)) continue;
    const a = assignment.get(sheet.assignment_id);
    const p = project.get(a.project_id);
    if (!opts.ignoreBilling && p.billing_type !== "time_and_materials") continue;
    const c = consultant.get(a.consultant_id);
    if (opts.onlyActive && c.left_on && sheet.week_starting > c.left_on) continue;
    const bill = rate.get(`${p.project_id}|${c.level}`);
    const name = client.get(p.client_id).client_name;
    const margin = Number(sheet.hours) * (bill - c.hourly_cost_usd);
    totals.set(name, (totals.get(name) ?? 0) + margin);
  }
  return [...totals.entries()].sort((a, b) => b[1] - a[1]);
}

function report(seed) {
  const data = build(seed);
  const truth = margins(data);
  const noBilling = margins(data, { ignoreBilling: true });
  const noStatus = margins(data, { ignoreStatus: true });
  const noDates = margins(data, { ignoreDates: true });
  const active = margins(data, { onlyActive: true });
  const gap = (truth[0][1] - truth[1][1]) / truth[0][1];
  return {
    seed,
    data,
    winner: truth[0][0],
    amount: truth[0][1],
    gap,
    trapsBite:
      gap > 0.08 &&
      noBilling[0][0] !== truth[0][0] &&
      noStatus[0][0] !== truth[0][0] &&
      noDates[0][0] !== truth[0][0],
    truth,
    noBilling,
    noStatus,
    noDates,
    leftOnIsInert: active.length === truth.length && active.every(([n, v], i) => n === truth[i][0] && Math.abs(v - truth[i][1]) < 1e-9),
  };
}

const SEED = 81;

function describe(r) {
  console.log(
    `seed ${r.seed}: winner=${r.winner} amount=${r.amount.toFixed(2)} gap=${(r.gap * 100).toFixed(1)}% rows=${r.data.timesheets.length}`,
  );
  console.log(`   top 3           ${r.truth.slice(0, 3).map(([n, v]) => `${n}=${v.toFixed(0)}`).join("  ")}`);
  console.log(`   if no billing   ${r.noBilling.slice(0, 2).map(([n, v]) => `${n}=${v.toFixed(0)}`).join("  ")}`);
  console.log(`   if no status    ${r.noStatus.slice(0, 2).map(([n, v]) => `${n}=${v.toFixed(0)}`).join("  ")}`);
  console.log(`   if no dates     ${r.noDates.slice(0, 2).map(([n, v]) => `${n}=${v.toFixed(0)}`).join("  ")}`);
  console.log(`   left_on inert   ${r.leftOnIsInert}`);
}

/**
 * Every distractor in the dataset has to change the answer, or it is not measuring
 * anything: skipping the billing-type, status, or date filter must each crown a
 * different client, and left_on must be provably irrelevant. Seeds that miss are
 * discarded, which is why SEED is a found constant rather than a chosen one.
 */
if (process.argv.includes("--search")) {
  const found = [];
  for (let seed = 1; seed <= 4000 && found.length < 3; seed += 1) {
    const r = report(seed);
    if (r.trapsBite && r.leftOnIsInert && r.data.timesheets.length > 2000 && r.data.timesheets.length < 3600) {
      found.push(r);
      describe(r);
    }
  }
  process.exit(0);
}

const chosen = report(SEED);
describe(chosen);
if (!chosen.trapsBite || !chosen.leftOnIsInert) {
  console.error("seed no longer satisfies the task constraints");
  process.exit(1);
}

const outDir = process.argv[2];
if (outDir && !outDir.startsWith("--")) {
  mkdirSync(outDir, { recursive: true });
  const write = (name, rows) => {
    const cols = Object.keys(rows[0]);
    const body = rows.map((row) => cols.map((c) => row[c]).join(",")).join("\n");
    writeFileSync(join(outDir, `${name}.csv`), `${cols.join(",")}\n${body}\n`);
  };
  for (const [name, rows] of Object.entries(chosen.data)) write(name, rows);
  console.log(`\nwrote ${outDir}`);
}
