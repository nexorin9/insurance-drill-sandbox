/**
 * 规则配置管理器测试
 */

import { describe, test, expect, beforeEach } from '@jest/globals';
import { RuleConfigManager } from '../../src/engine/rule-config.js';
import type { MedicalInsuranceRule } from '../../src/types/index.js';

describe('RuleConfigManager', () => {
  let manager: RuleConfigManager;

  beforeEach(() => {
    manager = new RuleConfigManager();
  });

  test('should add and get rule', () => {
    const rule: MedicalInsuranceRule = {
      ruleId: 'TEST-001',
      name: '测试规则',
      category: 'billing',
      description: '测试用规则',
      condition: { '==': [{ var: 'totalAmount' }, 100] },
      deductionRate: 0.1,
      severity: 1,
      recommendation: '测试建议',
      enabled: true
    };

    manager.addRule(rule);
    expect(manager.size()).toBe(1);
    expect(manager.getRule('TEST-001')).toEqual(rule);
  });

  test('should validate rule correctly', () => {
    const validRule: MedicalInsuranceRule = {
      ruleId: 'TEST-002',
      name: '有效规则',
      category: 'billing',
      description: '测试',
      condition: { '>': [{ var: 'totalAmount' }, 0] },
      deductionRate: 0.5,
      severity: 3,
      recommendation: '建议',
      enabled: true
    };

    const result = manager.validateRule(validRule);
    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  test('should detect invalid rule', () => {
    const invalidRule = {
      ruleId: '',
      name: '',
      category: 'billing',
      description: '测试',
      condition: null,
      deductionRate: 1.5,
      severity: 6
    } as unknown as MedicalInsuranceRule;

    const result = manager.validateRule(invalidRule);
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  test('should get rules by category', () => {
    const rules: MedicalInsuranceRule[] = [
      {
        ruleId: 'CAT-001',
        name: '规则1',
        category: 'billing',
        description: '',
        condition: {},
        deductionRate: 0.1,
        severity: 1,
        recommendation: '',
        enabled: true
      },
      {
        ruleId: 'CAT-002',
        name: '规则2',
        category: 'drg',
        description: '',
        condition: {},
        deductionRate: 0.2,
        severity: 2,
        recommendation: '',
        enabled: true
      }
    ];

    manager.addRule(rules[0]);
    manager.addRule(rules[1]);

    const billingRules = manager.getRulesByCategory('billing');
    expect(billingRules).toHaveLength(1);
    expect(billingRules[0].ruleId).toBe('CAT-001');
  });

  test('should enable/disable rule', () => {
    const rule: MedicalInsuranceRule = {
      ruleId: 'EN-001',
      name: '启用测试',
      category: 'billing',
      description: '',
      condition: {},
      deductionRate: 0.1,
      severity: 1,
      recommendation: '',
      enabled: true
    };

    manager.addRule(rule);
    expect(manager.getEnabledRules()).toHaveLength(1);

    manager.setRuleEnabled('EN-001', false);
    expect(manager.getEnabledRules()).toHaveLength(0);
  });

  test('should remove rule', () => {
    const rule: MedicalInsuranceRule = {
      ruleId: 'DEL-001',
      name: '删除测试',
      category: 'billing',
      description: '',
      condition: {},
      deductionRate: 0.1,
      severity: 1,
      recommendation: '',
      enabled: true
    };

    manager.addRule(rule);
    expect(manager.size()).toBe(1);

    const removed = manager.removeRule('DEL-001');
    expect(removed).toBe(true);
    expect(manager.size()).toBe(0);
  });

  test('should clear all rules', () => {
    const rules: MedicalInsuranceRule[] = [
      {
        ruleId: 'C-001',
        name: '规则1',
        category: 'billing',
        description: '',
        condition: {},
        deductionRate: 0.1,
        severity: 1,
        recommendation: '',
        enabled: true
      },
      {
        ruleId: 'C-002',
        name: '规则2',
        category: 'drg',
        description: '',
        condition: {},
        deductionRate: 0.2,
        severity: 2,
        recommendation: '',
        enabled: true
      }
    ];

    manager.addRule(rules[0]);
    manager.addRule(rules[1]);
    expect(manager.size()).toBe(2);

    manager.clear();
    expect(manager.size()).toBe(0);
  });
});