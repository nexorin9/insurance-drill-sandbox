/**
 * 演练报告历史管理器 - 支持演练历史记录和对比
 */

import { DrillResult, DrillReport } from '../types/index.js';
import { ReportGenerator, HistoryEntry } from './report-generator.js';
import * as fs from 'fs';
import * as path from 'path';

/**
 * 报告元数据（用于保存历史记录）
 */
export interface ReportMetadata {
  dataFile: string;
  rulesFile: string;
  ruleVersion: string;
  generatedAt: string;
  reportId?: string;
}

/**
 * 历史记录条目（存储在历史目录中）
 */
export interface StoredHistoryEntry {
  reportId: string;
  generatedAt: string;
  dataFile: string;
  rulesFile: string;
  ruleVersion: string;
  totalRecords: number;
  passedRecords: number;
  highRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
  totalDeductionRisk: number;
  reportHtmlPath: string;
  reportJsonPath?: string;
}

/**
 * 演练对比结果
 */
export interface ComparisonResult {
  reportA: StoredHistoryEntry;
  reportB: StoredHistoryEntry;
  differences: {
    metric: string;
    valueA: number | string;
    valueB: number | string;
    change: number | string;
    changePercent: number;
  }[];
  improvedDepts: { deptCode: string; deptName: string; riskReduction: number }[];
  worsenedDepts: { deptCode: string; deptName: string; riskIncrease: number }[];
  newHighRiskCases: { recordId: string; deptName: string }[];
  resolvedHighRiskCases: { recordId: string; deptName: string }[];
}

/**
 * 历史管理器类
 */
export class HistoryManager {
  private historyDir: string;
  private reportGenerator: ReportGenerator;

  constructor(historyDir: string = 'output/history') {
    this.historyDir = historyDir;
    this.reportGenerator = new ReportGenerator();
    this.ensureHistoryDir();
  }

  /**
   * 确保历史目录存在
   */
  private ensureHistoryDir(): void {
    if (!fs.existsSync(this.historyDir)) {
      fs.mkdirSync(this.historyDir, { recursive: true });
    }
  }

  /**
   * 生成报告ID
   */
  private generateReportId(): string {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const timeStr = now.toISOString().slice(11, 19).replace(/:/g, '');
    const random = Math.random().toString(36).substring(2, 6);
    return `DRILL_${dateStr}_${timeStr}_${random}`;
  }

  /**
   * 保存演练结果到历史记录
   * @param results 演练结果列表
   * @param metadata 报告元数据
   * @param dataFile 数据文件名
   * @param rulesFile 规则文件名
   * @param ruleVersion 规则版本
   * @returns 报告文件路径
   */
  saveResult(
    results: DrillResult[],
    metadata: ReportMetadata,
    dataFile: string = '',
    rulesFile: string = '',
    ruleVersion: string = '1.0'
  ): string {
    const reportId = metadata.reportId || this.generateReportId();
    const generatedAt = metadata.generatedAt || new Date().toISOString();

    // 生成HTML报告
    const htmlReport = this.reportGenerator.generateHtmlReport(
      results,
      results.length,
      dataFile,
      rulesFile,
      ruleVersion
    );

    // 保存HTML报告
    const htmlFileName = `${reportId}.html`;
    const htmlPath = path.join(this.historyDir, htmlFileName);
    fs.writeFileSync(htmlPath, htmlReport, 'utf-8');

    // 计算统计数据
    const highRisk = results.filter(r => r.riskLevel === 'high').length;
    const mediumRisk = results.filter(r => r.riskLevel === 'medium').length;
    const lowRisk = results.filter(r => r.riskLevel === 'low').length;
    const totalDeductionRisk = results.reduce((sum, r) => {
      return sum + r.triggeredRules.reduce((s, v) => s + v.deductionAmount, 0);
    }, 0);

    // 创建历史记录条目
    const historyEntry: StoredHistoryEntry = {
      reportId,
      generatedAt,
      dataFile,
      rulesFile,
      ruleVersion,
      totalRecords: results.length,
      passedRecords: lowRisk,
      highRiskCount: highRisk,
      mediumRiskCount: mediumRisk,
      lowRiskCount: lowRisk,
      totalDeductionRisk: Math.round(totalDeductionRisk * 100) / 100,
      reportHtmlPath: htmlFileName,
    };

    // 保存JSON格式的完整报告（可选，用于对比）
    const jsonFileName = `${reportId}.json`;
    const jsonPath = path.join(this.historyDir, jsonFileName);
    const reportJson = this.reportGenerator.exportToJson(results, {
      dataFile,
      rulesFile,
      ruleVersion,
      totalRecords: results.length,
      highRiskCount: highRisk,
      mediumRiskCount: mediumRisk,
      lowRiskCount: lowRisk,
      passedRecords: lowRisk,
      totalDeductionRisk: historyEntry.totalDeductionRisk,
    } as Partial<DrillReport>);
    fs.writeFileSync(jsonPath, reportJson, 'utf-8');
    historyEntry.reportJsonPath = jsonFileName;

    // 保存元数据JSON
    const metaFileName = `${reportId}_meta.json`;
    const metaPath = path.join(this.historyDir, metaFileName);
    fs.writeFileSync(metaPath, JSON.stringify(historyEntry, null, 2), 'utf-8');

    return htmlPath;
  }

