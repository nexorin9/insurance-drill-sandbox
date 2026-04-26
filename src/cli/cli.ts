/**
 * 医保自检演练沙盘 - CLI 交互工具
 * 支持交互模式和命令行参数模式
 */

import * as readline from 'readline';
import { pathToFileURL } from 'url';
import { join } from 'path';
import type { SettlementRecord, MedicalInsuranceRule, DrillResult } from '../types/index.js';
import { RuleEngine } from '../engine/rule-engine.js';
import { DrillEvaluator } from '../simulator/drill-evaluator.js';
import { ReportGenerator } from '../reports/report-generator.js';
import { JsonExporter } from '../reports/json-exporter.js';
import { PdfGenerator, PdfNotInstalledError } from '../reports/pdf-generator.js';
import { RuleConfigManager } from '../engine/rule-config.js';
import { ScenarioManager } from '../simulator/scenario-manager.js';
import { PluginManager } from '../engine/plugin-manager.js';
import { loadSettlementData } from '../data/index.js';
import Printer from './printer.js';
import { DashboardRenderer } from './dashboard.js';
import { DeptAnalyzer } from '../simulator/dept-analyzer.js';
import type { DrillReport } from '../types/index.js';
import {
  DataLoadError,
  RuleParseError,
  DrillEngineError,
  ReportGenerationError
} from '../errors/index.js';

// CLI 配置接口
interface CliConfig {
  input?: string;
  rules?: string;
  output?: string;
  format?: 'html' | 'csv' | 'json';
  exportPdf?: boolean;
  help?: boolean;
  interactive?: boolean;
  listPlugins?: boolean;
  installPlugin?: string;
}

/**
 * CLI 应用类
 */
export class CliApp {
  private config: CliConfig;
  private ruleConfigManager: RuleConfigManager;
  private scenarioManager: ScenarioManager;
  private pluginManager: PluginManager;
  private ruleEngine: RuleEngine;
  private drillEvaluator: DrillEvaluator;
  private reportGenerator: ReportGenerator;
  private jsonExporter: JsonExporter;
  private pdfGenerator: PdfGenerator;
  private dashboardRenderer: DashboardRenderer;
  private deptAnalyzer: DeptAnalyzer;
  private loadedRecords: SettlementRecord[] = [];
  private loadedRules: MedicalInsuranceRule[] = [];
  private rl: readline.Interface;

  constructor() {
    this.config = this.parseArgs();
    this.ruleConfigManager = new RuleConfigManager();
    this.scenarioManager = new ScenarioManager();
    this.pluginManager = new PluginManager();
    this.ruleEngine = new RuleEngine();
    this.drillEvaluator = new DrillEvaluator(this.ruleEngine);
    this.reportGenerator = new ReportGenerator();
    this.jsonExporter = new JsonExporter();
    this.pdfGenerator = new PdfGenerator();
    this.dashboardRenderer = new DashboardRenderer();
    this.deptAnalyzer = new DeptAnalyzer();
    this.rl = this.createReadline();
  }

  /**
   * 解析命令行参数
   */
  private parseArgs(): CliConfig {
    const args = process.argv.slice(2);
    const config: CliConfig = {
      format: 'html',
      interactive: true,
    };

    for (let i = 0; i < args.length; i++) {
      const arg = args[i];

      switch (arg) {
        case '--input':
        case '-i':
          config.input = args[++i];
          config.interactive = false;
          break;
        case '--rules':
        case '-r':
          config.rules = args[++i];
          config.interactive = false;
          break;
        case '--output':
        case '-o':
          config.output = args[++i];
          config.interactive = false;
          break;
        case '--format':
        case '-f':
          config.format = args[++i] as 'html' | 'csv' | 'json';
          config.interactive = false;
          break;
case '--export-pdf':
          config.exportPdf = true;
          config.interactive = false;
          break;
        case '--help':
        case '-h':
          config.help = true;
          config.interactive = false;
          break;
        case '--list-plugins':
          config.listPlugins = true;
          config.interactive = false;
          break;
        case '--install-plugin':
          config.installPlugin = args[++i];
          config.interactive = false;
          break;
        default:
          if (arg.startsWith('-')) {
            Printer.warning(`未知参数: ${arg}`);
          } else {
            // 位置参数作为输入文件
            if (!config.input) {
              config.input = arg;
              config.interactive = false;
            }
          }
      }
    }

    return config;
  }

