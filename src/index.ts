/**
 * 医保自检演练沙盘 - 主入口文件
 * 整合所有模块，提供统一的命令行调用接口
 */

import { loadSettlementData } from './data/index.js';
import { RuleConfigManager } from './engine/rule-config.js';
import { RuleEngine } from './engine/rule-engine.js';
import { DrillEvaluator } from './simulator/drill-evaluator.js';
import { ReportGenerator } from './reports/report-generator.js';
import { JsonExporter } from './reports/json-exporter.js';
import type {
  SettlementRecord,
  MedicalInsuranceRule,
  DrillResult,
} from './types/index.js';

// 导出主要类型供外部使用
export type {
  SettlementRecord,
  MedicalInsuranceRule,
  RuleViolation,
  DrillResult,
  DrillReport,
  DeptSummary,
  BillingItem,
} from './types/index.js';

// 导出主要类供外部使用
export { RuleConfigManager } from './engine/rule-config.js';
export { RuleEngine } from './engine/rule-engine.js';
export { DrillEvaluator } from './simulator/drill-evaluator.js';
export { ReportGenerator } from './reports/report-generator.js';

/**
 * 演练配置选项
 */
export interface DrillOptions {
  dataFile: string;          // 结算数据文件路径
  rulesFile: string;         // 规则配置文件路径
  outputFile?: string;        // 输出报告路径
  outputFormat?: 'html' | 'csv' | 'json' | 'all';  // 输出格式
  verbose?: boolean;          // 详细输出模式
}

/**
 * 演练结果
 */
export interface DrillOutput {
  results: DrillResult[];    // 演练结果列表
  report: string;            // 报告内容或文件路径
  summary: {
    total: number;
    highRisk: number;
    mediumRisk: number;
    lowRisk: number;
    totalDeductionRisk: number;
  };
}

/**
 * 运行医保自检演练
 * @param options 演练配置选项
 * @returns 演练结果
 */
