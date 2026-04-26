/**
 * 医保规则引擎
 * 基于 json-logic 评估结算记录是否违反规则
 */

import type {
  SettlementRecord,
  MedicalInsuranceRule,
  RuleViolation,
  RuleEngine as RuleEngineInterface
} from '../types/index.js';
import { JsonLogic } from './json-logic.js';
import type { JsonLogicOptions } from './json-logic.js';
import type { RuleEngineConfig } from '../types/rule.types.js';

export class RuleEngine implements RuleEngineInterface {
  private jsonLogic: JsonLogic;
  private rules: MedicalInsuranceRule[] = [];

  constructor(options?: JsonLogicOptions & RuleEngineConfig) {
    this.jsonLogic = new JsonLogic({
      varResolver: options?.varResolver ?? this.resolveVar.bind(this),
      maxRecursionDepth: options?.maxRecursionDepth ?? 10,
      strictMode: options?.strictMode ?? false
    });
  }

  /**
   * 设置规则列表
   */
  setRules(rules: MedicalInsuranceRule[]): void {
    this.rules = rules.filter(r => r.enabled !== false);
  }

  /**
   * 获取当前规则列表
   */
  getRules(): MedicalInsuranceRule[] {
    return this.rules;
  }

  /**
   * 从配置管理器加载规则
   */
  loadRules(rules: MedicalInsuranceRule[]): void {
    this.rules = rules;
  }

  /**
   * 评估单条结算记录是否违反指定规则
   */
  evaluate(record: SettlementRecord, rule: MedicalInsuranceRule): RuleViolation | null {
    try {
      const matched = this.jsonLogic.evaluate(rule.condition, record);

      if (!matched) {
        return null;
      }

      // 计算预估扣款金额
      const deductionAmount = record.totalAmount * rule.deductionRate;

      // 构建证据数据
      const evidence = this.buildEvidence(record, rule);

      // 触发违规
      return {
        ruleId: rule.ruleId,
        ruleName: rule.name,
        recordId: record.recordId,
        severity: rule.severity,
        deductionRate: rule.deductionRate,
        deductionAmount,
        details: `触发规则: ${rule.name}。描述: ${rule.description}`,
        evidence,
        recommendation: rule.recommendation
      };
    } catch (error) {
      // 规则评估失败时记录但不影响流程
      console.warn(`规则 ${rule.ruleId} 评估失败:`, error);
      return null;
    }
  }

  /**
   * 使用规则列表评估所有结算记录
   */
  evaluateAll(records: SettlementRecord[], rules?: MedicalInsuranceRule[]): RuleViolation[] {
    const targetRules = rules ?? this.rules;
    const violations: RuleViolation[] = [];

    for (const record of records) {
      for (const rule of targetRules) {
        if (rule.enabled === false) continue;

        const violation = this.evaluate(record, rule);
        if (violation) {
          violations.push(violation);
        }
      }
    }

    return violations;
  }

  /**
   * 解析变量（支持嵌套路径）
   */
  private resolveVar(varName: string, data: object): any {
    const parts = varName.split('.');
    let current: any = data;

    for (const part of parts) {
      if (current === null || current === undefined) {
        return undefined;
      }

      // 处理数组索引访问
      const arrayMatch = part.match(/^(\w+)\[(\d+)\]$/);
      if (arrayMatch) {
        const [, key, index] = arrayMatch;
        current = current[key];
        if (Array.isArray(current)) {
          current = current[parseInt(index, 10)];
        } else {
          return undefined;
        }
      } else {
        current = current[part];
      }
    }

    return current;
  }

  /**
   * 构建违规证据
   */
  private buildEvidence(record: SettlementRecord, rule: MedicalInsuranceRule): RuleViolation['evidence'] {
    const evidence: RuleViolation['evidence'] = [];

    // 根据规则条件提取相关证据
    const condition = rule.condition;
    const fields = this.extractFieldsFromCondition(condition);

    for (const field of fields) {
      const value = this.resolveVar(field, record);
      if (value !== undefined) {
        evidence.push({
          field,
          expected: this.describeExpected(rule),
          actual: String(value)
        });
      }
    }

    // 如果没有提取到证据，添加基本金额证据
    if (evidence.length === 0) {
      evidence.push({
        field: 'totalAmount',
        expected: '符合规则约束',
        actual: String(record.totalAmount)
      });
    }

    return evidence;
  }

  /**
   * 从条件表达式中提取字段名
   */
  private extractFieldsFromCondition(condition: object, fields: Set<string> = new Set()): string[] {
    if (condition === null || typeof condition !== 'object') {
      return [];
    }

    for (const [key, value] of Object.entries(condition)) {
      if (key === 'var' && typeof value === 'string') {
        fields.add(value);
      } else if (typeof value === 'object' && value !== null) {
        this.extractFieldsFromCondition(value as object, fields);
      }
    }

    return Array.from(fields);
  }

  /**
   * 描述规则期望
   */
  private describeExpected(rule: MedicalInsuranceRule): string {
    return `${rule.name} (${rule.category})`;
  }
}

// 默认实例
export const defaultRuleEngine = new RuleEngine();