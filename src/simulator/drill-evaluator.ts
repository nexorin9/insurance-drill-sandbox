/**
 * 演练评估器 - 整合规则引擎和评分器，运行完整演练
 */

import type {
  SettlementRecord,
  MedicalInsuranceRule,
  RuleViolation,
  DrillResult,
} from '../types/index.js';
import { RiskScorer } from './risk-scorer.js';
import type { RuleEngine } from '../types/index.js';
import { DrillEngineError } from '../errors/index.js';

/**
 * DrillEvaluator 类 - 演练评估器
 */
export class DrillEvaluator {
  private ruleEngine: RuleEngine;
  private riskScorer: RiskScorer;

  constructor(ruleEngine: RuleEngine) {
    this.ruleEngine = ruleEngine;
    this.riskScorer = new RiskScorer();
  }

  /**
   * 运行完整演练
   * @param records 结算记录列表
   * @param rules 医保规则列表
   * @returns 演练结果列表
   */
  runDrill(records: SettlementRecord[], rules: MedicalInsuranceRule[]): DrillResult[] {
    // 处理空数据情况
    if (!records || records.length === 0) {
      console.warn('[演练引擎] 结算记录为空');
      return [];
    }

    if (!rules || rules.length === 0) {
      console.warn('[演练引擎] 规则列表为空');
      // 返回所有记录为低风险
      return records.map(record => ({
        recordId: record.recordId,
        patientId: record.patientId,
        deptCode: record.deptCode,
        deptName: record.deptName,
        totalAmount: record.totalAmount,
        violationCount: 0,
        deductionScore: 0,
        riskLevel: 'low' as const,
        triggeredRules: [],
        recommendations: ['当前无活跃规则，无需整改'],
        drgCode: record.drgCode,
        drgName: record.drgName,
      }));
    }

    // 只使用启用的规则
    const enabledRules = rules.filter(r => r.enabled !== false);

    if (enabledRules.length === 0) {
      console.warn('[演练引擎] 没有启用的规则');
      return records.map(record => ({
        recordId: record.recordId,
        patientId: record.patientId,
        deptCode: record.deptCode,
        deptName: record.deptName,
        totalAmount: record.totalAmount,
        violationCount: 0,
        deductionScore: 0,
        riskLevel: 'low' as const,
        triggeredRules: [],
        recommendations: ['所有规则已禁用，无需整改'],
        drgCode: record.drgCode,
        drgName: record.drgName,
      }));
    }

    // 评估所有记录
    let violations: RuleViolation[];
    try {
      violations = this.ruleEngine.evaluateAll(records, enabledRules);
    } catch (error) {
      throw new DrillEngineError(
        `规则评估失败`,
        error instanceof Error ? error.message : String(error)
      );
    }

    // 按 recordId 分组 violations
    const violationsByRecord = new Map<string, RuleViolation[]>();
    for (const v of violations) {
      if (!violationsByRecord.has(v.recordId)) {
        violationsByRecord.set(v.recordId, []);
      }
      violationsByRecord.get(v.recordId)!.push(v);
    }

    // 生成每条记录的演练结果
    const results: DrillResult[] = [];

    for (const record of records) {
      const recordViolations = violationsByRecord.get(record.recordId) || [];
      const score = this.riskScorer.calculateScore(recordViolations, record);
      const riskLevel = this.riskScorer.assignRiskLevel(score);
      const recommendations = this.riskScorer.getRecommendations(recordViolations);

      // 计算总扣款风险
      let totalDeductionRisk = 0;
      for (const v of recordViolations) {
        totalDeductionRisk += this.riskScorer.calculateDeductionAmount(v, record);
      }

      results.push({
        recordId: record.recordId,
        patientId: record.patientId,
        deptCode: record.deptCode,
        deptName: record.deptName,
        totalAmount: record.totalAmount,
        violationCount: recordViolations.length,
        deductionScore: score,
        riskLevel,
        triggeredRules: recordViolations,
        recommendations,
        drgCode: record.drgCode,
        drgName: record.drgName,
      });
    }

    // 按风险评分降序排序
    results.sort((a, b) => b.deductionScore - a.deductionScore);

    return results;
  }

  /**
   * 获取演练摘要统计
   */
  getSummary(results: DrillResult[]): {
    total: number;
    highRisk: number;
    mediumRisk: number;
    lowRisk: number;
    totalDeductionRisk: number;
  } {
    if (!results || results.length === 0) {
      return {
        total: 0,
        highRisk: 0,
        mediumRisk: 0,
        lowRisk: 0,
        totalDeductionRisk: 0,
      };
    }

    return {
      total: results.length,
      highRisk: results.filter(r => r.riskLevel === 'high').length,
      mediumRisk: results.filter(r => r.riskLevel === 'medium').length,
      lowRisk: results.filter(r => r.riskLevel === 'low').length,
      totalDeductionRisk: results.reduce((sum, r) => {
        const deductionRisk = r.triggeredRules.reduce((s, v) => s + this.riskScorer.calculateDeductionAmount(v, {
          recordId: r.recordId,
          patientId: r.patientId,
          deptCode: r.deptCode,
          deptName: r.deptName,
          diagnosisCodes: [],
          billingItems: [],
          totalAmount: r.totalAmount,
          settlementDate: '',
        }), 0);
        return sum + deductionRisk;
      }, 0),
    };
  }
}