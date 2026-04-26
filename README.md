# 医保自检演练沙盘

将医保对账流程从「自查→申诉→复议」反转，构建医保局审核规则模拟器。输入脱敏结算数据和医保审核规则配置，输出易被拒付的案例清单和整改优先级，辅助医保办在提交前主动整改，降低拒付率。

## 项目背景

医保自检演练的必要性：

- **降低拒付风险**：在提交医保结算数据前，主动发现易被拒付的案例，将问题消灭在萌芽阶段
- **节省整改成本**：相比事后申诉和复议，前期自查整改的成本更低、效率更高
- **提升合规意识**：通过演练，业务人员可以更直观地理解医保审核规则
- **模拟审核逻辑**：本工具模拟医保局的审核规则，帮助医院提前预判可能的拒付情况

## 核心功能

| 模块 | 功能说明 |
|------|----------|
| 规则配置管理 | 支持 JSON/YAML 格式的医保审核规则配置，内置 23 条模拟规则 |
| 结算数据加载 | 支持 CSV、JSON、Excel（xlsx/xls）多格式数据读取 |
| json-logic 规则引擎 | 基于 json-logic 标准实现灵活的条件匹配 |
| 演练评估器 | 计算拒付风险评分（高/中/低三档），生成整改建议 |
| HTML 报告生成 | 可视化演练报告，支持饼图、柱状图、雷达图 |
| CLI 交互工具 | 交互式菜单 + 命令行参数双模式 |
| 科室风险分析 | 按科室聚合风险，支持横向对比和趋势追踪 |
| 预设场景管理 | 支持 DRG 权重、手术匹配、药品滥用等专项演练 |
| 插件系统 | 支持扩展自定义规则包 |
| 多种导出格式 | 支持 HTML、CSV、JSON、PDF（可选）导出 |

## 技术架构

```
┌─────────────────────────────────────────────────────────────┐
│                        CLI 交互层                            │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │  交互菜单   │  │  参数解析    │  │  配置管理        │   │
│  └─────────────┘  └──────────────┘  └──────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────┐
│                        核心引擎层                            │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │  规则引擎   │  │  演练评估器  │  │  科室分析器      │   │
│  │  (json-    │  │  (风险评分)  │  │  (风险聚合)      │   │
│  │  logic)    │  │              │  │                  │   │
│  └─────────────┘  └──────────────┘  └──────────────────┘   │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │  规则配置   │  │  场景管理    │  │  插件管理        │   │
│  │  管理器    │  │              │  │                  │   │
│  └─────────────┘  └──────────────┘  └──────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────┐
│                        报告输出层                            │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │  HTML 报告  │  │  JSON 导出   │  │  PDF 导出        │   │
│  │  生成器    │  │              │  │  (可选依赖)      │   │
│  └─────────────┘  └──────────────┘  └──────────────────┘   │
│  ┌─────────────┐  ┌──────────────┐                          │
│  │  CSV 导出   │  │  历史追踪    │                          │
│  └─────────────┘  └──────────────┘                          │
└─────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────┐
│                        数据层                               │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │  CSV 加载器 │  │  JSON 加载器 │  │  Excel 加载器    │   │
│  └─────────────┘  └──────────────┘  └──────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

## 目录结构

```
insurance-drill-sandbox/
├── src/
│   ├── cli/          # CLI 交互工具
│   │   ├── cli.ts         # 主入口
│   │   ├── args-parser.ts # 参数解析
│   │   ├── config-manager.ts  # 配置管理
│   │   ├── dashboard.ts   # 命令行看板
│   │   └── printer.ts     # 格式化输出
│   ├── data/         # 数据加载器
│   │   ├── csv.loader.ts
│   │   ├── json.loader.ts
│   │   ├── xlsx.loader.ts
│   │   └── factory.ts
│   ├── engine/       # 规则引擎
│   │   ├── json-logic.ts  # json-logic 实现
│   │   ├── rule-engine.ts # 规则匹配
│   │   ├── rule-config.ts # 规则配置管理
│   │   ├── plugin-interface.ts  # 插件接口
│   │   └── plugin-manager.ts    # 插件管理
│   ├── reports/      # 报告生成器
│   │   ├── report-generator.ts   # HTML 报告
│   │   ├── json-exporter.ts      # JSON 导出
│   │   ├── pdf-generator.ts      # PDF 导出
│   │   └── history-manager.ts    # 历史追踪
│   ├── simulator/    # 演练评估器
│   │   ├── drill-evaluator.ts    # 演练主引擎
│   │   ├── risk-scorer.ts        # 风险评分
│   │   ├── dept-analyzer.ts      # 科室分析
│   │   └── scenario-manager.ts   # 场景管理
│   ├── types/        # 类型定义
│   │   ├── index.ts
│   │   ├── loader.types.ts
│   │   └── rule.types.ts
│   ├── errors/       # 自定义错误
│   └── index.ts      # 主入口
├── data/
│   ├── sample/           # 示例结算数据
│   │   ├── sample-settlements.csv
│   │   └── data-dictionary.md
│   ├── rules/            # 规则配置
│   │   ├── insurance-rules.json  # 23 条内置规则
│   │   └── rules-schema.json    # JSON Schema
│   ├── scenarios/        # 预设场景
│   └── plugins/         # 插件目录
├── output/               # 报告输出目录
│   └── history/         # 历史记录
├── __tests__/            # 测试用例
│   ├── data/
│   ├── engine/
│   ├── simulator/
│   └── e2e/
└── README.md
```

## 快速开始

### 安装依赖

```bash
npm install
```

### 准备数据

1. 将结算数据放入 `data/sample/` 目录（支持 CSV、JSON、Excel 格式）
2. 将医保规则配置放入 `data/rules/` 目录（已有内置规则，无需额外配置）

### 运行演练

```bash
# 交互模式
npm run cli