  /**
   * 创建 readline 接口
   */
  private createReadline(): readline.Interface {
    return readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
  }

  /**
   * 提示用户输入
   */
  private prompt(question: string): Promise<string> {
    return new Promise((resolve) => {
      this.rl.question(question, (answer) => {
        resolve(answer.trim());
      });
    });
  }

  /**
   * 显示帮助信息
   */
  private showHelp(): void {
    Printer.title('医保自检演练沙盘 CLI');
    Printer.newline();
    Printer.subtitle('使用方法');
    Printer.info('  npm run cli                              # 交互模式');
    Printer.info('  npm run cli -- [选项]                    # 命令行模式');
    Printer.newline();

    Printer.subtitle('命令行选项');
    Printer.kv('--input, -i <文件>', '结算数据文件路径 (CSV/JSON/Excel)');
    Printer.kv('--rules, -r <文件>', '规则配置文件路径 (JSON/YAML)');
    Printer.kv('--output, -o <文件>', '输出报告路径 (默认: output/report.html)');
    Printer.kv('--format, -f <格式>', '输出格式: html, csv, json (默认: html)');
    Printer.kv('--list-plugins', '列出已安装的插件');
    Printer.kv('--install-plugin <文件>', '安装插件 (JSON文件路径)');
    Printer.kv('--help, -h', '显示帮助信息');
    Printer.newline();

    Printer.subtitle('预设场景');
    Printer.info('  交互模式菜单选项 4 → 加载预设场景');
    Printer.info('  支持场景：DRG权重专项演练、手术诊断匹配演练、药品滥用演练');
    Printer.info('  预设场景会自动筛选对应类别的规则进行演练');
    Printer.newline();

    Printer.subtitle('示例');
    Printer.info('  npm run cli -- -i data/sample.csv -r data/rules.json');
    Printer.info('  npm run cli -- -i data/sample.json -r data/rules.yaml -o output/report.html -f html');
    Printer.info('  npm run cli -- --list-plugins');
    Printer.info('  npm run cli -- --install-plugin data/plugins/drg-advanced-plugin.json');
    Printer.newline();

    Printer.subtitle('支持的文件格式');
    Printer.info('  结算数据: .csv, .json, .xlsx, .xls');
    Printer.info('  规则配置: .json, .yaml, .yml');
    Printer.info('  插件: .json, .js');
    Printer.newline();
  }

  /**
   * 主菜单
   */
  async mainMenu(): Promise<void> {
    Printer.title('医保自检演练沙盘');
    Printer.info('辅助医保办在提交前主动整改，降低拒付率');
    Printer.newline();

    Printer.option(1, '开始演练（加载数据+规则→运行→生成报告）');
    Printer.option(2, '仅加载结算数据');
    Printer.option(3, '查看规则列表');
    Printer.option(4, '加载预设场景');
    Printer.option(5, '显示帮助');
    Printer.option(0, '退出');
    Printer.newline();

    const choice = await this.prompt(Printer.confirm('请选择操作 [0-5]: '));

    switch (choice) {
      case '1':
        await this.runDrillInteractive();
        break;
      case '2':
        await this.loadDataOnly();
        break;
      case '3':
        await this.listRules();
        break;
      case '4':
        await this.loadScenarioInteractive();
        break;
      case '5':
        this.showHelp();
        break;
      case '0':
        Printer.info('感谢使用，再见！');
        this.rl.close();
        process.exit(0);
      default:
        Printer.warning('无效选择，请重新输入');
    }

    // 继续显示主菜单
    await this.mainMenu();
  }

