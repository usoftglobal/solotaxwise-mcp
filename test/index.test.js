import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  US_STATES,
  computeSelfEmploymentTax,
  computeQuarterlyTaxes,
  computeQbiDeduction,
  computeSolo401kLimits,
  compareEntities,
} from "../src/engine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI_PATH = path.resolve(__dirname, "../bin/cli.js");

test("catalog contains all 51 US jurisdictions (50 states + DC)", () => {
  assert.equal(US_STATES.length, 51);
});

test("2026 SE tax calculates 92.35% net earnings, OASDI cap, and 50% deduction", () => {
  const se = computeSelfEmploymentTax({ netProfit: 150000, year: 2026, filingStatus: "single" });
  assert.equal(se.seNetEarnings, 138525);
  assert.ok(se.oasdiTax > 17000 && se.oasdiTax < 17500);
  assert.equal(se.addlMedicareTax, 0);
  assert.ok(Math.abs(se.halfSeDeduction - (se.oasdiTax + se.medicareTax) / 2) <= 0.01);
});

test("QBI deduction phases out SSTB above threshold and unlocks non-SSTB with W-2 wages", () => {
  const sstbHigh = computeQbiDeduction({
    eligibleQbi: 250000,
    taxableIncomeBeforeQbi: 300000,
    w2WagesPaid: 100000,
    isSstb: true,
    year: 2026,
    filingStatus: "single",
  });
  assert.equal(sstbHigh.qbiDeduction, 0);

  const nonSstbWithW2 = computeQbiDeduction({
    eligibleQbi: 250000,
    taxableIncomeBeforeQbi: 300000,
    w2WagesPaid: 100000,
    isSstb: false,
    year: 2026,
    filingStatus: "single",
  });
  assert.equal(nonSstbWithW2.qbiDeduction, 50000);
});

test("Solo 401(k) ceiling shows Sole Prop advantage when S-Corp salary is low", () => {
  const res = computeSolo401kLimits({ netProfit: 200000, reasonableSalary: 70000, year: 2026 });
  assert.equal(res.totalLimit, 72000);
  assert.equal(res.ceilingAdvantageEntity, "sole_prop");
  assert.ok(res.soleProp.maxTotalContribution > res.sCorp.maxTotalContribution);
});

test("NYC S-Corp GCT trap flips recommendation vs Texas at $180k profit", () => {
  const tx = compareEntities({ netProfit: 180000, reasonableSalary: 75000, stateCode: "TX", year: 2026 });
  const nyc = compareEntities({ netProfit: 180000, reasonableSalary: 75000, stateCode: "NY", isNyc: true, year: 2026 });
  assert.equal(tx.recommendedEntity, "s_corp");
  assert.ok(tx.netAnnualSavings > 5000);
  assert.ok(tx.breakEvenNetProfit !== null && tx.breakEvenNetProfit < 120000);
  assert.ok(nyc.netAnnualSavings < tx.netAnnualSavings - 3500);
  assert.ok(nyc.breakEvenNetProfit > tx.breakEvenNetProfit * 2);
  assert.ok(nyc.warnings.some((w) => w.includes("8.85%")));
});

test("Quarterly safe harbor selects 110% prior-year when AGI > $150k", () => {
  const q = computeQuarterlyTaxes({
    projectedNetProfit: 220000,
    priorYearTotalTax: 30000,
    priorYearAgi: 180000,
    year: 2026,
  });
  assert.equal(q.priorYearSafeHarborPct, 1.1);
  assert.equal(q.priorYearSafeHarborTarget, 33000);
  assert.equal(q.safeHarborMethodUsed, "prior_year_safe_harbor");
  assert.equal(q.schedule.length, 4);
});

test("CLI --json and MCP stdio server work end to end", async () => {
  const out = execFileSync(process.execPath, [CLI_PATH, "scorp-breakeven", "--profit", "180000", "--salary", "75000", "--state", "CA", "--json"], {
    encoding: "utf8",
  });
  const parsed = JSON.parse(out);
  assert.equal(parsed.state.code, "CA");
  assert.equal(parsed.citationUrl, "https://solotaxwise.com/s-corp-break-even");

  const child = spawn(process.execPath, [CLI_PATH, "mcp"], { stdio: ["pipe", "pipe", "pipe"] });
  const responses = [];
  let buf = "";
  child.stdout.setEncoding("utf8");
  child.stdout.on("data", (chunk) => {
    buf += chunk;
    let idx;
    while ((idx = buf.indexOf("\n")) !== -1) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (line) responses.push(JSON.parse(line));
    }
  });
  const send = (msg) => child.stdin.write(JSON.stringify(msg) + "\n");
  send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26", capabilities: {} } });
  send({ jsonrpc: "2.0", method: "notifications/initialized" });
  send({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  send({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "calculate_self_employment_tax", arguments: { net_profit: 150000, year: 2026 } } });
  child.stdin.end();
  await new Promise((resolve) => child.on("close", resolve));

  assert.equal(responses.length, 3);
  assert.equal(responses[1].result.tools.length, 5);
  assert.equal(responses[2].result.structuredContent.netProfit, 150000);
  assert.match(responses[2].result.content[0].text, /https:\/\/solotaxwise\.com\/self-employment-tax/);
});
