/**
 * 风险评分器 - 基于规则违规计算拒付风险评分
 */

import type { RuleViolation, SettlementRecord } from '../types/index.js';

/**
 * RiskScorer 类 - 计算拒付风险评分
 */
export class RiskScorer {
  /**
   * 计算风险评分
   * 公式：score = Σ(severity * deductionRate * 金额系数)
   * 金额系数 = min(totalAmount / 10000, 2)，上限为2（即金额>=20000时系数封顶）
   */
  calculateScore(violations: RuleViolation[], record: SettlementRecord): number {
    if (violations.length === 0) {
      return 0;
    }

    // 金额系数：金额越大，风险系数越高，但有上限
    const amountCoefficient = Math.min(record.totalAmount / 10000, 2);

    // 加权求和
    let totalScore = 0;
    for (const v of violations) {
      // severity: 1-5, deductionRate: 0-1
      // 基础风险分 = severity * deductionRate * 金额系数
      const baseScore = v.severity * v.deductionRate * amountCoefficient;
      totalScore += baseScore;
    }

    // 归一化到 [0, 1] 范围（假设最大可能是 5 * 5 * 2 = 50）
    const normalizedScore = Math.min(totalScore / 50, 1);
    return Math.round(normalizedScore * 100) / 100; // 保留两位小数
  }

  /**
   * 根据评分分配风险等级
   * high: >= 0.7
   * medium: >= 0.4
   * low: < 0.4
   */
  assignRiskLevel(score: number): 'high' | 'medium' | 'low' {
    if (score >= 0.7) {
      return 'high';
    } else if (score >= 0.4) {
      return 'medium';
    } else {
      return 'low';
    }
  }

  /**
   * 根据触发的规则生成整改建议
   */
  getRecommendations(violations: RuleViolation[]): string[] {
    const recommendations: string[] = [];
    const seen = new Set<string>();

    for (const v of violations) {
      // 避免重复建议
      if (!seen.has(v.recommendation)) {
        seen.add(v.recommendation);
        recommendations.push(v.recommendation);
      }
    }

    // 按严重程度排序建议（严重的在前）
    const sortedRecommendations: string[] = [];
    const sortedViolations = [...violations].sort((a, b) => b.severity - a.severity);

    for (const v of sortedViolations) {
      if (!sortedRecommendations.includes(v.recommendation)) {
        sortedRecommendations.push(v.recommendation);
      }
    }

    return sortedRecommendations;
  }

  /**
   * 计算预估扣款金额
   */
  calculateDeductionAmount(violation: RuleViolation, record: SettlementRecord): number {
    // 扣款金额 = 总金额 * 扣款比例 * 严重程度系数
    // 严重程度系数 = severity / 3（1-5映射到0.33-1.67）
    const severityCoefficient = violation.severity / 3;
    const deductionAmount = record.totalAmount * violation.deductionRate * severityCoefficient;
    return Math.round(deductionAmount * 100) / 100;
  }
}