  /**
   * 运行交互式演练
   */
  async runDrillInteractive(): Promise<void> {
    Printer.subtitle('开始演练');

    // 获取数据文件路径
    let dataFile = this.config.input;
    if (!dataFile) {
      Printer.info('请提供结算数据文件路径');
      dataFile = await this.prompt('  数据文件 (CSV/JSON/Excel): ');
      if (!dataFile) {
        Printer.warning('未提供数据文件');
        return;
      }
    }

    // 加载结算数据
    Printer.info(`加载结算数据: ${dataFile}`);
    try {
      this.loadedRecords = await loadSettlementData(dataFile);
      Printer.success(`成功加载 ${this.loadedRecords.length} 条结算记录`);
    } catch (error) {
      if (error instanceof DataLoadError) {
        Printer.error(error.toString());
      } else {
        Printer.error(`加载数据失败: ${error instanceof Error ? error.message : error}`);
      }
      Printer.info('请检查数据文件路径和格式是否正确');
      return;
    }

    // 获取规则文件路径
    let rulesFile = this.config.rules;
    if (!rulesFile) {
      rulesFile = await this.prompt('  规则文件 (默认: data/rules/insurance-rules.json): ');
      if (!rulesFile) {
        rulesFile = 'data/rules/insurance-rules.json';
      }
    }

    // 加载规则
    Printer.info(`加载规则配置: ${rulesFile}`);
    try {
      this.loadedRules = await this.ruleConfigManager.loadRulesFromFile(rulesFile);
      Printer.success(`成功加载 ${this.loadedRules.length} 条规则`);
    } catch (error) {
      if (error instanceof RuleParseError) {
        Printer.error(error.toString());
      } else {
        Printer.error(`加载规则失败: ${error instanceof Error ? error.message : error}`);
      }
      Printer.info('请检查规则文件路径和 JSON 格式是否正确');
      return;
    }

    // 运行演练
    Printer.subtitle('运行演练');
    Printer.info('评估结算记录是否符合医保规范...');

    let drillResults: DrillResult[];
    try {
      drillResults = this.drillEvaluator.runDrill(this.loadedRecords, this.loadedRules);
    } catch (error) {
      if (error instanceof DrillEngineError) {
        Printer.error(error.toString());
      } else {
        Printer.error(`演练运行失败: ${error instanceof Error ? error.message : error}`);
      }
      Printer.info('演练引擎出错，请检查数据和规则配置');
      return;
    }

    // 处理空结果情况
    if (drillResults.length === 0) {
      Printer.warning('当前无结算记录或没有可评估的记录');
      Printer.info('请确认数据文件包含有效的结算记录');
      return;
    }

    // 使用仪表盘渲染器输出摘要看板
    this.displayDashboard(drillResults, dataFile, rulesFile);

    // 获取输出路径
    let outputFile = this.config.output;
    if (!outputFile) {
      outputFile = await this.prompt('  输出报告路径 (默认: output/report.html): ');
      if (!outputFile) {
        outputFile = 'output/report.html';
      }
    }

    // 生成报告
    await this.generateAndSaveReport(drillResults, dataFile, rulesFile, outputFile);
  }