  /**
   * 加载历史记录
   * @param limit 返回记录数量限制（默认返回全部）
   * @returns 历史记录列表（按时间倒序）
   */
  loadHistory(limit?: number): HistoryEntry[] {
    this.ensureHistoryDir();

    const metaFiles = fs.readdirSync(this.historyDir)
      .filter(f => f.endsWith('_meta.json'));

    const entries: StoredHistoryEntry[] = [];

    for (const file of metaFiles) {
      try {
        const content = fs.readFileSync(path.join(this.historyDir, file), 'utf-8');
        const entry = JSON.parse(content) as StoredHistoryEntry;
        entries.push(entry);
      } catch (e) {
        // 跳过无效文件
        console.warn(`Warning: Failed to load history file ${file}: ${e}`);
      }
    }

    // 按时间倒序排序
    entries.sort((a, b) => new Date(b.generatedAt).getTime() - new Date(a.generatedAt).getTime());

    // 转换为通用的 HistoryEntry 格式
    const historyEntries: HistoryEntry[] = entries.map(e => ({
      reportId: e.reportId,
      generatedAt: e.generatedAt,
      totalRecords: e.totalRecords,
      highRiskCount: e.highRiskCount,
      mediumRiskCount: e.mediumRiskCount,
      lowRiskCount: e.lowRiskCount,
      totalDeductionRisk: e.totalDeductionRisk,
    }));

    if (limit && limit > 0) {
      return historyEntries.slice(0, limit);
    }

    return historyEntries;
  }

  /**
   * 获取单个历史报告的完整信息
   * @param reportId 报告ID
   * @returns 历史记录条目（包含完整路径）
   */
  getReportEntry(reportId: string): StoredHistoryEntry | null {
    const metaFileName = `${reportId}_meta.json`;
    const metaPath = path.join(this.historyDir, metaFileName);

    if (!fs.existsSync(metaPath)) {
      return null;
    }

    try {
      const content = fs.readFileSync(metaPath, 'utf-8');
      return JSON.parse(content) as StoredHistoryEntry;
    } catch {
      return null;
    }
  }

