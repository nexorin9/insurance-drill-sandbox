# Medical Insurance Self-Inspection Drill Sandbox

Inverts the standard medical insurance reconciliation flow ("self-check → appeal → reconsideration") to build a medical insurance bureau audit rule simulator. Input desensitized settlement data and audit rule configuration, output a list of rejection-prone cases with remediation priority, helping the medical insurance office proactively remediate before submission and reduce rejection rates.

## Project Background

Why medical insurance self-inspection drills are necessary:

- **Reduce rejection risk**: Proactively identify rejection-prone cases before submitting medical insurance settlement data, eliminating problems at the萌芽 stage
- **Save remediation costs**: Proactive self-check and remediation is more cost-effective and efficient than post-hoc appeals and reconsiderations
- **Improve compliance awareness**: Through drills, business personnel can more intuitively understand medical insurance audit rules
- **Simulate audit logic**: This tool simulates the audit rules of the medical insurance bureau, helping hospitals anticipate potential rejection scenarios

## Core Features

| Module | Description |
|--------|-------------|
| Rule Configuration Management | Supports JSON/YAML format medical insurance audit rules, with 23 built-in simulation rules |
| Settlement Data Loading | Supports CSV, JSON, Excel (xlsx/xls) multi-format data reading |
| json-logic Rule Engine | Flexible condition matching based on json-logic standard |
| Drill Evaluator | Calculates rejection risk score (high/medium/low), generates remediation suggestions |
| HTML Report Generation | Visual drill reports with pie charts, bar charts, radar charts |
| CLI Interactive Tool | Interactive menu + command-line parameter dual mode |
| Department Risk Analysis | Aggregates risk by department, supports horizontal comparison and trend tracking |
| Preset Scenario Management | Supports DRG weight, surgery matching, drug abuse and other special drills |
| Plugin System | Supports extending custom rule packages |
| Multiple Export Formats | Supports HTML, CSV, JSON, PDF (optional) export |

## Technical Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        CLI Interactive Layer                │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │  Menu       │  │  Args Parser  │  │  Config Manager  │  │
│  └─────────────┘  └──────────────┘  └──────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────┐
│                        Core Engine Layer                    │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │  Rule Engine│  │  Drill       │  │  Dept Analyzer   │  │
│  │  (json-    │  │  Evaluator   │  │  (Risk          │  │
│  │  logic)    │  │              │  │  Aggregation)   │  │
│  └─────────────┘  └──────────────┘  └──────────────────┘  │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │  Rule Config│  │  Scenario    │  │  Plugin Manager │  │
│  │  Manager    │  │  Manager     │  │                │  │
│  └─────────────┘  └──────────────┘  └──────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────┐
│                        Report Output Layer                   │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │  HTML Report│  │  JSON Export │  │  PDF Export     │  │
│  │  Generator  │  │              │  │  (Optional Dep) │  │
│  └─────────────┘  └──────────────┘  └──────────────────┘  │
│  ┌─────────────┐  ┌──────────────┐                       │
│  │  CSV Export │  │  History     │                       │
│  │             │  │  Tracker     │                       │
│  └─────────────┘  └──────────────┘                       │
└─────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────┐
│                        Data Layer                           │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │  CSV Loader │  │  JSON Loader │  │  Excel Loader   │  │
│  └─────────────┘  └──────────────┘  └──────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

## Directory Structure

```
insurance-drill-sandbox/
├── src/
│   ├── cli/          # CLI interactive tool
│   │   ├── cli.ts         # Main entry
│   │   ├── args-parser.ts # Args parser
│   │   ├── config-manager.ts  # Config manager
│   │   ├── dashboard.ts   # Command dashboard
│   │   └── printer.ts     # Formatted output
│   ├── data/         # Data loaders
│   │   ├── csv-loader.ts
│   │   ├── json.loader.ts
│   │   ├── xlsx-loader.ts
│   │   └── factory.ts
│   ├── engine/       # Rule engine
│   │   ├── json-logic.ts  # json-logic implementation
│   │   ├── rule-engine.ts # Rule matching
│   │   ├── rule-config.ts # Rule config management
│   │   ├── plugin-interface.ts  # Plugin interface
│   │   └── plugin-manager.ts    # Plugin manager
│   ├── reports/      # Report generators
│   │   ├── report-generator.ts   # HTML report
│   │   ├── json-exporter.ts      # JSON export
│   │   ├── pdf-generator.ts      # PDF export
│   │   └── history-manager.ts    # History tracker
│   ├── simulator/    # Drill evaluator
│   │   ├── drill-evaluator.ts    # Drill main engine
│   │   ├── risk-scorer.ts        # Risk scoring
│   │   ├── dept-analyzer.ts      # Department analysis
│   │   └── scenario-manager.ts   # Scenario manager
│   ├── types/        # Type definitions
│   │   ├── index.ts
│   │   ├── loader.types.ts
│   │   └── rule.types.ts
│   ├── errors/       # Custom errors
│   └── index.ts      # Main entry
├── data/
│   ├── sample/           # Sample settlement data
│   │   ├── sample-settlements.csv
│   │   └── data-dictionary.md
│   ├── rules/            # Rule configurations
│   │   ├── insurance-rules.json  # 23 built-in rules
│   │   └── rules-schema.json    # JSON Schema
│   ├── scenarios/        # Preset scenarios
│   └── plugins/         # Plugin directory
├── output/               # Report output directory
│   └── history/         # Historical records
├── __tests__/            # Test cases
│   ├── data/
│   ├── engine/
│   ├── simulator/
│   └── e2e/
└── README.md
```