  /**
   * 显示仪表盘摘要
   */
  private displayDashboard(drillResults: DrillResult[], dataFile: string, rulesFile: string): void {
    const summary = this.drillEvaluator.getSummary(drillResults);

    // 按科室聚合
    this.deptAnalyzer.setData(drillResults);
    const deptSummary = this.deptAnalyzer.analyzeByDept();

    // 统计违规规则
    const violationRuleCount = new Map<string, { ruleId: string; ruleName: string; count: number }>();
    for (const r of drillResults) {
      for (const v of r.triggeredRules) {
        const key = v.ruleId;
        if (!violationRuleCount.has(key)) {
          violationRuleCount.set(key, { ruleId: v.ruleId, ruleName: v.ruleName, count: 0 });
        }
        violationRuleCount.get(key)!.count++;
      }
    }
    const topViolationRules = Array.from(violationRuleCount.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // 构建报告对象
    const report: DrillReport = {
      generatedAt: new Date().toISOString(),
      dataFile,
      rulesFile,
      totalRecords: summary.total,
      passedRecords: summary.lowRisk,
      highRiskCount: summary.highRisk,
      mediumRiskCount: summary.mediumRisk,
      lowRiskCount: summary.lowRisk,
      totalDeductionRisk: summary.totalDeductionRisk,
      deptSummary: deptSummary.map(d => ({
        deptCode: d.deptCode,
        deptName: d.deptName,
        totalRecords: d.totalRecords,
        highRiskCount: d.highRiskCount,
        mediumRiskCount: d.mediumRiskCount,
        lowRiskCount: d.lowRiskCount,
        totalDeductionRisk: d.totalDeductionRisk,
        topViolationTypes: d.topViolationTypes,
      })),
      topRisks: drillResults.slice(0, 10),
      topViolationRules,
    };

    // 使用仪表盘渲染器输出
    this.dashboardRenderer.renderSummary(report);
    this.dashboardRenderer.renderDeptRadar(report.deptSummary);

    // 询问是否查看违规详情
    const highRiskResults = drillResults.filter(r => r.riskLevel === 'high');
    if (highRiskResults.length > 0) {
      Printer.newline();
      Printer.info(`共有 ${highRiskResults.length} 条高风险记录`);
      Printer.info('可查看具体违规详情（输入 "detail" 查看，或按回车跳过）');
    }
  }

  /**
   * 生成并保存报告
   */
  private async generateAndSaveReport(
    results: DrillResult[],
    dataFile: string,
    rulesFile: string,
    outputFile: string
  ): Promise<void> {
    const format = this.config.format || 'html';
    const exportPdf = this.config.exportPdf;

    try {
      // 确保输出目录存在
      const { mkdir } = await import('fs/promises');
      const outputDir = join(process.cwd(), 'output');
      await mkdir(outputDir, { recursive: true });

      if (format === 'html') {
        const html = this.reportGenerator.generateHtmlReport(
          results,
          this.loadedRecords.length,
          dataFile,
          rulesFile
        );
        const { writeFile } = await import('fs/promises');
        await writeFile(outputFile, html, 'utf-8');
        Printer.success(`HTML 报告已生成: ${outputFile}`);

        // 如果同时请求 PDF 导出
        if (exportPdf) {
          await this.generatePdfFromHtml(html, outputFile.replace('.html', '.pdf'));
        } else if (this.config.interactive) {
          // 仅在交互模式下询问是否打开报告
          const openAnswer = await this.prompt(Printer.confirm('是否打开报告? (y/n): '));
          if (openAnswer.toLowerCase() === 'y') {
            const { exec } = await import('child_process');
            const url = pathToFileURL(outputFile).href;
            if (process.platform === 'win32') {
              exec(`start "" "${url}"`);
            } else if (process.platform === 'darwin') {
              exec(`open "${url}"`);
            } else {
              exec(`xdg-open "${url}"`);
            }
          }
        }
      } else if (format === 'csv') {
        const csv = this.reportGenerator.generateCsvExport(results);
        const { writeFile } = await import('fs/promises');
        await writeFile(outputFile, csv, 'utf-8');
        Printer.success(`CSV 报告已生成: ${outputFile}`);
      } else if (format === 'json') {
        const json = this.jsonExporter.exportToJson(
          results,
          {
            totalRecords: this.loadedRecords.length,
            dataFile,
            rulesFile,
            highRiskCount: results.filter(r => r.riskLevel === 'high').length,
            mediumRiskCount: results.filter(r => r.riskLevel === 'medium').length,
            lowRiskCount: results.filter(r => r.riskLevel === 'low').length,
          },
          dataFile,
          rulesFile
        );
        const { writeFile } = await import('fs/promises');
        await writeFile(outputFile, json, 'utf-8');
        Printer.success(`JSON 报告已生成: ${outputFile}`);
      }
    } catch (error) {
      if (error instanceof ReportGenerationError) {
        Printer.error(error.toString());
      } else {
        Printer.error(`生成报告失败: ${error instanceof Error ? error.message : error}`);
      }
      Printer.info('请检查输出路径是否有效');
    }
  }

  /**
   * 从 HTML 内容生成 PDF
   */
  private async generatePdfFromHtml(html: string, outputPath: string): Promise<void> {
    if (!this.pdfGenerator.isAvailable()) {
      Printer.warning('PDF 导出功能需要安装 html-pdf-node 依赖');
      Printer.info('请运行: npm install html-pdf-node --save-optional');
      Printer.info('PDF 导出已跳过，可使用 HTML 报告');
      return;
    }

    try {
      Printer.info('正在生成 PDF 报告...');
      const pdfPath = await this.pdfGenerator.generatePdfFromHtml(html, outputPath);
      Printer.success(`PDF 报告已生成: ${pdfPath}`);
    } catch (error) {
      if (error instanceof PdfNotInstalledError) {
        Printer.warning('PDF 导出功能未安装，已跳过');
        Printer.info('HTML 报告仍可使用');
      } else {
        Printer.error(`PDF 生成失败: ${error instanceof Error ? error.message : error}`);
      }
    }
  }

  /**
   * 仅加载数据
   */
  async loadDataOnly(): Promise<void> {
    Printer.subtitle('加载结算数据');

    let dataFile = this.config.input;
    if (!dataFile) {
      dataFile = await this.prompt('请输入数据文件路径: ');
      if (!dataFile) {
        Printer.warning('未提供数据文件');
        return;
      }
    }

    try {
      this.loadedRecords = await loadSettlementData(dataFile);
      Printer.success(`成功加载 ${this.loadedRecords.length} 条结算记录`);

      // 显示数据概览
      Printer.newline();
      Printer.info('数据概览:');
      Printer.divider();

      // 按科室统计
      const deptCount = new Map<string, number>();
      let totalAmount = 0;
      for (const record of this.loadedRecords) {
        deptCount.set(record.deptName || record.deptCode, (deptCount.get(record.deptName || record.deptCode) || 0) + 1);
        totalAmount += record.totalAmount;
      }

      Printer.kv('总记录数', this.loadedRecords.length);
      Printer.kv('总金额', Printer.formatAmount(totalAmount));
      Printer.kv('科室数量', deptCount.size);
      Printer.kv('数据文件', dataFile);

      Printer.newline();
      Printer.info('Top 5 科室:');
      const topDepts = Array.from(deptCount.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

      for (const [dept, count] of topDepts) {
        Printer.kv(dept, `${count} 条`);
      }
    } catch (error) {
      if (error instanceof DataLoadError) {
        Printer.error(error.toString());
      } else {
        Printer.error(`加载失败: ${error instanceof Error ? error.message : error}`);
      }
      Printer.info('请检查数据文件路径和格式是否正确');
    }
  }

  /**
   * 查看规则列表
   */
  async listRules(): Promise<void> {
    Printer.subtitle('查看规则列表');

    let rulesFile = this.config.rules;
    if (!rulesFile) {
      rulesFile = await this.prompt('请输入规则文件路径 (直接回车使用默认): ');
      if (!rulesFile) {
        rulesFile = 'data/rules/insurance-rules.json';
      }
    }

    try {
      this.loadedRules = await this.ruleConfigManager.loadRulesFromFile(rulesFile);
      Printer.printRulesList(this.loadedRules);
    } catch (error) {
      if (error instanceof RuleParseError) {
        Printer.error(error.toString());
      } else {
        Printer.error(`加载规则失败: ${error instanceof Error ? error.message : error}`);
      }
      Printer.info('请检查规则文件路径和 JSON 格式是否正确');
    }
  }

  /**
   * 加载预设场景
   */
  async loadScenarioInteractive(): Promise<void> {
    Printer.subtitle('加载预设场景');

    try {
      // 加载所有场景
      await this.scenarioManager.loadAllScenarios();
      const scenarios = this.scenarioManager.getAllScenarios();

      if (scenarios.length === 0) {
        Printer.warning('未找到预设场景');
        Printer.info('请在 data/scenarios/ 目录下创建场景配置文件');
        return;
      }

      Printer.info('可用预设场景:');
      Printer.newline();

      scenarios.forEach((s, i) => {
        Printer.option(i + 1, `${s.name} (${s.ruleCount}条规则)`);
        Printer.info(`  ${s.description}`);
        Printer.newline();
      });

      Printer.option(0, '返回上级菜单');
      Printer.newline();

      const choice = await this.prompt(Printer.confirm('请选择场景 [0-退出]: '));

      if (choice === '0') {
        return;
      }

      const index = parseInt(choice, 10) - 1;
      if (index < 0 || index >= scenarios.length) {
        Printer.warning('无效选择');
        return;
      }

      const selectedScenario = scenarios[index];
      Printer.success(`已选择场景: ${selectedScenario.name}`);

      // 加载该场景的配置
      const scenarioConfig = this.scenarioManager.getScenario(selectedScenario.scenarioId);
      if (!scenarioConfig) {
        Printer.error('加载场景配置失败');
        return;
      }

      // 获取数据文件路径
      let dataFile = this.config.input;
      if (!dataFile) {
        dataFile = await this.prompt('  数据文件: ');
        if (!dataFile) {
          Printer.warning('未提供数据文件');
          return;
        }
      }

      // 加载结算数据
      Printer.info(`加载结算数据: ${dataFile}`);
      this.loadedRecords = await loadSettlementData(dataFile);
      Printer.success(`成功加载 ${this.loadedRecords.length} 条结算记录`);

      // 加载规则
      let rulesFile = this.config.rules;
      if (!rulesFile) {
        rulesFile = await this.prompt('  规则文件 (直接回车使用默认): ');
        if (!rulesFile) {
          rulesFile = 'data/rules/insurance-rules.json';
        }
      }

      Printer.info(`加载规则配置: ${rulesFile}`);
      const allRules = await this.ruleConfigManager.loadRulesFromFile(rulesFile);

      // 根据场景筛选规则
      const filteredRules = this.scenarioManager.filterRulesByScenario(scenarioConfig, allRules);
      this.loadedRules = filteredRules;
      Printer.success(`场景「${selectedScenario.name}」筛选出 ${this.loadedRules.length} 条规则`);

      // 运行演练
      Printer.subtitle('运行演练');
      const drillResults = this.drillEvaluator.runDrill(this.loadedRecords, this.loadedRules);

      // 使用仪表盘渲染器输出摘要看板
      this.displayDashboard(drillResults, dataFile, rulesFile);

      // 获取输出路径
      let outputFile = this.config.output;
      if (!outputFile) {
        outputFile = `output/report-${selectedScenario.scenarioId}.html`;
      }

      // 生成报告
      await this.generateAndSaveReport(drillResults, dataFile, rulesFile, outputFile);
    } catch (error) {
      Printer.error(`加载场景失败: ${error instanceof Error ? error.message : error}`);
    }
  }

  /**
   * 查看已安装插件列表
   */
  async listPlugins(): Promise<void> {
    Printer.subtitle('插件管理');

    // 自动加载插件目录
    const loadResult = this.pluginManager.loadPluginsFromDir();
    if (loadResult.loaded > 0 || loadResult.failed > 0) {
      Printer.info(`已扫描 data/plugins/ 目录`);
      if (loadResult.loaded > 0) {
        Printer.success(`成功加载 ${loadResult.loaded} 个插件`);
      }
      if (loadResult.failed > 0) {
        Printer.warning(`加载失败 ${loadResult.failed} 个插件`);
        for (const err of loadResult.errors) {
          Printer.info(`  - ${err}`);
        }
      }
    }

    const summary = this.pluginManager.getPluginSummary();
    Printer.newline();
    Printer.info('插件统计:');
    Printer.kv('总插件数', summary.total);
    Printer.kv('已启用', summary.enabled);
    Printer.kv('已禁用', summary.disabled);
    Printer.kv('规则总数', summary.totalRules);
    Printer.newline();

    const plugins = this.pluginManager.getAllPlugins();
    if (plugins.length === 0) {
      Printer.warning('暂无已安装的插件');
      Printer.info('使用 --install-plugin <文件> 安装插件');
    } else {
      Printer.info('已安装插件:');
      Printer.newline();
      for (const plugin of plugins) {
        Printer.option(1, `${plugin.name} (${plugin.pluginId})`);
        Printer.info(`  版本: ${plugin.version}`);
        Printer.info(`  描述: ${plugin.description}`);
        Printer.info(`  规则数: ${plugin.rules.length}`);
        if (plugin.author) {
          Printer.info(`  作者: ${plugin.author}`);
        }
        Printer.newline();
      }
    }
  }

  /**
   * 安装插件
   */
  async installPlugin(filePath: string): Promise<void> {
    Printer.subtitle('安装插件');
    Printer.info(`正在从 ${filePath} 安装插件...`);

    const result = this.pluginManager.loadPluginFromFile(filePath);
    if (result.success && result.plugin) {
      Printer.success(`插件安装成功!`);
      Printer.info(`名称: ${result.plugin.name}`);
      Printer.info(`版本: ${result.plugin.version}`);
      Printer.info(`规则数: ${result.plugin.rules.length}`);
    } else {
      Printer.error(`插件安装失败: ${result.error}`);
    }
  }

  /**
   * 运行 CLI 应用
   */
  async run(): Promise<void> {
    // 显示帮助
    if (this.config.help) {
      this.showHelp();
      this.rl.close();
      return;
    }

    // 插件管理命令
    if (this.config.listPlugins) {
      await this.listPlugins();
      this.rl.close();
      return;
    }

    if (this.config.installPlugin) {
      await this.installPlugin(this.config.installPlugin);
      this.rl.close();
      return;
    }

    // 非交互模式
    if (!this.config.interactive) {
      if (this.config.input && this.config.rules) {
        // 直接运行演练
        try {
          this.loadedRecords = await loadSettlementData(this.config.input);
          Printer.success(`加载 ${this.loadedRecords.length} 条结算记录`);

          this.loadedRules = await this.ruleConfigManager.loadRulesFromFile(this.config.rules);
          Printer.success(`加载 ${this.loadedRules.length} 条规则`);

          const drillResults = this.drillEvaluator.runDrill(this.loadedRecords, this.loadedRules);

          // 使用仪表盘渲染器输出摘要看板
          this.displayDashboard(drillResults, this.config.input, this.config.rules);

          const outputFile = this.config.output || 'output/report.html';
          await this.generateAndSaveReport(drillResults, this.config.input, this.config.rules, outputFile);
        } catch (error) {
          if (error instanceof DataLoadError) {
            Printer.error(error.toString());
          } else if (error instanceof RuleParseError) {
            Printer.error(error.toString());
          } else if (error instanceof DrillEngineError) {
            Printer.error(error.toString());
          } else if (error instanceof ReportGenerationError) {
            Printer.error(error.toString());
          } else {
            Printer.error(`演练失败: ${error instanceof Error ? error.message : error}`);
          }
        }
        this.rl.close();
        return;
      } else {
        Printer.warning('命令行模式需要同时指定 --input 和 --rules');
        Printer.info('使用 --help 查看帮助');
        this.rl.close();
        return;
      }
    }

    // 交互模式
    await this.mainMenu();
  }
}

// 主入口
const app = new CliApp();
app.run().catch((error) => {
  Printer.error(`CLI 错误: ${error instanceof Error ? error.message : error}`);
  process.exit(1);
});

export default CliApp;