# 命令行模式（推荐）
npm run cli -- --input data/sample/sample-settlements.csv --rules data/rules/insurance-rules.json --output output/report.html
```

## CLI 命令详解

### 交互模式菜单

```
医保自检演练沙盘
辅助医保办在提交前主动整改，降低拒付率

1. 开始演练（加载数据+规则→运行→生成报告）
2. 仅加载结算数据
3. 查看规则列表
4. 加载预设场景
5. 显示帮助
0. 退出
```

### 命令行参数

| 参数 | 说明 | 示例 |
|------|------|------|
| `--input, -i <文件>` | 结算数据文件路径 | `-i data/sample.csv` |
| `--rules, -r <文件>` | 规则配置文件路径 | `-r data/rules/insurance-rules.json` |
| `--output, -o <文件>` | 输出报告路径 | `-o output/report.html` |
| `--format, -f <格式>` | 输出格式：html, csv, json | `-f html` |
| `--list-plugins` | 列出已安装的插件 | `--list-plugins` |
| `--install-plugin <文件>` | 安装插件 | `--install-plugin data/plugins/xxx.json` |
| `--export-pdf` | 同时导出 PDF（需安装依赖） | `--export-pdf` |
| `--help, -h` | 显示帮助信息 | `--help` |

### 使用示例

```bash
# 基础演练
npm run cli -- -i data/sample/sample-settlements.csv -r data/rules/insurance-rules.json

# 指定输出路径和格式
npm run cli -- -i data/sample/sample-settlements.csv -r data/rules/insurance-rules.json -o output/my-report.html -f html

# 导出 JSON 格式
npm run cli -- -i data/sample/sample-settlements.csv -r data/rules/insurance-rules.json -o output/report.json -f json

# 列出已安装插件
npm run cli -- --list-plugins

# 安装自定义插件
npm run cli -- --install-plugin data/plugins/drg-advanced-plugin.json

# 查看帮助
npm run cli -- --help
```

### 示例输出

```
医保自检演练沙盘
===========================
[1/4] 加载结算数据: data/sample/sample-settlements.csv
✓ 成功加载 50 条结算记录

[2/4] 加载规则配置: data/rules/insurance-rules.json
✓ 成功加载 23 条规则

[3/4] 运行演练
评估结算记录是否符合医保规范...
✓ 演练完成

============================================
演练结果摘要
============================================
总记录数:    50
高风险:      8  (16.0%)
中风险:      15 (30.0%)
低风险:      27 (54.0%)
总扣款风险:  ¥ 125,680

============================================
Top 3 高风险科室
============================================
1. 心内科     高风险 3 例  扣款风险 ¥45,200
2. 骨科       高风险 2 例  扣款风险 ¥32,100
3. 呼吸科     高风险 2 例  扣款风险 ¥28,900

============================================
Top 5 易感案例
============================================
#1  P001  心内科  评分 0.92  高风险  触发规则: DRG-001, DRG-002
#2  P012  骨科    评分 0.88  高风险  触发规则: SUR-001, BILL-002
#3  P008  呼吸科  评分 0.85  高风险  触发规则: ANT-001, MED-001
...