export async function runDrill(options: DrillOptions): Promise<DrillOutput> {
  const {
    dataFile,
    rulesFile,
    outputFile = 'output/drill-report.html',
    outputFormat = 'html',
    verbose = false,
  } = options;

  if (verbose) {
    console.log('='.repeat(60));
    console.log('医保自检演练沙盘');
    console.log('='.repeat(60));
    console.log(`数据文件: ${dataFile}`);
    console.log(`规则文件: ${rulesFile}`);
    console.log(`输出文件: ${outputFile}`);
    console.log('='.repeat(60));
  }

  // 1. 加载结算数据
  if (verbose) console.log('\n[1/4] 加载结算数据...');
  let records: SettlementRecord[];
  try {
    records = await loadSettlementData(dataFile);
    if (verbose) console.log(`  ✓ 加载 ${records.length} 条结算记录`);
  } catch (error) {
    throw new Error(`加载结算数据失败: ${error instanceof Error ? error.message : String(error)}`);
  }

  // 2. 加载规则配置
  if (verbose) console.log('[2/4] 加载医保规则...');
  let rules: MedicalInsuranceRule[];
  try {
    const ruleManager = new RuleConfigManager();
    rules = await ruleManager.loadRulesFromFile(rulesFile);
    if (verbose) console.log(`  ✓ 加载 ${rules.length} 条审核规则`);
  } catch (error) {
    throw new Error(`加载规则配置失败: ${error instanceof Error ? error.message : String(error)}`);
  }

  // 3. 运行演练评估
  if (verbose) console.log('[3/4] 运行演练评估...');
  const ruleEngine = new RuleEngine();
  ruleEngine.setRules(rules);
  const evaluator = new DrillEvaluator(ruleEngine);
  const results = evaluator.runDrill(records, rules);
  if (verbose) console.log(`  ✓ 评估完成，发现 ${results.filter(r => r.riskLevel === 'high').length} 个高风险案例`);

  // 4. 生成报告
  if (verbose) console.log('[4/4] 生成演练报告...');
  const reportGen = new ReportGenerator();
  const jsonExporter = new JsonExporter();
  let reportPath = outputFile;

  if (outputFormat === 'html' || outputFormat === 'all') {
    const html = reportGen.generateHtmlReport(results, records.length, dataFile, rulesFile);
    reportPath = outputFile.endsWith('.html') ? outputFile : `${outputFile}.html`;
    // 确保 output 目录存在
    const fs = await import('fs');
    const outputDir = reportPath.substring(0, reportPath.lastIndexOf('/'));
    if (outputDir && !fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    fs.writeFileSync(reportPath, html, 'utf-8');
    if (verbose) console.log(`  ✓ HTML报告已生成: ${reportPath}`);
  }

  if (outputFormat === 'json' || outputFormat === 'all') {
    const json = jsonExporter.exportToJson(results, {
      totalRecords: records.length,
      dataFile,
      rulesFile,
      highRiskCount: results.filter(r => r.riskLevel === 'high').length,
      mediumRiskCount: results.filter(r => r.riskLevel === 'medium').length,
      lowRiskCount: results.filter(r => r.riskLevel === 'low').length,
      totalDeductionRisk: results.reduce((sum, r) => sum + r.triggeredRules.reduce((s, v) => s + v.deductionAmount, 0), 0),
    }, dataFile, rulesFile);
    const jsonPath = outputFile.endsWith('.json') ? outputFile : `${outputFile}.json`;
    const fs = await import('fs');
    const outputDir = jsonPath.substring(0, jsonPath.lastIndexOf('/'));
    if (outputDir && !fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    fs.writeFileSync(jsonPath, json, 'utf-8');
    reportPath = jsonPath;
    if (verbose) console.log(`  ✓ JSON报告已生成: ${jsonPath}`);
  }

  if (outputFormat === 'csv' || outputFormat === 'all') {
    const csv = reportGen.generateCsvExport(results);
    const csvPath = outputFile.endsWith('.csv') ? outputFile : `${outputFile}.csv`;
    const fs = await import('fs');
    const outputDir = csvPath.substring(0, csvPath.lastIndexOf('/'));
    if (outputDir && !fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
    fs.writeFileSync(csvPath, csv, 'utf-8');
    if (verbose) console.log(`  ✓ CSV报告已生成: ${csvPath}`);
  }

  // 生成摘要
  const summary = evaluator.getSummary(results);

  if (verbose) {
    console.log('\n' + '='.repeat(60));
    console.log('演练摘要');
    console.log('='.repeat(60));
    console.log(`总记录数: ${summary.total}`);
    console.log(`高风险: ${summary.highRisk} (${summary.total > 0 ? ((summary.highRisk / summary.total) * 100).toFixed(1) : 0}%)`);
    console.log(`中风险: ${summary.mediumRisk} (${summary.total > 0 ? ((summary.mediumRisk / summary.total) * 100).toFixed(1) : 0}%)`);
    console.log(`低风险: ${summary.lowRisk} (${summary.total > 0 ? ((summary.lowRisk / summary.total) * 100).toFixed(1) : 0}%)`);
    console.log(`总扣款风险: ¥${summary.totalDeductionRisk.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}`);
    console.log('='.repeat(60));
  }

  return {
    results,
    report: reportPath,
    summary,
  };
}

/**
 * CLI 入口点
 * 当直接运行此文件时触发
 */
async function main() {
  const args = process.argv.slice(2);

  // 简单参数解析
  const options: DrillOptions = {
    dataFile: '',
    rulesFile: '',
    outputFile: 'output/drill-report.html',
    outputFormat: 'html',
    verbose: true,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    switch (arg) {
      case '--input':
      case '-i':
        options.dataFile = args[++i] || '';
        break;
      case '--rules':
      case '-r':
        options.rulesFile = args[++i] || '';
        break;
      case '--output':
      case '-o':
        options.outputFile = args[++i] || '';
        break;
      case '--format':
      case '-f':
        options.outputFormat = (args[++i] || 'html') as 'html' | 'csv' | 'json' | 'all';
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      case '--quiet':
      case '-q':
        options.verbose = false;
        break;
      case '--help':
      case '-h':
        console.log(`
医保自检演练沙盘 - CLI 使用说明

用法: node dist/index.js [选项]

选项:
  -i, --input <path>    结算数据文件路径 (必填)
  -r, --rules <path>    规则配置文件路径 (必填)
  -o, --output <path>   输出报告路径 (默认: output/drill-report.html)
  -f, --format <type>   输出格式: html, csv, json, all (默认: html)
  -v, --verbose         详细输出模式
  -q, --quiet           静默模式
  -h, --help            显示帮助信息

示例:
  node dist/index.js -i data/sample/sample-settlements.csv -r data/rules/insurance-rules.json
  node dist/index.js --input data.csv --rules rules.json --output report.html --format html
        `.trim());
        process.exit(0);
      default:
        if (arg.startsWith('-')) {
          console.warn(`未知参数: ${arg}`);
        } else if (!options.dataFile) {
          options.dataFile = arg;
        }
    }
  }

  // 验证必填参数
  if (!options.dataFile || !options.rulesFile) {
    console.error('错误: 缺少必填参数');
    console.error('用法: node dist/index.js -i <数据文件> -r <规则文件>');
    console.error('输入 --help 查看帮助');
    process.exit(1);
  }

  try {
    await runDrill(options);
    console.log('\n演练完成!');
  } catch (error) {
    console.error('\n演练失败:', error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

// 如果是直接运行此文件
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
