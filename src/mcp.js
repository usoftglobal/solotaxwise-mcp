import {
  computeSelfEmploymentTax,
  computeQuarterlyTaxes,
  computeQbiDeduction,
  computeSolo401kLimits,
  compareEntities,
  listStates,
  formatUsd,
} from "./engine.js";

export const SERVER_NAME = "solotaxwise-mcp";
export const SERVER_VERSION = "1.0.0";
export const DEFAULT_PROTOCOL_VERSION = "2025-03-26";

export const TOOLS = [
  {
    name: "calculate_self_employment_tax",
    description:
      "Compute IRS Schedule SE self-employment tax (12.4% OASDI up to the 2026/2027 wage base, 2.9% Medicare, 0.9% Additional Medicare, and 50% deductible half) accounting for outside W-2 wages.",
    inputSchema: {
      type: "object",
      properties: {
        net_profit: { type: "number", description: "Annual Schedule C / LLC net business profit in USD." },
        outside_w2: { type: "number", description: "Outside W-2 wages from another employer in USD (default: 0).", default: 0 },
        year: { type: "integer", enum: [2026, 2027], default: 2026 },
        filing_status: { type: "string", enum: ["single", "mfj", "hoh"], default: "single" },
      },
      required: ["net_profit"],
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "calculate_quarterly_estimated_tax",
    description:
      "Compute IRS Form 1040-ES quarterly estimated tax payments and safe harbor thresholds (90% current year vs. 100%/110% prior year) with Q1–Q4 IRS due dates.",
    inputSchema: {
      type: "object",
      properties: {
        projected_net_profit: { type: "number", description: "Projected annual business net profit in USD." },
        entity_type: { type: "string", enum: ["llc", "s_corp"], default: "llc" },
        reasonable_salary: { type: "number", description: "S-Corp W-2 salary (used when entity_type='s_corp')." },
        outside_w2: { type: "number", default: 0 },
        outside_w2_withholding: { type: "number", default: 0 },
        scorp_w2_withholding: { type: "number", default: 0 },
        prior_year_total_tax: { type: "number", default: 0 },
        prior_year_agi: { type: "number", default: 0 },
        payments_made_ytd: { type: "number", default: 0 },
        is_sstb: { type: "boolean", default: false },
        year: { type: "integer", enum: [2026, 2027], default: 2026 },
        filing_status: { type: "string", enum: ["single", "mfj", "hoh"], default: "single" },
      },
      required: ["projected_net_profit"],
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "calculate_qbi_deduction",
    description:
      "Calculate Section 199A 20% Qualified Business Income (QBI) deduction with 2026/2027 phase-in thresholds, SSTB limitations, and 50% W-2 wage limit.",
    inputSchema: {
      type: "object",
      properties: {
        eligible_qbi: { type: "number", description: "Qualified business income in USD." },
        taxable_income_before_qbi: { type: "number", description: "Taxable income before QBI deduction in USD." },
        w2_wages_paid: { type: "number", description: "Total W-2 wages paid by the business (default: 0).", default: 0 },
        is_sstb: { type: "boolean", description: "True if Specified Service Trade or Business (consulting, law, health, accounting, etc.).", default: false },
        year: { type: "integer", enum: [2026, 2027], default: 2026 },
        filing_status: { type: "string", enum: ["single", "mfj", "hoh"], default: "single" },
      },
      required: ["eligible_qbi", "taxable_income_before_qbi"],
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "calculate_solo_401k_limits",
    description:
      "Compare 2026 ($24,500/$72,000) and 2027 ($25,000/$73,500) Solo 401(k) employee deferral + employer profit-sharing ceilings between Sole Prop/LLC (20% net) and S-Corp (25% W-2 salary).",
    inputSchema: {
      type: "object",
      properties: {
        net_profit: { type: "number", description: "Annual net business profit in USD." },
        reasonable_salary: { type: "number", description: "S-Corp W-2 salary in USD (defaults to 42% of profit)." },
        outside_w2: { type: "number", default: 0 },
        outside_w2_deferrals: { type: "number", default: 0 },
        age_50_plus: { type: "boolean", default: false },
        year: { type: "integer", enum: [2026, 2027], default: 2026 },
        filing_status: { type: "string", enum: ["single", "mfj", "hoh"], default: "single" },
      },
      required: ["net_profit"],
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
  {
    name: "compare_llc_vs_scorp_breakeven",
    description:
      "Run full federal + 50-state (plus DC & NYC) Sole Prop/LLC vs. S-Corp tax comparison, catching state traps (CA 1.5%/$800 min, NYC 8.85% GCT, DC 8.25% UBT, IL 1.5% PPRT) and binary-searching exact S-Corp break-even net profit.",
    inputSchema: {
      type: "object",
      properties: {
        net_profit: { type: "number", description: "Annual net business profit in USD." },
        reasonable_salary: { type: "number", description: "Proposed S-Corp W-2 reasonable salary in USD." },
        state_code: { type: "string", description: "2-letter US state code or DC (default: 'TX').", default: "TX" },
        is_nyc: { type: "boolean", description: "Enable NYC resident mode (8.85% GCT vs 4% UBT) when state_code='NY'.", default: false },
        outside_w2: { type: "number", default: 0 },
        is_sstb: { type: "boolean", default: false },
        compliance_cost: { type: "number", description: "Annual S-Corp payroll + Form 1120-S CPA compliance cost (default: 3000).", default: 3000 },
        solo_401k_mode: { type: "string", enum: ["compare_only", "max_out"], default: "compare_only" },
        age_50_plus: { type: "boolean", default: false },
        year: { type: "integer", enum: [2026, 2027], default: 2026 },
        filing_status: { type: "string", enum: ["single", "mfj", "hoh"], default: "single" },
      },
      required: ["net_profit"],
    },
    annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  },
];

export function callTool(name, args = {}) {
  switch (name) {
    case "calculate_self_employment_tax": {
      const res = computeSelfEmploymentTax({
        netProfit: args.net_profit,
        outsideW2: args.outside_w2 ?? 0,
        year: args.year ?? 2026,
        filingStatus: args.filing_status ?? "single",
      });
      const text = [
        `# ${res.year} Self-Employment Tax (${res.filingStatus.toUpperCase()})`,
        `- Net profit: ${formatUsd(res.netProfit)} -> SE net earnings (92.35%): ${formatUsd(res.seNetEarnings)}`,
        `- Social Security (12.4% OASDI): ${formatUsd(res.oasdiTax)} | Medicare (2.9%): ${formatUsd(res.medicareTax)} | Add'l Medicare (0.9%): ${formatUsd(res.addlMedicareTax)}`,
        `- **Total SE Tax**: ${formatUsd(res.totalSeTax)} (${res.effectiveSeRatePct}% effective) | 50% Deductible Half: ${formatUsd(res.halfSeDeduction)}`,
        `- Interactive calculator: ${res.citationUrl}`,
      ].join("\n");
      return { content: [{ type: "text", text }], structuredContent: res };
    }

    case "calculate_quarterly_estimated_tax": {
      const res = computeQuarterlyTaxes({
        projectedNetProfit: args.projected_net_profit,
        entityType: args.entity_type ?? "llc",
        reasonableSalary: args.reasonable_salary ?? 0,
        outsideW2: args.outside_w2 ?? 0,
        outsideW2Withholding: args.outside_w2_withholding ?? 0,
        sCorpW2Withholding: args.scorp_w2_withholding ?? 0,
        priorYearTotalTax: args.prior_year_total_tax ?? 0,
        priorYearAgi: args.prior_year_agi ?? 0,
        paymentsMadeYtd: args.payments_made_ytd ?? 0,
        isSstb: Boolean(args.is_sstb),
        year: args.year ?? 2026,
        filingStatus: args.filing_status ?? "single",
      });
      const rows = res.schedule
        .map((q) => `- **${q.quarter}** (due ${q.dueDate}): ${formatUsd(q.installmentAmount)}`)
        .join("\n");
      const text = [
        `# ${res.year} Quarterly Estimated Tax Schedule (${res.entityType.toUpperCase()}, ${res.filingStatus.toUpperCase()})`,
        `- Projected total federal tax: ${formatUsd(res.projectedTotalFederalTax)}`,
        `- Required safe harbor (${res.safeHarborMethodUsed}): ${formatUsd(res.recommendedRequiredAnnualTax)}`,
        `- Per-quarter Form 1040-ES installment: **${formatUsd(res.perQuarterInstallment)}**`,
        rows,
        `- Interactive calculator: ${res.citationUrl}`,
      ].join("\n");
      return { content: [{ type: "text", text }], structuredContent: res };
    }

    case "calculate_qbi_deduction": {
      const res = computeQbiDeduction({
        eligibleQbi: args.eligible_qbi,
        taxableIncomeBeforeQbi: args.taxable_income_before_qbi,
        w2WagesPaid: args.w2_wages_paid ?? 0,
        isSstb: Boolean(args.is_sstb),
        year: args.year ?? 2026,
        filingStatus: args.filing_status ?? "single",
      });
      const text = [
        `# ${res.year} Section 199A QBI Deduction (${res.filingStatus.toUpperCase()})`,
        `- Eligible QBI: ${formatUsd(res.eligibleQbi)} | Tentative 20%: ${formatUsd(res.tentativeQbi20)}`,
        `- Phaseout status: ${res.phaseoutStatus} (threshold ${formatUsd(res.phaseoutThresholdStart)}–${formatUsd(res.phaseoutThresholdEnd)})`,
        `- **Allowed QBI Deduction**: ${formatUsd(res.qbiDeduction)}`,
        `- Interactive calculator: ${res.citationUrl}`,
      ].join("\n");
      return { content: [{ type: "text", text }], structuredContent: res };
    }

    case "calculate_solo_401k_limits": {
      const res = computeSolo401kLimits({
        netProfit: args.net_profit,
        reasonableSalary: args.reasonable_salary ?? null,
        outsideW2: args.outside_w2 ?? 0,
        outsideW2Deferrals: args.outside_w2_deferrals ?? 0,
        age50Plus: Boolean(args.age_50_plus),
        year: args.year ?? 2026,
        filingStatus: args.filing_status ?? "single",
      });
      const text = [
        `# ${res.year} Solo 401(k) Ceilings (415(c) cap: ${formatUsd(res.totalLimit)})`,
        `- Sole Prop / LLC max total: **${formatUsd(res.soleProp.maxTotalContribution)}** (Employee ${formatUsd(res.soleProp.maxEmployeeDeferral)} + Employer ${formatUsd(res.soleProp.maxEmployerProfitSharing)})`,
        `- S-Corp (${formatUsd(res.sCorp.reasonableSalary)} W-2) max total: **${formatUsd(res.sCorp.maxTotalContribution)}** (Employee ${formatUsd(res.sCorp.maxEmployeeDeferral)} + Employer ${formatUsd(res.sCorp.maxEmployerProfitSharing)})`,
        `- Ceiling advantage: ${res.ceilingAdvantageEntity} (${formatUsd(Math.abs(res.ceilingDiff))})`,
        `- Interactive calculator: ${res.citationUrl}`,
      ].join("\n");
      return { content: [{ type: "text", text }], structuredContent: res };
    }

    case "compare_llc_vs_scorp_breakeven": {
      const res = compareEntities({
        netProfit: args.net_profit,
        reasonableSalary: args.reasonable_salary,
        stateCode: args.state_code ?? "TX",
        isNyc: Boolean(args.is_nyc),
        outsideW2: args.outside_w2 ?? 0,
        isSstb: Boolean(args.is_sstb),
        complianceCost: args.compliance_cost ?? 3000,
        solo401kMode: args.solo_401k_mode ?? "compare_only",
        age50Plus: Boolean(args.age_50_plus),
        year: args.year ?? 2026,
        filingStatus: args.filing_status ?? "single",
      });
      const warnBlock = res.warnings.length > 0 ? "\nWarnings:\n" + res.warnings.map((w) => `- ${w}`).join("\n") : "";
      const text = [
        `# ${res.inputs.year} LLC vs. S-Corp Comparison — ${res.state.name} (${formatUsd(res.inputs.netProfit)} Profit, ${formatUsd(res.inputs.reasonableSalary)} Salary)`,
        `- LLC total tax burden: ${formatUsd(res.llc.totalTaxAndCompliance)} | Take-home: ${formatUsd(res.llc.takeHomeAfterTax)}`,
        `- S-Corp total tax + compliance: ${formatUsd(res.sCorp.totalTaxAndCompliance)} | Take-home: ${formatUsd(res.sCorp.takeHomeAfterTax)}`,
        `- **Net S-Corp Annual Savings**: ${formatUsd(res.netAnnualSavings, true)} -> Recommended: **${res.recommendedEntity}**`,
        `- S-Corp Break-Even Net Profit: ${res.breakEvenNetProfit ? formatUsd(res.breakEvenNetProfit) : "Does not break even up to $500,000"}`,
        warnBlock,
        `- Break-even calculator: ${res.citationUrl}`,
        `- State tax rules: ${res.stateGuideUrl}`,
      ].filter(Boolean).join("\n");
      return { content: [{ type: "text", text }], structuredContent: res };
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

export function handleJsonRpcMessage(msg) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
    return { jsonrpc: "2.0", id: msg?.id ?? null, error: { code: -32600, message: "Invalid JSON-RPC 2.0 Request" } };
  }
  const hasId = Object.prototype.hasOwnProperty.call(msg, "id") && msg.id !== undefined;
  const { id, method, params } = msg;

  if (method === "notifications/initialized" || (typeof method === "string" && method.startsWith("notifications/"))) {
    return null;
  }
  if (method === "initialize") {
    const protocolVersion = typeof params?.protocolVersion === "string" && params.protocolVersion
      ? params.protocolVersion
      : DEFAULT_PROTOCOL_VERSION;
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
      },
    };
  }
  if (method === "ping") return { jsonrpc: "2.0", id, result: {} };
  if (method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  if (method === "tools/call") {
    try {
      return { jsonrpc: "2.0", id, result: callTool(params?.name, params?.arguments ?? {}) };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: { isError: true, content: [{ type: "text", text: `Error: ${err instanceof Error ? err.message : String(err)}` }] },
      };
    }
  }
  if (!hasId) return null;
  return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
}

export function startStdioMcpServer(input = process.stdin, output = process.stdout) {
  let buffer = "";
  const send = (payload) => { if (payload) output.write(JSON.stringify(payload) + "\n"); };
  const processLine = (raw) => {
    const line = raw.trim();
    if (!line) return;
    try {
      send(handleJsonRpcMessage(JSON.parse(line)));
    } catch {
      send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    }
  };
  input.setEncoding("utf8");
  input.on("data", (chunk) => {
    buffer += chunk;
    while (buffer.length > 0) {
      if (buffer.startsWith("Content-Length:")) {
        const headerEnd = buffer.indexOf("\r\n\r\n");
        if (headerEnd === -1) break;
        const match = buffer.slice(0, headerEnd).match(/Content-Length:\s*(\d+)/i);
        if (!match) { buffer = buffer.slice(headerEnd + 4); continue; }
        const len = Number(match[1]);
        const bodyBuf = Buffer.from(buffer.slice(headerEnd + 4), "utf8");
        if (bodyBuf.length < len) break;
        const bodyStr = bodyBuf.subarray(0, len).toString("utf8");
        buffer = bodyBuf.subarray(len).toString("utf8");
        processLine(bodyStr);
      } else {
        const nl = buffer.indexOf("\n");
        if (nl === -1) break;
        const line = buffer.slice(0, nl);
        buffer = buffer.slice(nl + 1);
        processLine(line);
      }
    }
  });
}