## Quick Start

### Install Dependencies

```bash
npm install
```

### Prepare Data

1. Place settlement data into `data/sample/` directory (supports CSV, JSON, Excel formats)
2. Place medical insurance rule configuration into `data/rules/` directory (built-in rules included, no extra config needed)

### Run Drill

```bash
# Interactive mode
npm run cli

# Command line mode (recommended)
npm run cli -- --input data/sample/sample-settlements.csv --rules data/rules/insurance-rules.json --output output/report.html
```

## CLI Command Reference

### Interactive Mode Menu

```
Medical Insurance Self-Inspection Drill Sandbox
Helps medical insurance office proactively remediate before submission, reduce rejection rate

1. Start Drill (load data+rules → run → generate report)
2. Load settlement data only
3. View rule list
4. Load preset scenario
5. Show help
0. Exit
```

### Command Line Arguments

| Argument | Description | Example |
|----------|-------------|---------|
| `--input, -i <file>` | Settlement data file path | `-i data/sample.csv` |
| `--rules, -r <file>` | Rule configuration file path | `-r data/rules/insurance-rules.json` |
| `--output, -o <file>` | Output report path | `-o output/report.html` |
| `--format, -f <format>` | Output format: html, csv, json | `-f html` |
| `--list-plugins` | List installed plugins | `--list-plugins` |
| `--install-plugin <file>` | Install plugin | `--install-plugin data/plugins/xxx.json` |
| `--export-pdf` | Also export PDF (requires dependencies) | `--export-pdf` |
| `--help, -h` | Show help | `--help` |

### Usage Examples

```bash
# Basic drill
npm run cli -- -i data/sample/sample-settlements.csv -r data/rules/insurance-rules.json

# Specify output path and format
npm run cli -- -i data/sample/sample-settlements.csv -r data/rules/insurance-rules.json -o output/my-report.html -f html

# Export JSON format
npm run cli -- -i data/sample/sample-settlements.csv -r data/rules/insurance-rules.json -o output/report.json -f json

# List installed plugins
npm run cli -- --list-plugins

# Install custom plugin
npm run cli -- --install-plugin data/plugins/drg-advanced-plugin.json

# Show help
npm run cli -- --help
```

### Sample Output

```
Medical Insurance Self-Inspection Drill Sandbox
===========================
[1/4] Loading settlement data: data/sample/sample-settlements.csv
✓ Successfully loaded 50 settlement records

[2/4] Loading rule configuration: data/rules/insurance-rules.json
✓ Successfully loaded 23 rules

[3/4] Running drill
Evaluating if settlement records comply with medical insurance standards...
✓ Drill completed

============================================
Drill Result Summary
============================================
Total records:    50
High risk:       8  (16.0%)
Medium risk:     15 (30.0%)
Low risk:        27 (54.0%)
Total deduction risk: ¥ 125,680

============================================
Top 3 High Risk Departments
============================================
1. Cardiology     High risk 3 cases  Deduction risk ¥45,200
2. Orthopedics    High risk 2 cases  Deduction risk ¥32,100
3. Respiratory    High risk 2 cases  Deduction risk ¥28,900

============================================
Top 5 Susceptible Cases
============================================
#1  P001  Cardiology  Score 0.92  High risk  Triggered rules: DRG-001, DRG-002
#2  P012  Orthopedics  Score 0.88  High risk  Triggered rules: SUR-001, BILL-002
#3  P008  Respiratory  Score 0.85  High risk  Triggered rules: ANT-001, MED-001
...

✓ HTML report generated: output/report.html
```

## Rule Configuration Format

### Rule Structure

```json
{
  "ruleId": "DRG-001",
  "name": "DRG weight out of range",
  "category": "drg",
  "description": "When DRG weight exceeds the normal range for the disease group, medical insurance may reject payment",
  "condition": {
    "and": [
      { "!=": [{ "var": "drgCode" }, null] },
      { ">": [{ "var": "totalAmount" }, 50000] }
    ]
  },
  "deductionRate": 0.3,
  "severity": 4,
  "recommendation": "Check if DRG grouping is correct, confirm weight settings comply with medical insurance regulations",
  "enabled": true
}
```