✓ HTML 报告已生成: output/report.html
```

## 规则配置格式

### 规则结构

```json
{
  "ruleId": "DRG-001",
  "name": "DRG权重超限",
  "category": "drg",
  "description": "当DRG权重超过该病组的正常范围时，医保可能拒付",
  "condition": {
    "and": [
      { "!=": [{ "var": "drgCode" }, null] },
      { ">": [{ "var": "totalAmount" }, 50000] }
    ]
  },
  "deductionRate": 0.3,
  "severity": 4,
  "recommendation": "检查DRG分组是否正确，确认权重设置是否符合医保规定",
  "enabled": true
}
```

### 字段说明

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| ruleId | string | 是 | 规则唯一标识，格式：类别-序号 |
| name | string | 是 | 规则名称 |
| category | string | 是 | 规则类别：drg/surgery/medication/billing/material/diagnosis/imaging/service/anesthesia/pathology |
| description | string | 是 | 规则描述 |
| condition | object | 是 | json-logic 格式的条件表达式 |
| deductionRate | number | 是 | 扣款比例（0-1） |
| severity | integer | 是 | 严重程度（1-5，5最严重） |
| recommendation | string | 是 | 整改建议 |
| enabled | boolean | 是 | 是否启用 |

### 支持的操作符

| 操作符 | 说明 | 示例 |
|--------|------|------|
| `==`, `!=` | 相等/不等 | `{ "==": [{ "var": "status" }, "active"] }` |
| `>`, `<`, `>=`, `<=` | 比较 | `{ ">": [{ "var": "amount" }, 1000] }` |
| `and`, `or`, `not` | 逻辑运算 | `{ "and": [...] }` |
| `in`, `nin` | 包含/不包含 | `{ "in": [{ "var": "code" }, ["A", "B"]] }` |
| `some` | 数组遍历 | 检查计费项中是否存在某类项目 |
| `var` | 变量引用 | `{ "var": "totalAmount" }` |

### JSON Schema

详见 `data/rules/rules-schema.json`

## 演练结果解读

### 风险等级

| 等级 | 评分区间 | 说明 | 处理建议 |
|------|----------|------|----------|
| 高风险 (high) | ≥ 0.7 | 拒付风险极高，需立即整改 | 优先处理，必要时暂缓提交 |
| 中风险 (medium) | ≥ 0.4 | 存在一定风险，需关注 | 核实后提交，或提前与医保沟通 |
| 低风险 (low) | < 0.4 | 基本合规，可正常提交 | 常规流程 |

### 评分计算公式

```
风险评分 = Σ(触发规则严重程度 × 扣款比例 × 金额系数)
金额系数 = ln(totalAmount / 10000 + 1) / 10  (归一化到 0-1)
```

### 报告内容

HTML 报告包含以下内容：

- **总体概览**：高/中/低风险分布饼图
- **科室风险排行**：Top 10 高风险科室表格
- **科室风险雷达图**：多维度对比（违规数量、总扣款风险、案例数、高风险占比）
- **易感案例明细**：可点击展开查看具体违规详情
- **风险趋势**：历史演练数据对比（如有）
- **导出功能**：CSV 导出、打印友好样式

## 开发指南

```bash
# 构建
npm run build

# 测试
npm run test

# 类型检查
npx tsc --noEmit

# 单独运行 CLI
npm run cli

# 使用 ts-node 直接运行（开发模式）
npx ts-node --esm src/cli/cli.ts
```

## 常见问题

**Q: 支持哪些数据格式？**
A: 支持 CSV、JSON、Excel（.xlsx、.xls）三种格式。CSV 和 JSON 为推荐格式。

**Q: 如何添加自定义规则？**
A: 在 `data/rules/` 目录下创建规则配置文件（JSON 格式），或通过 `--install-plugin` 安装插件包。

**Q: 报告可以导出哪些格式？**
A: 支持 HTML（默认）、CSV、JSON 三种格式。PDF 导出需要安装可选依赖 `html-pdf-node`。

**Q: 如何安装 PDF 导出功能？**
A: 运行 `npm install html-pdf-node --save-optional`。安装后使用 `--export-pdf` 参数导出 PDF。

**Q: 演练结果为空怎么办？**
A: 检查数据文件是否存在、格式是否正确。确保结算记录包含必要的字段（totalAmount、billingItems 等）。

**Q: 如何理解 json-logic 条件表达式？**
A: json-logic 是一种 JSON 格式的规则表达式标准。例如 `{"and": [{">": [{"var": "amount"}, 100]}]}` 表示 `amount > 100`。详见 https://jsonlogic.com/

**Q: 插件系统如何使用？**
A: 插件是一个 JSON 文件，包含规则集或自定义评估函数。使用 `--install-plugin <文件>` 安装。

**Q: 如何进行科室横向对比？**
A: HTML 报告中包含科室风险雷达图，可以直观对比各科室的风险分布。

**Q: 预设场景是什么？**
A: 预设场景是一组预定义的规则集合，用于专项演练，如 DRG 权重专项、手术诊断匹配专项等。

**Q: 如何查看历史演练记录？**
A: 演练报告会自动保存在 `output/history/` 目录，可通过 HTML 报告中的时间轴查看趋势。

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
