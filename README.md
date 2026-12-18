# `solotaxwise-mcp`

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen.svg)](https://nodejs.org)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](./package.json)

Open-source CLI and Model Context Protocol (MCP) server for **[SoloTaxWise](https://solotaxwise.com/)** — deterministic **2026 & 2027** US freelancer, 1099 contractor, and indie developer tax modeling: Schedule SE self-employment tax, IRS Form 1040-ES quarterly safe harbor, Section 199A QBI 20% deduction, Solo 401(k) ceilings, and 50-state (plus DC & NYC) LLC vs. S-Corp break-even analysis.

> Built directly on the verified 2026/2027 IRS Rev. Proc. / OBBBA tax engine powering [SoloTaxWise.com](https://solotaxwise.com/). Zero external runtime dependencies, works completely offline, and links directly to interactive state & federal calculators.

## Features

- **Schedule SE Self-Employment Tax** — Models the 92.35% SE net earnings factor, 2026 ($184,500) & 2027 ($192,300) OASDI wage base, outside W-2 crowding, 0.9% Additional Medicare, and 50% deductible half ([SE Tax Calculator](https://solotaxwise.com/self-employment-tax)).
- **Form 1040-ES Quarterly Safe Harbor** — Compares 90% current-year liability vs. 100%/110% prior-year safe harbor (AGI > $150k rule) and outputs exact Q1–Q4 IRS due dates ([Quarterly Tax Calculator](https://solotaxwise.com/quarterly-tax)).
- **Section 199A QBI Deduction** — Handles 2026/2027 taxable income phase-ins, SSTB phaseouts, and S-Corp 50% W-2 wage limit unlocks ([QBI Calculator](https://solotaxwise.com/qbi-deduction)).
- **Solo 401(k) Ceilings** — Compares 2026 ($24,500 / $72,000) & 2027 ($25,000 / $73,500) Sole Prop vs. S-Corp contribution ceilings including age 50+ catch-up ([Solo 401(k) Calculator](https://solotaxwise.com/solo-401k)).
- **50-State + DC + NYC S-Corp Break-Even** — Catches real state-level S-Corp traps (CA 1.5%/$800 min, NYC 8.85% GCT non-recognition vs. 4% UBT, DC 8.25% Corporate Franchise Tax, IL 1.5% PPRT, OH $250k BID) and binary-searches exact break-even net profit ([S-Corp Break-Even Calculator](https://solotaxwise.com/s-corp-break-even)).

## Installation & Quickstart

```bash
# Run CLI commands without global install
npx -y solotaxwise-mcp scorp-breakeven --profit 180000 --salary 75000 --state CA

# Or install globally
npm install -g solotaxwise-mcp
solotaxwise se-tax --profit 150000 --year 2026
```

## CLI Usage & Real Output

### 1. LLC vs. S-Corp Break-Even with State Trap Detection

```bash
solotaxwise-mcp scorp-breakeven --profit 180000 --salary 75000 --state NY --nyc
```

```text
2026 LLC vs. S-Corp — New York ($180,000 Profit, $75,000 W-2 Salary)
LLC Total Burden:        $67,261 (SE Tax $25,433, Fed $21,006, State $20,822)
S-Corp Total Burden:     $64,066 (FICA $11,475, Fed $23,571, State $26,020, Compliance $3,000)
Net S-Corp Savings:      +$3,195 -> Recommended: s_corp
S-Corp Break-Even Profit: $95,750

State / IRS Traps:
  ! NYC Resident Mode: NYC charges 8.85% General Corporation Tax (GCT) on S-Corp net income vs. 4% UBT ($100k exempt) on LLCs.

Break-even model:        https://solotaxwise.com/s-corp-break-even
State tax rules:         https://solotaxwise.com/states/new-york
```

### 2. IRS Form 1040-ES Quarterly Estimated Tax Schedule

```bash
solotaxwise-mcp quarterly --profit 160000 --prior-tax 32000 --prior-agi 165000
```

```text
2026 Quarterly Estimated Tax (LLC, SINGLE)
Projected Federal Tax:   $40,664
90% Current Year Rule:   $36,597
Prior-Year Safe Harbor:  $35,200 (110%)
Method Selected:         prior_year_safe_harbor
Per-Quarter Installment: $8,800

  Q1 | Due April 15, 2026     | $8,800
  Q2 | Due June 15, 2026      | $8,800
  Q3 | Due September 15, 2026 | $8,800
  Q4 | Due January 15, 2027   | $8,800

Interactive calculator:  https://solotaxwise.com/quarterly-tax
```

### 3. Machine-Readable JSON Output

Every CLI command supports `--json`:

```bash
solotaxwise-mcp se-tax --profit 150000 --json
solotaxwise-mcp solo401k --profit 200000 --salary 85000 --json
solotaxwise-mcp states --trap high --json
```

## MCP Server Configuration

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "solotaxwise": {
      "command": "npx",
      "args": ["-y", "solotaxwise-mcp"]
    }
  }
}
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "solotaxwise": {
      "command": "npx",
      "args": ["-y", "solotaxwise-mcp"]
    }
  }
}
```

### VS Code (`.vscode/mcp.json`)

```json
{
  "servers": {
    "solotaxwise": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "solotaxwise-mcp"]
    }
  }
}
```

## MCP Tools

| Tool | Description | Reference Calculator |
| :--- | :--- | :--- |
| `calculate_self_employment_tax` | Schedule SE OASDI, Medicare, 0.9% Add'l Medicare & 50% deduction with W-2 cap awareness | [solotaxwise.com/self-employment-tax](https://solotaxwise.com/self-employment-tax) |
| `calculate_quarterly_estimated_tax` | Form 1040-ES safe harbor (90% current vs. 100%/110% prior year) and Q1–Q4 dates | [solotaxwise.com/quarterly-tax](https://solotaxwise.com/quarterly-tax) |
| `calculate_qbi_deduction` | Section 199A 20% QBI deduction with phase-in, SSTB rules & 50% W-2 wage limit | [solotaxwise.com/qbi-deduction](https://solotaxwise.com/qbi-deduction) |
| `calculate_solo_401k_limits` | 2026/2027 Sole Prop vs. S-Corp Solo 401(k) ceilings & age 50+ catch-up | [solotaxwise.com/solo-401k](https://solotaxwise.com/solo-401k) |
| `compare_llc_vs_scorp_breakeven` | Full 50-state + DC/NYC LLC vs. S-Corp comparison, state traps & exact break-even profit | [solotaxwise.com/s-corp-break-even](https://solotaxwise.com/s-corp-break-even) |

## Development & Testing

```bash
git clone https://github.com/usoftglobal/solotaxwise-mcp.git
cd solotaxwise-mcp
npm test
```

## Disclaimer & License

Educational tax estimation software — not CPA or legal advice. MIT License — see [LICENSE](./LICENSE). Interactive calculators and 50-state guides are maintained at **[solotaxwise.com](https://solotaxwise.com/)**.