### Field Description

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| ruleId | string | Yes | Unique rule identifier, format: category-sequence |
| name | string | Yes | Rule name |
| category | string | Yes | Rule category: drg/surgery/medication/billing/material/diagnosis/imaging/service/anesthesia/pathology |
| description | string | Yes | Rule description |
| condition | object | Yes | json-logic format condition expression |
| deductionRate | number | Yes | Deduction rate (0-1) |
| severity | integer | Yes | Severity (1-5, 5 is most severe) |
| recommendation | string | Yes | Remediation suggestion |
| enabled | boolean | Yes | Whether enabled |

### Supported Operators

| Operator | Description | Example |
|----------|-------------|---------|
| `==`, `!=` | Equal/not equal | `{ "==": [{ "var": "status" }, "active"] }` |
| `>`, `<`, `>=`, `<=` | Comparison | `{ ">": [{ "var": "amount" }, 1000] }` |
| `and`, `or`, `not` | Logical operations | `{ "and": [...] }` |
| `in`, `nin` | Include/exclude | `{ "in": [{ "var": "code" }, ["A", "B"]] }` |
| `some` | Array traversal | Check if certain items exist in billing items |
| `var` | Variable reference | `{ "var": "totalAmount" }` |

### JSON Schema

See `data/rules/rules-schema.json`

## Drill Result Interpretation

### Risk Levels

| Level | Score Range | Description | Handling Suggestion |
|-------|-------------|-------------|-------------------|
| High risk (high) | ≥ 0.7 | Extremely high rejection risk, requires immediate remediation | Prioritize handling, suspend submission if necessary |
| Medium risk (medium) | ≥ 0.4 | Some risk exists, needs attention | Verify before submission, or communicate with medical insurance in advance |
| Low risk (low) | < 0.4 | Basically compliant, can submit normally | Standard process |

### Score Calculation Formula

```
Risk Score = Σ(Triggered Rule Severity × Deduction Rate × Amount Coefficient)
Amount Coefficient = ln(totalAmount / 10000 + 1) / 10  (normalized to 0-1)
```

### Report Content

HTML report includes:

- **Overall Overview**: High/medium/low risk distribution pie chart
- **Department Risk Ranking**: Top 10 high-risk departments table
- **Department Risk Radar Chart**: Multi-dimensional comparison (violation count, total deduction risk, case count, high-risk proportion)
- **Susceptible Case Details**: Expandable to view specific violation details
- **Risk Trends**: Historical drill data comparison (if available)
- **Export Function**: CSV export, print-friendly styling

## Development Guide

```bash
# Build
npm run build

# Test
npm run test

# Type check
npx tsc --noEmit

# Run CLI standalone
npm run cli

# Run directly with ts-node (development mode)
npx ts-node --esm src/cli/cli.ts
```

## FAQ

**Q: What data formats are supported?**
A: Supports CSV, JSON, Excel (.xlsx, .xls) three formats. CSV and JSON are recommended.

**Q: How to add custom rules?**
A: Create a rule configuration file (JSON format) in the `data/rules/` directory, or install a plugin package via `--install-plugin`.

**Q: What export formats does the report support?**
A: Supports HTML (default), CSV, JSON three formats. PDF export requires optional dependency `html-pdf-node`.

**Q: How to install PDF export functionality?**
A: Run `npm install html-pdf-node --save-optional`. Use `--export-pdf` argument to export PDF after installation.

**Q: What to do if drill results are empty?**
A: Check if the data file exists and format is correct. Ensure settlement records contain required fields (totalAmount, billingItems, etc.).

**Q: How to understand json-logic condition expressions?**
A: json-logic is a JSON-format rule expression standard. For example `{"and": [{">": [{"var": "amount"}, 100]}]}` means `amount > 100`. See https://jsonlogic.com/

**Q: How to use the plugin system?**
A: A plugin is a JSON file containing rule sets or custom evaluation functions. Use `--install-plugin <file>` to install.

**Q: How to perform department horizontal comparison?**
A: The HTML report includes a department risk radar chart for intuitive comparison of risk distribution across departments.

**Q: What are preset scenarios?**
A: Preset scenarios are pre-defined rule sets for special drills, such as DRG weight special, surgery diagnosis matching special, etc.

**Q: How to view historical drill records?**
A: Drill reports are automatically saved in `output/history/` directory. You can view trends through the timeline in the HTML report.

---

## Support the Author

If you find this project helpful, you're welcome to support the author!
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Currency | Address |
|----------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
