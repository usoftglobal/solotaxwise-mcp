import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const catalog = JSON.parse(readFileSync(path.join(__dirname, "data/catalog.json"), "utf8"));

export const SITE_BASE_URL = "https://solotaxwise.com";
export const US_STATES = catalog.states;

const STATE_LOOKUP = new Map();
for (const s of US_STATES) {
  STATE_LOOKUP.set(s.code.toLowerCase(), s);
  STATE_LOOKUP.set(s.slug.toLowerCase(), s);
  STATE_LOOKUP.set(s.name.toLowerCase(), s);
}

export const TAX_CONSTANTS = {
  2026: {
    year: 2026,
    label: "2026 (OBBBA / IRS Rev. Proc. 2025-32)",
    oasdiWageBase: 184500,
    oasdiRate: 0.124,
    medicareRate: 0.029,
    addlMedicareRate: 0.009,
    seNetEarningsFactor: 0.9235,
    addlMedicareThreshold: { single: 200000, mfj: 250000, hoh: 200000 },
    standardDeduction: { single: 16100, mfj: 32200, hoh: 24150 },
    brackets: {
      single: [
        { rate: 0.1, upTo: 12400 },
        { rate: 0.12, upTo: 50400 },
        { rate: 0.22, upTo: 105700 },
        { rate: 0.24, upTo: 201775 },
        { rate: 0.32, upTo: 256225 },
        { rate: 0.35, upTo: 640600 },
        { rate: 0.37, upTo: Infinity },
      ],
      mfj: [
        { rate: 0.1, upTo: 24800 },
        { rate: 0.12, upTo: 100800 },
        { rate: 0.22, upTo: 211400 },
        { rate: 0.24, upTo: 403550 },
        { rate: 0.32, upTo: 512450 },
        { rate: 0.35, upTo: 768700 },
        { rate: 0.37, upTo: Infinity },
      ],
      hoh: [
        { rate: 0.1, upTo: 17700 },
        { rate: 0.12, upTo: 67450 },
        { rate: 0.22, upTo: 105700 },
        { rate: 0.24, upTo: 201775 },
        { rate: 0.32, upTo: 256200 },
        { rate: 0.35, upTo: 640600 },
        { rate: 0.37, upTo: Infinity },
      ],
    },
    qbiPhaseout: {
      single: { start: 201750, range: 75000 },
      mfj: { start: 403500, range: 150000 },
      hoh: { start: 201750, range: 75000 },
    },
    solo401k: {
      electiveDeferral: 24500,
      total415c: 72000,
      catchUp50: 8000,
      superCatchUp60_63: 11250,
    },
  },
  2027: {
    year: 2027,
    label: "2027 (IRS Rev. Proc. / SSA Official)",
    oasdiWageBase: 192300,
    oasdiRate: 0.124,
    medicareRate: 0.029,
    addlMedicareRate: 0.009,
    seNetEarningsFactor: 0.9235,
    addlMedicareThreshold: { single: 200000, mfj: 250000, hoh: 200000 },
    standardDeduction: { single: 16600, mfj: 33200, hoh: 24925 },
    brackets: {
      single: [
        { rate: 0.1, upTo: 12725 },
        { rate: 0.12, upTo: 51700 },
        { rate: 0.22, upTo: 108450 },
        { rate: 0.24, upTo: 207025 },
        { rate: 0.32, upTo: 262900 },
        { rate: 0.35, upTo: 657250 },
        { rate: 0.37, upTo: Infinity },
      ],
      mfj: [
        { rate: 0.1, upTo: 25450 },
        { rate: 0.12, upTo: 103400 },
        { rate: 0.22, upTo: 216900 },
        { rate: 0.24, upTo: 414050 },
        { rate: 0.32, upTo: 525800 },
        { rate: 0.35, upTo: 788700 },
        { rate: 0.37, upTo: Infinity },
      ],
      hoh: [
        { rate: 0.1, upTo: 18150 },
        { rate: 0.12, upTo: 69200 },
        { rate: 0.22, upTo: 108450 },
        { rate: 0.24, upTo: 207025 },
        { rate: 0.32, upTo: 262850 },
        { rate: 0.35, upTo: 657250 },
        { rate: 0.37, upTo: Infinity },
      ],
    },
    qbiPhaseout: {
      single: { start: 207000, range: 75000 },
      mfj: { start: 414000, range: 150000 },
      hoh: { start: 207000, range: 75000 },
    },
    solo401k: {
      electiveDeferral: 25000,
      total415c: 73500,
      catchUp50: 8000,
      superCatchUp60_63: 11250,
    },
  },
};

