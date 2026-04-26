/**
 * 医保自检演练沙盘 - JSON 导出模块
 * 将演练结果导出为结构化的 JSON 格式，便于后续分析和集成
 */

import type {
  DrillResult,
  DrillReport,
  RuleViolation,
} from '../types/index.js';

/**
 * 导出的 JSON 报告结构（完整元数据版）
 */
export interface JsonDrillReport {
  // 元数据
  meta: {
    generatedAt: string;           // ISO 生成时间
    generator: string;             // 生成器标识
    version: string;               // 报告格式版本
    dataFile: string;             // 数据文件名
    rulesFile: string;            // 规则文件名
    ruleVersion?: string;         // 规则版本
  };

  // 总体统计
  summary: {
    totalRecords: number;         // 总记录数
    passedRecords: number;       // 通过记录数（低风险）
    highRiskCount: number;        // 高风险记录数
    mediumRiskCount: number;      // 中风险记录数
    lowRiskCount: number;         // 低风险记录数
    totalDeductionRisk: number;   // 总扣款风险金额
    highRiskRate: string;        // 高风险占比
    averageDeductionScore: number; // 平均扣分
  };

  // 科室风险汇总
  deptSummary: DeptSummaryJson[];

  // 违规规则统计
  topViolationRules: {
    ruleId: string;
    ruleName: string;
    count: number;
    totalDeductionAmount: number;
  }[];

  // 全部演练结果明细
  results: DrillResultJson[];

  // 高风险案例（快速访问）
  highRiskCases: DrillResultJson[];
}

/**
 * 科室风险汇总（JSON 导出格式）
 */
export interface DeptSummaryJson {
  deptCode: string;
  deptName: string;
  totalRecords: number;
  highRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
  totalDeductionRisk: number;
  highRiskRate: string;
  topViolationTypes: {
    ruleName: string;
    count: number;
  }[];
}

/**
 * 演练结果（JSON 导出格式，增强版）
 */
export interface DrillResultJson {
  recordId: string;
  patientId: string;
  deptCode: string;
  deptName: string;
  diagnosisCodes: string[];
  surgeryCode?: string;
  surgeryName?: string;
  totalAmount: number;
  settlementDate: string;
  drgCode?: string;
  drgName?: string;

  // 演练评估结果
  violationCount: number;
  deductionScore: number;
  riskLevel: 'high' | 'medium' | 'low';

  // 触发的规则详情
  triggeredRules: RuleViolationJson[];

  // 整改建议
  recommendations: string[];

  // 扣款预估
  estimatedDeductionAmount: number;
}

/**
 * 规则违规（JSON 导出格式）
 */
export interface RuleViolationJson {
  ruleId: string;
  ruleName: string;
  category: string;
  severity: number;
  deductionRate: number;
  deductionAmount: number;
  details: string;
  evidence: {
    field: string;
    expected: string;
    actual: string;
  }[];
  recommendation: string;
}

/**
 * JSON 导出器类
 */
export class JsonExporter {
  private readonly generatorName = 'insurance-drill-sandbox';
  private readonly reportVersion = '1.0';

  /**
   * 导出演练结果为结构化 JSON
   * @param results 演练结果列表
   * @param report 演练报告（汇总信息）
   * @param dataFile 数据文件名
   * @param rulesFile 规则文件名
   * @param ruleVersion 规则版本
   * @returns JSON 字符串
   */
  exportToJson(
    results: DrillResult[],
    report: Partial<DrillReport>,
    dataFile: string = '',
    rulesFile: string = '',
    ruleVersion?: string
  ): string {
    const jsonReport = this.buildJsonReport(results, report, dataFile, rulesFile, ruleVersion);
    return JSON.stringify(jsonReport, null, 2);
  }

  /**
   * 导出为压缩的 JSON（无缩进，适合传输）
   */
  exportToJsonMinified(
    results: DrillResult[],
    report: Partial<DrillReport>,
    dataFile: string = '',
    rulesFile: string = ''
  ): string {
    const jsonReport = this.buildJsonReport(results, report, dataFile, rulesFile);
    return JSON.stringify(jsonReport);
  }

  /**
   * 构建完整的 JSON 报告对象
   */
  private buildJsonReport(
    results: DrillResult[],
    _report: Partial<DrillReport>,
    dataFile: string,
    rulesFile: string,
    ruleVersion?: string
  ): JsonDrillReport {
    const totalRecords = results.length;
    const highRiskResults = results.filter(r => r.riskLevel === 'high');
    const mediumRiskResults = results.filter(r => r.riskLevel === 'medium');
    const lowRiskResults = results.filter(r => r.riskLevel === 'low');

    // 计算总扣款风险
    const totalDeductionRisk = results.reduce((sum, r) => {
      return sum + r.triggeredRules.reduce((s, v) => s + v.deductionAmount, 0);
    }, 0);

    // 平均扣分
    const averageDeductionScore = totalRecords > 0
      ? results.reduce((sum, r) => sum + r.deductionScore, 0) / totalRecords
      : 0;

    // 科室汇总
    const deptSummary = this.buildDeptSummary(results);

    // 违规规则统计
    const topViolationRules = this.buildViolationRuleStats(results);

    return {
      meta: {
        generatedAt: new Date().toISOString(),
        generator: this.generatorName,
        version: this.reportVersion,
        dataFile,
        rulesFile,
        ruleVersion,
      },
      summary: {
        totalRecords,
        passedRecords: lowRiskResults.length,
        highRiskCount: highRiskResults.length,
        mediumRiskCount: mediumRiskResults.length,
        lowRiskCount: lowRiskResults.length,
        totalDeductionRisk: Math.round(totalDeductionRisk * 100) / 100,
        highRiskRate: totalRecords > 0
          ? ((highRiskResults.length / totalRecords) * 100).toFixed(2) + '%'
          : '0.00%',
        averageDeductionScore: Math.round(averageDeductionScore * 100) / 100,
      },
      deptSummary,
      topViolationRules,
      results: results.map(r => this.convertResultToJson(r)),
      highRiskCases: highRiskResults.map(r => this.convertResultToJson(r)),
    };
  }

