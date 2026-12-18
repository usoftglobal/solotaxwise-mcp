import {
  computeSelfEmploymentTax,
  computeQuarterlyTaxes,
  computeQbiDeduction,
  computeSolo401kLimits,
  compareEntities,
  listStates,
  formatUsd,
  SITE_BASE_URL,
} from "./engine.js";
import { SERVER_NAME, SERVER_VERSION, startStdioMcpServer } from "./mcp.js";

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith("--")) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else if (arg === "-h") {
      flags.help = true;
    } else if (arg === "-v") {
      flags.version = true;
    } else {
      positionals.push(arg);
    }
  }
  return { positionals, flags };
}

function numFlag(flags, key, fallback = undefined) {
  if (flags[key] === undefined) return fallback;
  const n = Number(flags[key]);
  if (!Number.isFinite(n)) throw new Error(`Flag --${key} must be a valid number.`);
  return n;
}

export function getHelpText() {
  return `${SERVER_NAME} v${SERVER_VERSION} — US Freelancer & Solo Business Tax CLI + MCP Server
Interactive calculators & 50-state rules: ${SITE_BASE_URL}

USAGE:
  solotaxwise-mcp mcp                                 Start stdio MCP server (default when piped)
  solotaxwise-mcp se-tax --profit <usd> [options]     Schedule SE self-employment tax
  solotaxwise-mcp quarterly --profit <usd> [options]  Form 1040-ES quarterly safe harbor & due dates
  solotaxwise-mcp qbi --qbi <usd> --taxable-income <usd> [options]
  solotaxwise-mcp solo401k --profit <usd> [options]   Sole Prop vs. S-Corp Solo 401(k) ceilings
  solotaxwise-mcp scorp-breakeven --profit <usd> [options]
  solotaxwise-mcp states [--trap high|moderate|low|none]

COMMON OPTIONS (all commands support --json):
  --year <2026|2027>          Tax year (default: 2026)
  --filing <single|mfj|hoh>   Filing status (default: single)
  --state <code|slug>         US state code for scorp-breakeven (default: TX)
  --nyc                       Enable NYC 8.85% GCT vs 4% UBT resident mode
  --salary <usd>              S-Corp reasonable W-2 salary
  --outside-w2 <usd>          Outside W-2 wages (default: 0)
  --compliance <usd>          Annual S-Corp payroll/CPA cost (default: 3000)
  --sstb                      Flag business as Specified Service Trade or Business
  --max-401k                  Model maxed-out Solo 401(k) in scorp-breakeven
  --age-50-plus               Include $8,000 age 50+ Solo 401(k) catch-up
  --json                      Output structured JSON
  -h, --help                  Show help
  -v, --version               Show version

EXAMPLES:
  solotaxwise-mcp scorp-breakeven --profit 180000 --salary 75000 --state CA
  solotaxwise-mcp se-tax --profit 150000 --year 2026
  solotaxwise-mcp quarterly --profit 160000 --prior-tax 32000 --prior-agi 165000
  solotaxwise-mcp solo401k --profit 200000 --salary 85000 --json
`;
}

