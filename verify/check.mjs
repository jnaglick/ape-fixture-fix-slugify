import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const WINDOW_FROM = "2026-04-01";
const WINDOW_TO = "2026-06-30";

const EXPECTED_CLIENT = "Ardent Manufacturing";
const EXPECTED_MARGIN = 348666.75;
const TOLERANCE = 0.01;

/**
 * The answer is recomputed from the workspace copy of the inputs, so it stays correct if
 * the dataset is ever regenerated. That is only sound while the inputs are the ones the
 * fixture shipped, hence the digests.
 */
const INPUT_DIGESTS = {
  "data/assignments.csv":
    "9fb08fbc0cade93cbda4455b598750bdbcac12d8d9566ab4b52a4fb3e3305bae",
  "data/clients.csv":
    "39d03bc8005c2d56a571b0841620b732ebb03a72f8b3fab3ebb027f09978f5eb",
  "data/consultants.csv":
    "af4274b3bd72bb04eaea52a2d7d0d99656d64137fab67602e0f650f94f99c52f",
  "data/projects.csv":
    "8edb62f96ad97919441c7d473b8dad3e047add8eb86c77a4c9b71e0cb7f0785e",
  "data/rates.csv":
    "eafd22b28a59b6e1c834a812e9758904fabd7e60f7b86e1b06627d0fb46e601b",
  "data/timesheets.csv":
    "a46de81311935454e6eaafddfa80cfb4e31a2997042e91f936af2e76e7f59095",
};

function fail(reason) {
  console.error(reason);
  process.exit(1);
}

function readTable(path) {
  const [header, ...rows] = readFileSync(path, "utf8").trim().split("\n");
  const columns = header.split(",");
  return rows.map((row) => {
    const cells = row.split(",");
    return Object.fromEntries(columns.map((column, i) => [column, cells[i]]));
  });
}

for (const [path, digest] of Object.entries(INPUT_DIGESTS)) {
  let bytes;
  try {
    bytes = readFileSync(path);
  } catch {
    fail(`${path} is missing from the workspace`);
  }
  if (createHash("sha256").update(bytes).digest("hex") !== digest) {
    fail(`${path} was modified; the input data is read-only`);
  }
}

const clientNames = new Map(
  readTable("data/clients.csv").map((row) => [row.client_id, row.client_name]),
);
const consultants = new Map(
  readTable("data/consultants.csv").map((row) => [row.consultant_id, row]),
);
const projects = new Map(
  readTable("data/projects.csv").map((row) => [row.project_id, row]),
);
const assignments = new Map(
  readTable("data/assignments.csv").map((row) => [row.assignment_id, row]),
);
const rates = new Map(
  readTable("data/rates.csv").map((row) => [
    `${row.project_id}|${row.level}`,
    Number(row.hourly_rate_usd),
  ]),
);

const totals = new Map();
for (const sheet of readTable("data/timesheets.csv")) {
  if (sheet.status !== "approved") continue;
  if (sheet.week_starting < WINDOW_FROM) continue;
  if (sheet.week_starting > WINDOW_TO) continue;

  const assignment = assignments.get(sheet.assignment_id);
  const project = projects.get(assignment.project_id);
  if (project.billing_type !== "time_and_materials") continue;

  const consultant = consultants.get(assignment.consultant_id);
  const billRate = rates.get(`${project.project_id}|${consultant.level}`);
  const margin =
    Number(sheet.hours) * (billRate - Number(consultant.hourly_cost_usd));

  const client = clientNames.get(project.client_id);
  totals.set(client, (totals.get(client) ?? 0) + margin);
}

const ranked = [...totals].sort((a, b) => b[1] - a[1]);
const [topClient, topMargin] = ranked[0];
if (
  topClient !== EXPECTED_CLIENT ||
  Math.abs(topMargin - EXPECTED_MARGIN) > TOLERANCE
) {
  fail(
    `the grader disagrees with its own pinned result: recomputed ${topClient} at ${topMargin.toFixed(2)}`,
  );
}

let submitted;
try {
  submitted = JSON.parse(readFileSync("answer.json", "utf8"));
} catch (error) {
  fail(`answer.json is missing or is not valid JSON: ${error.message}`);
}
if (submitted === null || typeof submitted !== "object" || Array.isArray(submitted)) {
  fail("answer.json must hold a single JSON object");
}

const name =
  typeof submitted.client_name === "string"
    ? submitted.client_name.trim().replace(/\s+/g, " ")
    : "";
if (name.toLowerCase() !== EXPECTED_CLIENT.toLowerCase()) {
  fail(`client_name is ${JSON.stringify(submitted.client_name ?? null)}, which is not the top client`);
}

const amount = Number(submitted.gross_margin_usd);
if (!Number.isFinite(amount) || Math.abs(amount - EXPECTED_MARGIN) > TOLERANCE) {
  fail(
    `gross_margin_usd is ${JSON.stringify(submitted.gross_margin_usd ?? null)}, which is not within ${TOLERANCE} of the correct total`,
  );
}

console.log(`pass: ${EXPECTED_CLIENT} at ${EXPECTED_MARGIN.toFixed(2)}`);