export function round2(n) {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

export function formatUsd(amount, showSign = false) {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.round(Math.abs(safe)).toLocaleString("en-US");
  if (safe < 0) return `-$${abs}`;
  if (showSign && safe > 0) return `+$${abs}`;
  return `$${abs}`;
}

export function normalizeYear(year) {
  const y = Number(year);
  if (y === 2027) return 2027;
  return 2026;
}

export function normalizeFiling(filingStatus) {
  const f = String(filingStatus || "single").toLowerCase();
  if (f === "mfj" || f === "hoh" || f === "single") return f;
  return "single";
}

export function findState(query) {
  if (!query || typeof query !== "string") return null;
  const key = query.trim().toLowerCase();
  return STATE_LOOKUP.get(key) || null;
}

export function computeFederalOrdinaryTax(taxableIncomeInput, year = 2026, filingStatus = "single") {
  const y = normalizeYear(year);
  const f = normalizeFiling(filingStatus);
  const taxableIncome = Math.max(0, Number(taxableIncomeInput) || 0);
  const brackets = TAX_CONSTANTS[y].brackets[f];
  let prev = 0;
  let totalTax = 0;
  let marginalRate = brackets[0].rate;

  for (const b of brackets) {
    if (taxableIncome <= prev) {
      prev = b.upTo;
      continue;
    }
    const slice = Math.min(taxableIncome, b.upTo) - prev;
    totalTax += slice * b.rate;
    marginalRate = b.rate;
    prev = b.upTo;
  }

  return {
    taxableIncome: round2(taxableIncome),
    tax: round2(totalTax),
    marginalRate,
    effectiveRate: taxableIncome > 0 ? Number((totalTax / taxableIncome).toFixed(4)) : 0,
  };
}

export function computeSelfEmploymentTax({
  netProfit,
  outsideW2 = 0,
  year = 2026,
  filingStatus = "single",
}) {
  const y = normalizeYear(year);
  const f = normalizeFiling(filingStatus);
  const c = TAX_CONSTANTS[y];
  const profit = Math.max(0, Number(netProfit) || 0);
  const w2 = Math.max(0, Number(outsideW2) || 0);
  const seNetEarnings = profit * c.seNetEarningsFactor;

  if (seNetEarnings < 400) {
    return {
      year: y,
      filingStatus: f,
      netProfit: round2(profit),
      seNetEarnings: round2(seNetEarnings),
      remainingOasdiCap: round2(Math.max(0, c.oasdiWageBase - w2)),
      oasdiTaxable: 0,
      oasdiTax: 0,
      medicareTax: 0,
      addlMedicareTax: 0,
      totalSeTax: 0,
      halfSeDeduction: 0,
      effectiveSeRatePct: 0,
      citationUrl: `${SITE_BASE_URL}/self-employment-tax`,
    };
  }

  const remainingOasdiCap = Math.max(0, c.oasdiWageBase - w2);
  const oasdiTaxable = Math.min(remainingOasdiCap, seNetEarnings);
  const oasdiTax = oasdiTaxable * c.oasdiRate;
  const medicareTax = seNetEarnings * c.medicareRate;

  const threshold = c.addlMedicareThreshold[f];
  const combinedAbove = Math.max(0, w2 + seNetEarnings - threshold);
  const w2Above = Math.max(0, w2 - threshold);
  const addlMedicareTax = Math.max(0, combinedAbove - w2Above) * c.addlMedicareRate;

  const totalSeTax = oasdiTax + medicareTax + addlMedicareTax;
  const halfSeDeduction = 0.5 * (oasdiTax + medicareTax);

  return {
    year: y,
    filingStatus: f,
    netProfit: round2(profit),
    seNetEarnings: round2(seNetEarnings),
    remainingOasdiCap: round2(remainingOasdiCap),
    oasdiTaxable: round2(oasdiTaxable),
    oasdiTax: round2(oasdiTax),
    medicareTax: round2(medicareTax),
    addlMedicareTax: round2(addlMedicareTax),
    totalSeTax: round2(totalSeTax),
    halfSeDeduction: round2(halfSeDeduction),
    effectiveSeRatePct: profit > 0 ? round2((totalSeTax / profit) * 100) : 0,
    citationUrl: `${SITE_BASE_URL}/self-employment-tax`,
  };
}

export function computeSCorpFica({
  reasonableSalary,
  outsideW2 = 0,
  year = 2026,
  filingStatus = "single",
}) {
  const y = normalizeYear(year);
  const f = normalizeFiling(filingStatus);
  const c = TAX_CONSTANTS[y];
  const salary = Math.max(0, Number(reasonableSalary) || 0);
  const w2 = Math.max(0, Number(outsideW2) || 0);

  const remainingOasdiCap = Math.max(0, c.oasdiWageBase - w2);
  const grossEmployeeOasdiWithheld = Math.min(c.oasdiWageBase, salary) * (c.oasdiRate / 2);
  const netEmployeeOasdi = Math.min(remainingOasdiCap, salary) * (c.oasdiRate / 2);
  const excessSsCreditApplied = Math.max(0, grossEmployeeOasdiWithheld - netEmployeeOasdi);
  const employerOasdi = Math.min(c.oasdiWageBase, salary) * (c.oasdiRate / 2);

  const employeeMedicare = salary * (c.medicareRate / 2);
  const employerMedicare = salary * (c.medicareRate / 2);

  const threshold = c.addlMedicareThreshold[f];
  const combinedAbove = Math.max(0, w2 + salary - threshold);
  const w2Above = Math.max(0, w2 - threshold);
  const addlMedicareTax = Math.max(0, combinedAbove - w2Above) * c.addlMedicareRate;

  const employerFicaDeductible = employerOasdi + employerMedicare;
  const totalFica = netEmployeeOasdi + employerOasdi + employeeMedicare + employerMedicare + addlMedicareTax;

  return {
    reasonableSalary: round2(salary),
    remainingOasdiCap: round2(remainingOasdiCap),
    employeeOasdi: round2(netEmployeeOasdi),
    employerOasdi: round2(employerOasdi),
    employeeMedicare: round2(employeeMedicare),
    employerMedicare: round2(employerMedicare),
    addlMedicareTax: round2(addlMedicareTax),
    totalFica: round2(totalFica),
    employerFicaDeductible: round2(employerFicaDeductible),
    excessSsCreditApplied: round2(excessSsCreditApplied),
  };
}

export function computeSolo401kLimits({
  netProfit,
  reasonableSalary = null,
  outsideW2 = 0,
  outsideW2Deferrals = 0,
  age50Plus = false,
  year = 2026,
  filingStatus = "single",
}) {
  const y = normalizeYear(year);
  const f = normalizeFiling(filingStatus);
  const limits = TAX_CONSTANTS[y].solo401k;
  const profit = Math.max(0, Number(netProfit) || 0);
  const salary =
    reasonableSalary !== null && reasonableSalary !== undefined
      ? Math.max(0, Number(reasonableSalary))
      : Math.round(profit * 0.42);
  const se = computeSelfEmploymentTax({ netProfit: profit, outsideW2, year: y, filingStatus: f });

  const catchUp = age50Plus ? limits.catchUp50 : 0;
  const remainingElective = Math.max(0, limits.electiveDeferral - Math.max(0, Number(outsideW2Deferrals) || 0));
  const totalCapWithCatchUp = limits.total415c + catchUp;

  const adjustedEarnedIncome = Math.max(0, profit - se.halfSeDeduction);
  const solePropMaxEmployerRaw = adjustedEarnedIncome * 0.2;
  const solePropMaxEmployeeRaw = Math.min(
    remainingElective + catchUp,
    Math.max(0, adjustedEarnedIncome - solePropMaxEmployerRaw)
  );
  const solePropMaxTotal = Math.min(
    adjustedEarnedIncome,
    totalCapWithCatchUp,
    solePropMaxEmployeeRaw + solePropMaxEmployerRaw
  );
  const solePropMaxEmployee = Math.min(solePropMaxEmployeeRaw, solePropMaxTotal);
  const solePropMaxEmployer = Math.max(0, Math.min(solePropMaxEmployerRaw, solePropMaxTotal - solePropMaxEmployee));

  const sCorpMaxEmployerRaw = salary * 0.25;
  const sCorpMaxEmployeeRaw = Math.min(remainingElective + catchUp, salary);
  const sCorpMaxTotal = Math.min(
    salary + sCorpMaxEmployerRaw,
    totalCapWithCatchUp,
    sCorpMaxEmployeeRaw + sCorpMaxEmployerRaw
  );
  const sCorpMaxEmployee = Math.min(sCorpMaxEmployeeRaw, sCorpMaxTotal);
  const sCorpMaxEmployer = Math.max(0, Math.min(sCorpMaxEmployerRaw, sCorpMaxTotal - sCorpMaxEmployee));

  const diff = solePropMaxTotal - sCorpMaxTotal;

  return {
    year: y,
    electiveLimit: limits.electiveDeferral + catchUp,
    totalLimit: totalCapWithCatchUp,
    soleProp: {
      adjustedEarnedIncome: round2(adjustedEarnedIncome),
      maxEmployeeDeferral: round2(solePropMaxEmployee),
      maxEmployerProfitSharing: round2(solePropMaxEmployer),
      maxTotalContribution: round2(solePropMaxTotal),
    },
    sCorp: {
      reasonableSalary: round2(salary),
      maxEmployeeDeferral: round2(sCorpMaxEmployee),
      maxEmployerProfitSharing: round2(sCorpMaxEmployer),
      maxTotalContribution: round2(sCorpMaxTotal),
    },
    ceilingAdvantageEntity: Math.abs(diff) < 1 ? "tie" : diff > 0 ? "sole_prop" : "s_corp",
    ceilingDiff: round2(diff),
    citationUrl: `${SITE_BASE_URL}/solo-401k`,
  };
}

export function computeQbiDeduction({
  eligibleQbi,
  taxableIncomeBeforeQbi,
  w2WagesPaid = 0,
  isSstb = false,
  year = 2026,
  filingStatus = "single",
}) {
  const y = normalizeYear(year);
  const f = normalizeFiling(filingStatus);
  const qbi = Math.max(0, Number(eligibleQbi) || 0);
  const ti = Math.max(0, Number(taxableIncomeBeforeQbi) || 0);
  const tentativeQbi20 = qbi * 0.2;
  const w2WageLimit50 = Math.max(0, Number(w2WagesPaid) || 0) * 0.5;
  const tiCap20 = ti * 0.2;

  const { start, range } = TAX_CONSTANTS[y].qbiPhaseout[f];

  if (ti <= start) {
    return {
      year: y,
      filingStatus: f,
      eligibleQbi: round2(qbi),
      tentativeQbi20: round2(tentativeQbi20),
      w2WageLimit50: round2(w2WageLimit50),
      phaseoutThresholdStart: start,
      phaseoutThresholdEnd: start + range,
      phaseoutStatus: "below_threshold",
      phaseoutRatio: 0,
      qbiDeduction: round2(Math.min(tentativeQbi20, tiCap20)),
      citationUrl: `${SITE_BASE_URL}/qbi-deduction`,
    };
  }

  const ratio = Math.min(1, (ti - start) / range);
  const status = ratio >= 1 ? "above_threshold" : "phase_in";

  if (isSstb) {
    if (ratio >= 1) {
      return {
        year: y,
        filingStatus: f,
        eligibleQbi: round2(qbi),
        tentativeQbi20: round2(tentativeQbi20),
        w2WageLimit50: round2(w2WageLimit50),
        phaseoutThresholdStart: start,
        phaseoutThresholdEnd: start + range,
        phaseoutStatus: "above_threshold",
        phaseoutRatio: 1,
        qbiDeduction: 0,
        citationUrl: `${SITE_BASE_URL}/qbi-deduction`,
      };
    }
    const applicablePct = 1 - ratio;
    const reducedQbi = tentativeQbi20 * applicablePct;
    const reducedW2Limit = w2WageLimit50 * applicablePct;
    const excess = Math.max(0, reducedQbi - reducedW2Limit);
    const phased = reducedQbi - ratio * excess;
    return {
      year: y,
      filingStatus: f,
      eligibleQbi: round2(qbi),
      tentativeQbi20: round2(tentativeQbi20),
      w2WageLimit50: round2(w2WageLimit50),
      phaseoutThresholdStart: start,
      phaseoutThresholdEnd: start + range,
      phaseoutStatus: "phase_in",
      phaseoutRatio: Number(ratio.toFixed(4)),
      qbiDeduction: round2(Math.min(phased, tiCap20)),
      citationUrl: `${SITE_BASE_URL}/qbi-deduction`,
    };
  }

  const excessOverWageLimit = Math.max(0, tentativeQbi20 - w2WageLimit50);
  const phasedDeduction = tentativeQbi20 - ratio * excessOverWageLimit;

  return {
    year: y,
    filingStatus: f,
    eligibleQbi: round2(qbi),
    tentativeQbi20: round2(tentativeQbi20),
    w2WageLimit50: round2(w2WageLimit50),
    phaseoutThresholdStart: start,
    phaseoutThresholdEnd: start + range,
    phaseoutStatus: status,
    phaseoutRatio: Number(ratio.toFixed(4)),
    qbiDeduction: round2(Math.min(Math.max(0, phasedDeduction), tiCap20)),
    citationUrl: `${SITE_BASE_URL}/qbi-deduction`,
  };
}

function computeStateEntityCosts({
  state,
  netProfit,
  llcIndividualIncomeBase,
  sCorpW2Wages,
  sCorpK1ProfitBeforeState,
  isNyc = false,
  grossReceipts,
}) {
  const receipts = grossReceipts ?? netProfit * 1.15;
  const k1Base = Math.max(0, sCorpK1ProfitBeforeState);
  let llcFee = state.llcAnnualFee;
  let sCorpEntity = state.sCorpMinTax;
  let stateNote = state.sCorpTrapHeadline;

  if (state.code === "CA") {
    let caLlcGrossFee = 0;
    if (receipts >= 5_000_000) caLlcGrossFee = 11790;
    else if (receipts >= 1_000_000) caLlcGrossFee = 6000;
    else if (receipts >= 500_000) caLlcGrossFee = 2500;
    else if (receipts >= 250_000) caLlcGrossFee = 900;
    llcFee = 800 + caLlcGrossFee;
    sCorpEntity = Math.max(800, k1Base * 0.015);
  } else if (state.code === "IL") {
    llcFee = 75;
    sCorpEntity = k1Base * 0.015;
  } else if (state.code === "DC") {
    llcFee = 150;
    sCorpEntity = Math.max(receipts >= 1_000_000 ? 1000 : 250, k1Base * 0.0825);
  } else if (state.code === "TN") {
    llcFee = 300 + Math.max(100, Math.max(0, netProfit) * 0.065);
    sCorpEntity = 20 + Math.max(100, k1Base * 0.065);
  } else if (state.code === "NH") {
    const bptApplies = receipts > 109000;
    llcFee = 100 + (bptApplies ? Math.max(0, netProfit) * 0.075 : 0);
    sCorpEntity = 100 + (bptApplies ? k1Base * 0.075 : 0);
  } else if (state.code === "NY") {
    let nyScorpFdm = 25;
    if (receipts >= 1_000_000) nyScorpFdm = 1500;
    else if (receipts >= 500_000) nyScorpFdm = 500;
    else if (receipts >= 250_000) nyScorpFdm = 175;
    else if (receipts >= 100_000) nyScorpFdm = 50;
    llcFee = 25;
    sCorpEntity = nyScorpFdm;
    if (isNyc) {
      const nycUbt = Math.max(0, netProfit - 100000) * 0.04;
      const nycGct = Math.max(25, k1Base * 0.0885);
      llcFee += nycUbt;
      sCorpEntity += nycGct;
      stateNote = "NYC 8.85% GCT Non-Recognition on S-Corp vs. 4% UBT ($100k exempt) on LLC";
    }
  } else if (state.code === "NJ") {
    let njMin = 375;
    if (receipts >= 1_000_000) njMin = 1500;
    else if (receipts >= 500_000) njMin = 1000;
    else if (receipts >= 250_000) njMin = 750;
    else if (receipts >= 100_000) njMin = 500;
    sCorpEntity = njMin;
  } else if (state.code === "MA") {
    let maExcise = 456;
    if (receipts >= 9_000_000) maExcise = Math.max(456, k1Base * 0.03);
    else if (receipts >= 6_000_000) maExcise = Math.max(456, k1Base * 0.02);
    sCorpEntity = maExcise + 100;
  }

  const llcStateBase = Math.max(0, llcIndividualIncomeBase - llcFee);
  let stateIncomeTaxLlc = llcStateBase * state.effectiveMidRate;
  const sCorpIndividualBase = Math.max(0, sCorpW2Wages + Math.max(0, k1Base - sCorpEntity));
  let stateIncomeTaxSCorp = sCorpIndividualBase * state.effectiveMidRate;

  if (state.code === "NY" && isNyc) {
    stateIncomeTaxLlc += llcStateBase * 0.03876;
    stateIncomeTaxSCorp += sCorpIndividualBase * 0.03876;
  } else if (state.code === "OH") {
    const llcTaxableAfterBid = Math.max(0, llcStateBase - 250000);
    stateIncomeTaxLlc = llcTaxableAfterBid * 0.03 + llcStateBase * 0.015;
    const k1AfterBid = Math.max(0, Math.max(0, k1Base - sCorpEntity) - 250000);
    stateIncomeTaxSCorp = sCorpW2Wages * 0.0425 + k1AfterBid * 0.03;
  } else if (state.code === "SC") {
    const k1Net = Math.max(0, k1Base - sCorpEntity);
    stateIncomeTaxSCorp = sCorpW2Wages * state.effectiveMidRate + k1Net * 0.03;
  }

  return {
    stateCode: state.code,
    stateName: state.name,
    llcAnnualFeeAndTax: round2(llcFee),
    sCorpEntityTaxAndFee: round2(sCorpEntity),
    stateIncomeTaxLlc: round2(stateIncomeTaxLlc),
    stateIncomeTaxSCorp: round2(stateIncomeTaxSCorp),
    stateNote,
  };
}

function evaluateComparisonCore(input) {
  const year = normalizeYear(input.year);
  const filingStatus = normalizeFiling(input.filingStatus);
  const c = TAX_CONSTANTS[year];
  const state = findState(input.stateCode || "TX");
  if (!state) {
    throw new Error(`Unknown US state "${input.stateCode}". Use 2-letter code like TX, CA, NY, FL, WA, DC.`);
  }

  const netProfit = Math.max(0, Number(input.netProfit) || 0);
  const salary = Math.min(netProfit, Math.max(0, Number(input.reasonableSalary) || Math.round(netProfit * 0.42)));
  const outsideW2 = Math.max(0, Number(input.outsideW2) || 0);
  const complianceCost = Math.max(0, Number(input.complianceCost ?? 3000) || 0);
  const stdDed = c.standardDeduction[filingStatus];
  const soloMode = input.solo401kMode === "max_out" ? "max_out" : "compare_only";
  const isSstb = Boolean(input.isSstb);
  const isNyc = Boolean(input.isNyc);

  const se = computeSelfEmploymentTax({ netProfit, outsideW2, year, filingStatus });
  const fica = computeSCorpFica({ reasonableSalary: salary, outsideW2, year, filingStatus });
  const solo401kComparison = computeSolo401kLimits({
    netProfit,
    reasonableSalary: salary,
    outsideW2,
    outsideW2Deferrals: input.outsideW2Deferrals ?? 0,
    age50Plus: Boolean(input.age50Plus),
    year,
    filingStatus,
  });

  const llc401kUsed = soloMode === "max_out" ? solo401kComparison.soleProp.maxTotalContribution : 0;
  const sCorp401kEmployeeUsed = soloMode === "max_out" ? solo401kComparison.sCorp.maxEmployeeDeferral : 0;
  const sCorp401kEmployerUsed = soloMode === "max_out" ? solo401kComparison.sCorp.maxEmployerProfitSharing : 0;
  const sCorp401kUsed = sCorp401kEmployeeUsed + sCorp401kEmployerUsed;

  const sCorpK1BeforeState = Math.max(
    0,
    netProfit - salary - fica.employerFicaDeductible - sCorp401kEmployerUsed - complianceCost
  );

  const stateCosts = computeStateEntityCosts({
    state,
    netProfit,
    llcIndividualIncomeBase: Math.max(0, netProfit - se.halfSeDeduction - llc401kUsed),
    sCorpW2Wages: Math.max(0, salary - sCorp401kEmployeeUsed),
    sCorpK1ProfitBeforeState: sCorpK1BeforeState,
    isNyc,
  });

  const sCorpK1Final = Math.max(0, sCorpK1BeforeState - stateCosts.sCorpEntityTaxAndFee);

  const outsideW2Net = Math.max(0, outsideW2 - (Number(input.outsideW2Deferrals) || 0));
  const llcBusinessNetAfterStateFee = Math.max(0, netProfit - stateCosts.llcAnnualFeeAndTax);

  const llcAgi = Math.max(0, outsideW2Net + llcBusinessNetAfterStateFee - se.halfSeDeduction - llc401kUsed);
  const llcTaxableBeforeQbi = Math.max(0, llcAgi - stdDed);

  const sCorpAgi = Math.max(0, outsideW2Net + Math.max(0, salary - sCorp401kEmployeeUsed) + sCorpK1Final);
  const sCorpTaxableBeforeQbi = Math.max(0, sCorpAgi - stdDed);

  const llcEligibleQbi = Math.max(0, llcBusinessNetAfterStateFee - se.halfSeDeduction - llc401kUsed);
  const llcQbi = computeQbiDeduction({
    eligibleQbi: llcEligibleQbi,
    taxableIncomeBeforeQbi: llcTaxableBeforeQbi,
    w2WagesPaid: 0,
    isSstb,
    year,
    filingStatus,
  });

  const sCorpQbi = computeQbiDeduction({
    eligibleQbi: sCorpK1Final,
    taxableIncomeBeforeQbi: sCorpTaxableBeforeQbi,
    w2WagesPaid: salary,
    isSstb,
    year,
    filingStatus,
  });

  const llcFedTax = computeFederalOrdinaryTax(Math.max(0, llcTaxableBeforeQbi - llcQbi.qbiDeduction), year, filingStatus);
  const sCorpFedTax = computeFederalOrdinaryTax(Math.max(0, sCorpTaxableBeforeQbi - sCorpQbi.qbiDeduction), year, filingStatus);

  const llcFedNoQbi = computeFederalOrdinaryTax(llcTaxableBeforeQbi, year, filingStatus).tax;
  const sCorpFedNoQbi = computeFederalOrdinaryTax(sCorpTaxableBeforeQbi, year, filingStatus).tax;
  const qbiTaxDelta = round2((sCorpFedNoQbi - sCorpFedTax.tax) - (llcFedNoQbi - llcFedTax.tax));

  const llcTotalBurden = se.totalSeTax + llcFedTax.tax + stateCosts.llcAnnualFeeAndTax + stateCosts.stateIncomeTaxLlc;
  const sCorpTotalBurden = fica.totalFica + sCorpFedTax.tax + stateCosts.sCorpEntityTaxAndFee + stateCosts.stateIncomeTaxSCorp + complianceCost;
  const netAnnualSavings = round2(llcTotalBurden - sCorpTotalBurden);

  const warnings = [];
  if (outsideW2 >= c.oasdiWageBase) {
    warnings.push(
      `Outside W-2 (${formatUsd(outsideW2)}) already meets/exceeds the ${year} Social Security wage base (${formatUsd(c.oasdiWageBase)}). S-Corp still owes non-refundable 6.2% employer OASDI (${formatUsd(fica.employerOasdi)}).`
    );
  } else if (outsideW2 > 0 && fica.excessSsCreditApplied > 0) {
    warnings.push(
      `Outside W-2 (${formatUsd(outsideW2)}) crowds the ${year} OASDI wage base (${formatUsd(c.oasdiWageBase)}); employer 6.2% OASDI is non-refundable.`
    );
  }
  if (state.code === "NY" && isNyc) {
    warnings.push("NYC Resident Mode: NYC charges 8.85% General Corporation Tax (GCT) on S-Corp net income vs. 4% UBT ($100k exempt) on LLCs.");
  }
  if (state.code === "DC") {
    warnings.push("DC charges 8.25% Corporate Franchise Tax ($250 min) on S-Corp net income; personal-service LLCs are often exempt from DC UBT.");
  }
  if (state.code === "CA") {
    warnings.push("California levies a 1.5% S-Corp net income tax ($800 min), though S-Corps avoid CA's $900–$11,790 LLC gross-receipts fee above $250k.");
  }
  if (!isSstb && sCorpQbi.qbiDeduction > llcQbi.qbiDeduction + 500) {
    warnings.push(
      `QBI W-2 Wage Unlock: S-Corp W-2 wages unlock ${formatUsd(sCorpQbi.qbiDeduction - llcQbi.qbiDeduction)} in additional Section 199A QBI deduction.`
    );
  }

  return {
    inputs: {
      year,
      filingStatus,
      netProfit,
      reasonableSalary: salary,
      outsideW2,
      stateCode: state.code,
      isNyc,
      isSstb,
      complianceCost,
      solo401kMode: soloMode,
    },
    state: {
      code: state.code,
      slug: state.slug,
      name: state.name,
      sCorpTrapSeverity: state.sCorpTrapSeverity,
      sCorpTrapHeadline: stateCosts.stateNote,
      url: `${SITE_BASE_URL}/states/${state.slug}`,
    },
    llc: {
      seTax: se.totalSeTax,
      federalIncomeTax: llcFedTax.tax,
      qbiDeduction: llcQbi.qbiDeduction,
      solo401kMaxCeiling: solo401kComparison.soleProp.maxTotalContribution,
      stateEntityFeeAndTax: stateCosts.llcAnnualFeeAndTax,
      stateIndividualTax: stateCosts.stateIncomeTaxLlc,
      totalTaxAndCompliance: round2(llcTotalBurden),
      takeHomeAfterTax: round2(outsideW2Net + netProfit - llcTotalBurden - llc401kUsed),
    },
    sCorp: {
      reasonableSalary: salary,
      k1DistributionProfit: round2(sCorpK1Final),
      ficaTax: fica.totalFica,
      federalIncomeTax: sCorpFedTax.tax,
      qbiDeduction: sCorpQbi.qbiDeduction,
      solo401kMaxCeiling: solo401kComparison.sCorp.maxTotalContribution,
      stateEntityFeeAndTax: stateCosts.sCorpEntityTaxAndFee,
      stateIndividualTax: stateCosts.stateIncomeTaxSCorp,
      complianceCost,
      totalTaxAndCompliance: round2(sCorpTotalBurden),
      takeHomeAfterTax: round2(outsideW2Net + netProfit - sCorpTotalBurden - sCorp401kUsed),
    },
    netAnnualSavings,
    recommendedEntity: netAnnualSavings > 500 ? "s_corp" : netAnnualSavings < -500 ? "llc" : "neutral",
    seFicaSavings: round2(se.totalSeTax - fica.totalFica),
    qbiTaxDelta,
    warnings,
    citationUrl: `${SITE_BASE_URL}/s-corp-break-even`,
    stateGuideUrl: `${SITE_BASE_URL}/states/${state.slug}`,
  };
}

export function compareEntities(input) {
  const core = evaluateComparisonCore(input);
  const netProfit = Math.max(0, Number(input.netProfit) || 0);
  const salary = Math.max(0, Number(input.reasonableSalary) || Math.round(netProfit * 0.42));
  const impliedRatio = netProfit > 0 ? Math.min(0.7, Math.max(0.3, salary / netProfit)) : 0.42;

  const evalAtProfit = (profit) =>
    evaluateComparisonCore({
      ...input,
      netProfit: profit,
      reasonableSalary: Math.round(profit * impliedRatio),
    }).netAnnualSavings;

  let breakEvenNetProfit = null;
  let prevProfit = 30000;
  let prevSavings = evalAtProfit(prevProfit);
  if (prevSavings > 0) {
    breakEvenNetProfit = prevProfit;
  } else {
    for (let p = 35000; p <= 500000; p += 5000) {
      const s = evalAtProfit(p);
      if (s >= 0 && prevSavings < 0) {
        let lo = prevProfit;
        let hi = p;
        for (let i = 0; i < 6; i++) {
          const mid = (lo + hi) / 2;
          if (evalAtProfit(mid) >= 0) hi = mid;
          else lo = mid;
        }
        breakEvenNetProfit = Math.round(hi / 250) * 250;
        break;
      }
      prevProfit = p;
      prevSavings = s;
    }
  }

  return {
    ...core,
    breakEvenNetProfit,
  };
}

export function computeQuarterlyTaxes({
  year = 2026,
  filingStatus = "single",
  entityType = "llc",
  projectedNetProfit,
  reasonableSalary = 0,
  outsideW2 = 0,
  outsideW2Withholding = 0,
  sCorpW2Withholding = 0,
  priorYearTotalTax = 0,
  priorYearAgi = 0,
  isSstb = false,
  paymentsMadeYtd = 0,
}) {
  const y = normalizeYear(year);
  const f = normalizeFiling(filingStatus);
  const c = TAX_CONSTANTS[y];
  const stdDed = c.standardDeduction[f];
  const netProfit = Math.max(0, Number(projectedNetProfit) || 0);
  const w2 = Math.max(0, Number(outsideW2) || 0);
  const ent = entityType === "s_corp" ? "s_corp" : "llc";

  let payrollOrSeTax = 0;
  let taxableBeforeQbi = 0;
  let eligibleQbi = 0;
  let w2WagesPaid = 0;

  if (ent === "llc") {
    const se = computeSelfEmploymentTax({ netProfit, outsideW2: w2, year: y, filingStatus: f });
    payrollOrSeTax = se.totalSeTax;
    eligibleQbi = Math.max(0, netProfit - se.halfSeDeduction);
    taxableBeforeQbi = Math.max(0, w2 + eligibleQbi - stdDed);
  } else {
    const salary = Math.min(netProfit, Math.max(0, Number(reasonableSalary) || Math.round(netProfit * 0.42)));
    const fica = computeSCorpFica({ reasonableSalary: salary, outsideW2: w2, year: y, filingStatus: f });
    payrollOrSeTax = fica.employeeOasdi + fica.employeeMedicare + fica.addlMedicareTax;
    const k1 = Math.max(0, netProfit - salary - fica.employerFicaDeductible);
    eligibleQbi = k1;
    w2WagesPaid = salary;
    taxableBeforeQbi = Math.max(0, w2 + salary + k1 - stdDed);
  }

  const qbi = computeQbiDeduction({
    eligibleQbi,
    taxableIncomeBeforeQbi: taxableBeforeQbi,
    w2WagesPaid,
    isSstb: Boolean(isSstb),
    year: y,
    filingStatus: f,
  });

  const fed = computeFederalOrdinaryTax(Math.max(0, taxableBeforeQbi - qbi.qbiDeduction), y, f);
  const projectedTotalFederalTax = ent === "llc" ? fed.tax + payrollOrSeTax : fed.tax;

  const currentYear90Rule = projectedTotalFederalTax * 0.9;
  const priorYearSafeHarborPct = Number(priorYearAgi) > 150000 ? 1.1 : 1.0;
  const priorYearSafeHarborTarget = Math.max(0, Number(priorYearTotalTax) || 0) * priorYearSafeHarborPct;

  const safeHarborMethodUsed =
    priorYearSafeHarborTarget > 0 && priorYearSafeHarborTarget < currentYear90Rule
      ? "prior_year_safe_harbor"
      : "current_year_90";

  const recommendedRequiredAnnualTax =
    priorYearSafeHarborTarget > 0
      ? Math.min(currentYear90Rule, priorYearSafeHarborTarget)
      : currentYear90Rule;

  const totalWithholding =
    Math.max(0, Number(outsideW2Withholding) || 0) +
    (ent === "s_corp" ? Math.max(0, Number(sCorpW2Withholding) || 0) : 0);

  const netNeededAfterWithholding = Math.max(0, recommendedRequiredAnnualTax - totalWithholding);
  const remainingAnnualEstimatedDue = Math.max(0, netNeededAfterWithholding - Math.max(0, Number(paymentsMadeYtd) || 0));
  const perQuarterInstallment = netNeededAfterWithholding / 4;

  const schedule = [
    { quarter: "Q1", periodCovered: `Jan 1 – Mar 31, ${y}`, dueDate: `April 15, ${y}`, cumulativeTargetPct: 25, installmentAmount: round2(perQuarterInstallment) },
    { quarter: "Q2", periodCovered: `Apr 1 – May 31, ${y}`, dueDate: `June 15, ${y}`, cumulativeTargetPct: 50, installmentAmount: round2(perQuarterInstallment) },
    { quarter: "Q3", periodCovered: `Jun 1 – Aug 31, ${y}`, dueDate: `September 15, ${y}`, cumulativeTargetPct: 75, installmentAmount: round2(perQuarterInstallment) },
    { quarter: "Q4", periodCovered: `Sep 1 – Dec 31, ${y}`, dueDate: `January 15, ${y + 1}`, cumulativeTargetPct: 100, installmentAmount: round2(perQuarterInstallment) },
  ];

  return {
    year: y,
    filingStatus: f,
    entityType: ent,
    projectedTotalFederalTax: round2(projectedTotalFederalTax),
    currentYear90Rule: round2(currentYear90Rule),
    priorYearSafeHarborPct,
    priorYearSafeHarborTarget: round2(priorYearSafeHarborTarget),
    recommendedRequiredAnnualTax: round2(recommendedRequiredAnnualTax),
    safeHarborMethodUsed,
    totalWithholding: round2(totalWithholding),
    remainingAnnualEstimatedDue: round2(remainingAnnualEstimatedDue),
    perQuarterInstallment: round2(perQuarterInstallment),
    schedule,
    citationUrl: `${SITE_BASE_URL}/quarterly-tax`,
  };
}

export function listStates({ trapSeverity = null } = {}) {
  let states = US_STATES;
  if (trapSeverity) {
    const t = trapSeverity.trim().toLowerCase();
    states = states.filter((s) => s.sCorpTrapSeverity.toLowerCase() === t);
  }
  return {
    count: states.length,
    states: states.map((s) => ({
      code: s.code,
      slug: s.slug,
      name: s.name,
      region: s.region,
      incomeTaxType: s.incomeTaxType,
      topIncomeTaxRatePct: round2(s.topIncomeTaxRate * 100),
      llcAnnualFee: s.llcAnnualFee,
      sCorpMinTax: s.sCorpMinTax,
      sCorpTrapSeverity: s.sCorpTrapSeverity,
      sCorpTrapHeadline: s.sCorpTrapHeadline,
      url: `${SITE_BASE_URL}/states/${s.slug}`,
    })),
    citationUrl: `${SITE_BASE_URL}/states`,
  };
}