  /**
   * 构建科室汇总
   */
  private buildDeptSummary(results: DrillResult[]): DeptSummaryJson[] {
    const deptMap = new Map<string, DeptSummaryJson>();

    for (const r of results) {
      const key = r.deptCode;
      if (!deptMap.has(key)) {
        deptMap.set(key, {
          deptCode: r.deptCode,
          deptName: r.deptName || r.deptCode,
          totalRecords: 0,
          highRiskCount: 0,
          mediumRiskCount: 0,
          lowRiskCount: 0,
          totalDeductionRisk: 0,
          highRiskRate: '0.00%',
          topViolationTypes: [],
        });
      }

      const dept = deptMap.get(key)!;
      dept.totalRecords++;
      dept.totalDeductionRisk += r.triggeredRules.reduce((s, v) => s + v.deductionAmount, 0);

      if (r.riskLevel === 'high') dept.highRiskCount++;
      else if (r.riskLevel === 'medium') dept.mediumRiskCount++;
      else dept.lowRiskCount++;
    }

    // 汇总违规类型
    for (const r of results) {
      const key = r.deptCode;
      const dept = deptMap.get(key);
      if (!dept) continue;

      for (const v of r.triggeredRules) {
        const existing = dept.topViolationTypes.find(t => t.ruleName === v.ruleName);
        if (existing) {
          existing.count++;
        } else {
          dept.topViolationTypes.push({ ruleName: v.ruleName, count: 1 });
        }
      }
      // 只保留 Top3 违规类型
      dept.topViolationTypes.sort((a, b) => b.count - a.count);
      dept.topViolationTypes = dept.topViolationTypes.slice(0, 3);
    }

    // 计算高风险占比并排序
    for (const dept of deptMap.values()) {
      dept.totalDeductionRisk = Math.round(dept.totalDeductionRisk * 100) / 100;
      dept.highRiskRate = dept.totalRecords > 0
        ? ((dept.highRiskCount / dept.totalRecords) * 100).toFixed(2) + '%'
        : '0.00%';
    }

    return Array.from(deptMap.values()).sort(
      (a, b) => b.totalDeductionRisk - a.totalDeductionRisk
    );
  }

  /**
   * 构建违规规则统计
   */
  private buildViolationRuleStats(results: DrillResult[]): JsonDrillReport['topViolationRules'] {
    const ruleStats = new Map<string, {
      ruleId: string;
      ruleName: string;
      count: number;
      totalDeductionAmount: number;
    }>();

    for (const r of results) {
      for (const v of r.triggeredRules) {
        const key = v.ruleId;
        const existing = ruleStats.get(key);
        if (existing) {
          existing.count++;
          existing.totalDeductionAmount += v.deductionAmount;
        } else {
          ruleStats.set(key, {
            ruleId: v.ruleId,
            ruleName: v.ruleName,
            count: 1,
            totalDeductionAmount: v.deductionAmount,
          });
        }
      }
    }

    return Array.from(ruleStats.values())
      .sort((a, b) => b.count - a.count)
      .map(r => ({
        ...r,
        totalDeductionAmount: Math.round(r.totalDeductionAmount * 100) / 100,
      }));
  }

  /**
   * 转换演练结果为 JSON 格式
   */
  private convertResultToJson(r: DrillResult): DrillResultJson {
    const estimatedDeductionAmount = r.triggeredRules.reduce((s, v) => s + v.deductionAmount, 0);

    return {
      recordId: r.recordId,
      patientId: r.patientId,
      deptCode: r.deptCode,
      deptName: r.deptName,
      diagnosisCodes: [],  // 原始数据中无此字段，从 settlementRecord 可扩展
      surgeryCode: r.drgCode,
      surgeryName: r.drgName,
      totalAmount: r.totalAmount,
      settlementDate: '',
      drgCode: r.drgCode,
      drgName: r.drgName,
      violationCount: r.violationCount,
      deductionScore: Math.round(r.deductionScore * 100) / 100,
      riskLevel: r.riskLevel,
      triggeredRules: r.triggeredRules.map(v => this.convertViolationToJson(v)),
      recommendations: r.recommendations,
      estimatedDeductionAmount: Math.round(estimatedDeductionAmount * 100) / 100,
    };
  }

  /**
   * 转换规则违规为 JSON 格式
   */
  private convertViolationToJson(v: RuleViolation): RuleViolationJson {
    return {
      ruleId: v.ruleId,
      ruleName: v.ruleName,
      category: 'other',  // RuleViolation 中无 category 字段
      severity: v.severity,
      deductionRate: v.deductionRate,
      deductionAmount: Math.round(v.deductionAmount * 100) / 100,
      details: v.details,
      evidence: v.evidence || [],
      recommendation: v.recommendation,
    };
  }
}

export default JsonExporter;