export function runCli(argv = process.argv.slice(2), { isTTY = process.stdin.isTTY } = {}) {
  const { positionals, flags } = parseArgs(argv);
  const cmd = positionals[0];

  if (flags.version) {
    console.log(`${SERVER_NAME} ${SERVER_VERSION}`);
    return 0;
  }
  if (cmd === "mcp" || flags.mcp || flags.stdio || (!cmd && !flags.help && !isTTY)) {
    startStdioMcpServer();
    return null;
  }
  if (!cmd || flags.help) {
    console.log(getHelpText());
    return 0;
  }

  const asJson = Boolean(flags.json);
  const year = numFlag(flags, "year", 2026);
  const filingStatus = typeof flags.filing === "string" ? flags.filing : "single";

  if (cmd === "se-tax") {
    const profit = numFlag(flags, "profit");
    if (profit === undefined) throw new Error("Missing --profit <usd>. Example: solotaxwise-mcp se-tax --profit 150000");
    const res = computeSelfEmploymentTax({
      netProfit: profit,
      outsideW2: numFlag(flags, "outside-w2", 0),
      year,
      filingStatus,
    });
    if (asJson) { console.log(JSON.stringify(res, null, 2)); return 0; }
    console.log(`${res.year} Self-Employment Tax (${res.filingStatus.toUpperCase()})`);
    console.log(`Net Profit:              ${formatUsd(res.netProfit)}`);
    console.log(`SE Net Earnings (92.35%):${formatUsd(res.seNetEarnings)}`);
    console.log(`OASDI (12.4%):           ${formatUsd(res.oasdiTax)}`);
    console.log(`Medicare (2.9%):         ${formatUsd(res.medicareTax)}`);
    console.log(`Add'l Medicare (0.9%):   ${formatUsd(res.addlMedicareTax)}`);
    console.log(`Total SE Tax:            ${formatUsd(res.totalSeTax)} (${res.effectiveSeRatePct}% effective)`);
    console.log(`50% Deductible Half:     ${formatUsd(res.halfSeDeduction)}`);
    console.log(`\nInteractive calculator:  ${res.citationUrl}`);
    return 0;
  }

  if (cmd === "quarterly") {
    const profit = numFlag(flags, "profit");
    if (profit === undefined) throw new Error("Missing --profit <usd>.");
    const res = computeQuarterlyTaxes({
      projectedNetProfit: profit,
      entityType: flags.entity === "s_corp" ? "s_corp" : "llc",
      reasonableSalary: numFlag(flags, "salary", 0),
      outsideW2: numFlag(flags, "outside-w2", 0),
      outsideW2Withholding: numFlag(flags, "withholding", 0),
      sCorpW2Withholding: numFlag(flags, "scorp-withholding", 0),
      priorYearTotalTax: numFlag(flags, "prior-tax", 0),
      priorYearAgi: numFlag(flags, "prior-agi", 0),
      paymentsMadeYtd: numFlag(flags, "paid-ytd", 0),
      isSstb: Boolean(flags.sstb),
      year,
      filingStatus,
    });
    if (asJson) { console.log(JSON.stringify(res, null, 2)); return 0; }
    console.log(`${res.year} Quarterly Estimated Tax (${res.entityType.toUpperCase()}, ${res.filingStatus.toUpperCase()})`);
    console.log(`Projected Federal Tax:   ${formatUsd(res.projectedTotalFederalTax)}`);
    console.log(`90% Current Year Rule:   ${formatUsd(res.currentYear90Rule)}`);
    if (res.priorYearSafeHarborTarget > 0) {
      console.log(`Prior-Year Safe Harbor:  ${formatUsd(res.priorYearSafeHarborTarget)} (${Math.round(res.priorYearSafeHarborPct * 100)}%)`);
    }
    console.log(`Method Selected:         ${res.safeHarborMethodUsed}`);
    console.log(`Per-Quarter Installment: ${formatUsd(res.perQuarterInstallment)}\n`);
    for (const q of res.schedule) {
      console.log(`  ${q.quarter} | Due ${q.dueDate.padEnd(18)} | ${formatUsd(q.installmentAmount)}`);
    }
    console.log(`\nInteractive calculator:  ${res.citationUrl}`);
    return 0;
  }

  if (cmd === "qbi") {
    const qbiVal = numFlag(flags, "qbi");
    const ti = numFlag(flags, "taxable-income");
    if (qbiVal === undefined || ti === undefined) {
      throw new Error("Missing --qbi <usd> and --taxable-income <usd>.");
    }
    const res = computeQbiDeduction({
      eligibleQbi: qbiVal,
      taxableIncomeBeforeQbi: ti,
      w2WagesPaid: numFlag(flags, "w2-wages", 0),
      isSstb: Boolean(flags.sstb),
      year,
      filingStatus,
    });
    if (asJson) { console.log(JSON.stringify(res, null, 2)); return 0; }
    console.log(`${res.year} Section 199A QBI Deduction (${res.filingStatus.toUpperCase()})`);
    console.log(`Eligible QBI:            ${formatUsd(res.eligibleQbi)}`);
    console.log(`Tentative 20% QBI:       ${formatUsd(res.tentativeQbi20)}`);
    console.log(`Phaseout Status:         ${res.phaseoutStatus} (${formatUsd(res.phaseoutThresholdStart)}–${formatUsd(res.phaseoutThresholdEnd)})`);
    console.log(`Allowed QBI Deduction:   ${formatUsd(res.qbiDeduction)}`);
    console.log(`\nInteractive calculator:  ${res.citationUrl}`);
    return 0;
  }

  if (cmd === "solo401k") {
    const profit = numFlag(flags, "profit");
    if (profit === undefined) throw new Error("Missing --profit <usd>.");
    const res = computeSolo401kLimits({
      netProfit: profit,
      reasonableSalary: numFlag(flags, "salary", null),
      outsideW2: numFlag(flags, "outside-w2", 0),
      outsideW2Deferrals: numFlag(flags, "outside-deferrals", 0),
      age50Plus: Boolean(flags["age-50-plus"]),
      year,
      filingStatus,
    });
    if (asJson) { console.log(JSON.stringify(res, null, 2)); return 0; }
    console.log(`${res.year} Solo 401(k) Contribution Ceilings (415(c) Max: ${formatUsd(res.totalLimit)})`);
    console.log(`Sole Prop / LLC Total:   ${formatUsd(res.soleProp.maxTotalContribution)} (Emp ${formatUsd(res.soleProp.maxEmployeeDeferral)} + Empr ${formatUsd(res.soleProp.maxEmployerProfitSharing)})`);
    console.log(`S-Corp (${formatUsd(res.sCorp.reasonableSalary)} W-2): ${formatUsd(res.sCorp.maxTotalContribution)} (Emp ${formatUsd(res.sCorp.maxEmployeeDeferral)} + Empr ${formatUsd(res.sCorp.maxEmployerProfitSharing)})`);
    console.log(`Ceiling Advantage:       ${res.ceilingAdvantageEntity} (${formatUsd(Math.abs(res.ceilingDiff))})`);
    console.log(`\nInteractive calculator:  ${res.citationUrl}`);
    return 0;
  }

  if (cmd === "scorp-breakeven") {
    const profit = numFlag(flags, "profit");
    if (profit === undefined) throw new Error("Missing --profit <usd>.");
    const res = compareEntities({
      netProfit: profit,
      reasonableSalary: numFlag(flags, "salary", Math.round(profit * 0.42)),
      stateCode: typeof flags.state === "string" ? flags.state : "TX",
      isNyc: Boolean(flags.nyc),
      outsideW2: numFlag(flags, "outside-w2", 0),
      isSstb: Boolean(flags.sstb),
      complianceCost: numFlag(flags, "compliance", 3000),
      solo401kMode: flags["max-401k"] ? "max_out" : "compare_only",
      age50Plus: Boolean(flags["age-50-plus"]),
      year,
      filingStatus,
    });
    if (asJson) { console.log(JSON.stringify(res, null, 2)); return 0; }
    console.log(`${res.inputs.year} LLC vs. S-Corp — ${res.state.name} (${formatUsd(res.inputs.netProfit)} Profit, ${formatUsd(res.inputs.reasonableSalary)} W-2 Salary)`);
    console.log(`LLC Total Burden:        ${formatUsd(res.llc.totalTaxAndCompliance)} (SE Tax ${formatUsd(res.llc.seTax)}, Fed ${formatUsd(res.llc.federalIncomeTax)}, State ${formatUsd(res.llc.stateEntityFeeAndTax + res.llc.stateIndividualTax)})`);
    console.log(`S-Corp Total Burden:     ${formatUsd(res.sCorp.totalTaxAndCompliance)} (FICA ${formatUsd(res.sCorp.ficaTax)}, Fed ${formatUsd(res.sCorp.federalIncomeTax)}, State ${formatUsd(res.sCorp.stateEntityFeeAndTax + res.sCorp.stateIndividualTax)}, Compliance ${formatUsd(res.sCorp.complianceCost)})`);
    console.log(`Net S-Corp Savings:      ${formatUsd(res.netAnnualSavings, true)} -> Recommended: ${res.recommendedEntity}`);
    console.log(`S-Corp Break-Even Profit:${res.breakEvenNetProfit ? " " + formatUsd(res.breakEvenNetProfit) : " None up to $500,000"}`);
    if (res.warnings.length > 0) {
      console.log("\nState / IRS Traps:");
      for (const w of res.warnings) console.log(`  ! ${w}`);
    }
    console.log(`\nBreak-even model:        ${res.citationUrl}`);
    console.log(`State tax rules:         ${res.stateGuideUrl}`);
    return 0;
  }

  if (cmd === "states") {
    const res = listStates({ trapSeverity: typeof flags.trap === "string" ? flags.trap : null });
    if (asJson) { console.log(JSON.stringify(res, null, 2)); return 0; }
    console.log(`US Jurisdictions (${res.count}):`);
    for (const s of res.states) {
      console.log(`  ${s.code}  ${s.name.padEnd(22)} trap=${s.sCorpTrapSeverity.padEnd(8)} | ${s.sCorpTrapHeadline}`);
    }
    console.log(`\nBrowse 50-state rules:   ${res.citationUrl}`);
    return 0;
  }

  throw new Error(`Unknown command "${cmd}". Run "solotaxwise-mcp --help" for usage.`);
}