  /**
   * 对比两次演练报告
   * @param reportIdA 报告A的ID
   * @param reportIdB 报告B的ID
   * @returns 对比结果
   */
  compareReports(reportIdA: string, reportIdB: string): ComparisonResult | null {
    const entryA = this.getReportEntry(reportIdA);
    const entryB = this.getReportEntry(reportIdB);

    if (!entryA || !entryB) {
      return null;
    }

    // 计算差异
    const differences: ComparisonResult['differences'] = [];

    // 总记录数
    if (entryA.totalRecords !== entryB.totalRecords) {
      const change = entryB.totalRecords - entryA.totalRecords;
      differences.push({
        metric: '总记录数',
        valueA: entryA.totalRecords,
        valueB: entryB.totalRecords,
        change,
        changePercent: entryA.totalRecords > 0 ? (change / entryA.totalRecords) * 100 : 0,
      });
    }

    // 高风险数
    if (entryA.highRiskCount !== entryB.highRiskCount) {
      const change = entryB.highRiskCount - entryA.highRiskCount;
      differences.push({
        metric: '高风险案例',
        valueA: entryA.highRiskCount,
        valueB: entryB.highRiskCount,
        change,
        changePercent: entryA.highRiskCount > 0 ? (change / entryA.highRiskCount) * 100 : 0,
      });
    }

    // 中风险数
    if (entryA.mediumRiskCount !== entryB.mediumRiskCount) {
      const change = entryB.mediumRiskCount - entryA.mediumRiskCount;
      differences.push({
        metric: '中风险案例',
        valueA: entryA.mediumRiskCount,
        valueB: entryB.mediumRiskCount,
        change,
        changePercent: entryA.mediumRiskCount > 0 ? (change / entryA.mediumRiskCount) * 100 : 0,
      });
    }

    // 低风险数
    if (entryA.passedRecords !== entryB.passedRecords) {
      const change = entryB.passedRecords - entryA.passedRecords;
      differences.push({
        metric: '低风险/通过案例',
        valueA: entryA.passedRecords,
        valueB: entryB.passedRecords,
        change,
        changePercent: entryA.passedRecords > 0 ? (change / entryA.passedRecords) * 100 : 0,
      });
    }

    // 总扣款风险
    if (entryA.totalDeductionRisk !== entryB.totalDeductionRisk) {
      const change = entryB.totalDeductionRisk - entryA.totalDeductionRisk;
      differences.push({
        metric: '总扣款风险',
        valueA: entryA.totalDeductionRisk,
        valueB: entryB.totalDeductionRisk,
        change,
        changePercent: entryA.totalDeductionRisk > 0 ? (change / entryA.totalDeductionRisk) * 100 : 0,
      });
    }

    // 尝试加载JSON报告进行详细对比
    let improvedDepts: { deptCode: string; deptName: string; riskReduction: number }[] = [];
    let worsenedDepts: { deptCode: string; deptName: string; riskIncrease: number }[] = [];
    let newHighRiskCases: { recordId: string; deptName: string }[] = [];
    let resolvedHighRiskCases: { recordId: string; deptName: string }[] = [];

    if (entryA.reportJsonPath && entryB.reportJsonPath) {
      try {
        const jsonPathA = path.join(this.historyDir, entryA.reportJsonPath);
        const jsonPathB = path.join(this.historyDir, entryB.reportJsonPath);

        if (fs.existsSync(jsonPathA) && fs.existsSync(jsonPathB)) {
          const dataA = JSON.parse(fs.readFileSync(jsonPathA, 'utf-8')) as { results: DrillResult[] };
          const dataB = JSON.parse(fs.readFileSync(jsonPathB, 'utf-8')) as { results: DrillResult[] };

          // 对比高风险案例
          const resultsA = dataA.results || [];
          const resultsB = dataB.results || [];
          const highRiskA = new Set(
            resultsA
              .filter((r) => r.riskLevel === 'high')
              .map((r) => r.recordId)
          );
          const highRiskB = new Set(
            resultsB
              .filter((r) => r.riskLevel === 'high')
              .map((r) => r.recordId)
          );

          // 新增高风险
          for (const recordId of highRiskB) {
            if (!highRiskA.has(recordId)) {
              const record = resultsB.find((r) => r.recordId === recordId);
              if (record) {
                newHighRiskCases.push({
                  recordId,
                  deptName: record.deptName || record.deptCode,
                });
              }
            }
          }

          // 消除的高风险
          for (const recordId of highRiskA) {
            if (!highRiskB.has(recordId)) {
              const record = resultsA.find((r) => r.recordId === recordId);
              if (record) {
                resolvedHighRiskCases.push({
                  recordId,
                  deptName: record.deptName || record.deptCode,
                });
              }
            }
          }
        }
      } catch (e) {
        // 详细对比失败，使用基本对比结果
        console.warn('Warning: Failed to perform detailed comparison:', e);
      }
    }

    return {
      reportA: entryA,
      reportB: entryB,
      differences,
      improvedDepts,
      worsenedDepts,
      newHighRiskCases,
      resolvedHighRiskCases,
    };
  }

  /**
   * 删除历史记录
   * @param reportId 报告ID
   * @returns 是否成功删除
   */
  deleteReport(reportId: string): boolean {
    const entry = this.getReportEntry(reportId);
    if (!entry) {
      return false;
    }

    try {
      // 删除HTML报告
      const htmlPath = path.join(this.historyDir, entry.reportHtmlPath);
      if (fs.existsSync(htmlPath)) {
        fs.unlinkSync(htmlPath);
      }

      // 删除JSON报告
      if (entry.reportJsonPath) {
        const jsonPath = path.join(this.historyDir, entry.reportJsonPath);
        if (fs.existsSync(jsonPath)) {
          fs.unlinkSync(jsonPath);
        }
      }

      // 删除元数据文件
      const metaPath = path.join(this.historyDir, `${reportId}_meta.json`);
      if (fs.existsSync(metaPath)) {
        fs.unlinkSync(metaPath);
      }

      return true;
    } catch {
      return false;
    }
  }

  /**
   * 获取历史目录路径
   */
  getHistoryDir(): string {
    return this.historyDir;
  }
}