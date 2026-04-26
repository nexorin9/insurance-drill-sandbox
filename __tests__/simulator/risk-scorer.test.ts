/**
 * RiskScorer 单元测试
 */

import { describe, it, expect } from '@jest/globals';
import { RiskScorer } from '../../src/simulator/risk-scorer.js';
import type { RuleViolation, SettlementRecord } from '../../src/types/index.js';

describe('RiskScorer', () => {
  const scorer = new RiskScorer();

  describe('calculateScore', () => {
    it('应返回0当没有违规', () => {
      const record = createMockRecord('R001', 10000);
      const score = scorer.calculateScore([], record);
      expect(score).toBe(0);
    });

    it('应正确计算单个违规的评分', () => {
      const record = createMockRecord('R001', 10000);
      const violations = [createMockViolation('R001', 'V001', 3, 0.5)];
      const score = scorer.calculateScore(violations, record);
      // severity=3, deductionRate=0.5, amountCoefficient=1 (10000/10000)
      // baseScore = 3 * 0.5 * 1 = 1.5
      // normalizedScore = 1.5 / 50 = 0.03
      expect(score).toBe(0.03);
    });

    it('应正确计算多个违规的评分', () => {
      const record = createMockRecord('R001', 20000);
      const violations = [
        createMockViolation('R001', 'V001', 3, 0.5),
        createMockViolation('R001', 'V002', 4, 0.3),
      ];
      const score = scorer.calculateScore(violations, record);
      // amountCoefficient = min(20000/10000, 2) = 2
      // baseScore1 = 3 * 0.5 * 2 = 3
      // baseScore2 = 4 * 0.3 * 2 = 2.4
      // totalScore = 5.4
      // normalizedScore = 5.4 / 50 = 0.108
      expect(score).toBe(0.11);
    });

    it('金额系数应在20000时封顶', () => {
      const record = createMockRecord('R001', 50000);
      const violations = [createMockViolation('R001', 'V001', 5, 1.0)];
      const score = scorer.calculateScore(violations, record);
      // amountCoefficient = min(50000/10000, 2) = 2 (封顶)
      // baseScore = 5 * 1.0 * 2 = 10
      // normalizedScore = 10 / 50 = 0.2
      expect(score).toBe(0.2);
    });
  });

  describe('assignRiskLevel', () => {
    it('应正确分配高风险等级 (>=0.7)', () => {
      expect(scorer.assignRiskLevel(0.7)).toBe('high');
      expect(scorer.assignRiskLevel(0.8)).toBe('high');
      expect(scorer.assignRiskLevel(1.0)).toBe('high');
    });

    it('应正确分配中风险等级 (>=0.4, <0.7)', () => {
      expect(scorer.assignRiskLevel(0.4)).toBe('medium');
      expect(scorer.assignRiskLevel(0.5)).toBe('medium');
      expect(scorer.assignRiskLevel(0.69)).toBe('medium');
    });

    it('应正确分配低风险等级 (<0.4)', () => {
      expect(scorer.assignRiskLevel(0)).toBe('low');
      expect(scorer.assignRiskLevel(0.1)).toBe('low');
      expect(scorer.assignRiskLevel(0.39)).toBe('low');
    });
  });

  describe('getRecommendations', () => {
    it('应返回去重后的建议列表', () => {
      const violations = [
        createMockViolation('R001', 'V001', 3, 0.5, '建议A'),
        createMockViolation('R001', 'V002', 4, 0.3, '建议B'),
        createMockViolation('R001', 'V003', 2, 0.2, '建议A'), // 重复
      ];
      const recommendations = scorer.getRecommendations(violations);
      expect(recommendations).toEqual(['建议B', '建议A']); // 按严重程度排序
    });

    it('应按严重程度排序建议', () => {
      const violations = [
        createMockViolation('R001', 'V001', 2, 0.5, '低严重建议'),
        createMockViolation('R001', 'V002', 5, 0.3, '高严重建议'),
        createMockViolation('R001', 'V003', 3, 0.2, '中严重建议'),
      ];
      const recommendations = scorer.getRecommendations(violations);
      expect(recommendations[0]).toBe('高严重建议');
      expect(recommendations[1]).toBe('中严重建议');
      expect(recommendations[2]).toBe('低严重建议');
    });
  });

  describe('calculateDeductionAmount', () => {
    it('应正确计算扣款金额', () => {
      const record = createMockRecord('R001', 10000);
      const violation = createMockViolation('R001', 'V001', 3, 0.5);
      const amount = scorer.calculateDeductionAmount(violation, record);
      // severityCoefficient = 3 / 3 = 1
      // deductionAmount = 10000 * 0.5 * 1 = 5000
      expect(amount).toBe(5000);
    });

    it('应考虑严重程度系数', () => {
      const record = createMockRecord('R001', 10000);
      const violation = createMockViolation('R001', 'V001', 5, 0.5);
      const amount = scorer.calculateDeductionAmount(violation, record);
      // severityCoefficient = 5 / 3 ≈ 1.67
      // deductionAmount = 10000 * 0.5 * 1.67 ≈ 8333.33
      expect(amount).toBeCloseTo(8333.33, 1);
    });
  });
});

// 辅助函数：创建模拟结算记录
function createMockRecord(recordId: string, totalAmount: number): SettlementRecord {
  return {
    recordId,
    patientId: `P-${recordId}`,
    deptCode: 'D001',
    deptName: '心内科',
    diagnosisCodes: ['I25.101'],
    billingItems: [],
    totalAmount,
    settlementDate: '2024-01-15',
  };
}

// 辅助函数：创建模拟违规
function createMockViolation(
  recordId: string,
  ruleId: string,
  severity: number,
  deductionRate: number,
  recommendation = '请检查并整改'
): RuleViolation {
  return {
    ruleId,
    ruleName: `规则${ruleId}`,
    recordId,
    severity,
    deductionRate,
    deductionAmount: 0,
    details: '测试违规',
    evidence: [],
    recommendation,
  };
}
