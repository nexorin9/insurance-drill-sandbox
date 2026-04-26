/**
 * 医保规则配置管理器
 * 管理医保审核规则的加载、验证和序列化
 */

import { readFile, stat } from 'fs/promises';
import { extname } from 'path';
import type { MedicalInsuranceRule } from '../types/index.js';
import type { RuleValidationResult } from '../types/rule.types.js';
import { RuleParseError } from '../errors/index.js';

export class RuleConfigManager {
  private rules: Map<string, MedicalInsuranceRule> = new Map();

  constructor() {
  }

  /**
   * 从文件加载规则
   * 支持 JSON 和 YAML 格式
   */
  async loadRulesFromFile(filePath: string): Promise<MedicalInsuranceRule[]> {
    // 检查文件是否存在
    try {
      await stat(filePath);
    } catch {
      throw new RuleParseError(`规则文件不存在或路径无效`, undefined, filePath);
    }

    let content: string;
    try {
      content = await readFile(filePath, 'utf-8');
    } catch (err) {
      throw new RuleParseError(`无法读取规则文件`, undefined, err instanceof Error ? err.message : String(err));
    }

    if (!content.trim()) {
      throw new RuleParseError(`规则文件为空`, undefined, filePath);
    }

    let rules: MedicalInsuranceRule[] = [];
    const ext = extname(filePath).toLowerCase();

    if (ext === '.json') {
      try {
        const data = JSON.parse(content);
        rules = Array.isArray(data) ? data : data.rules || [];
      } catch (err) {
        throw new RuleParseError(`JSON 格式错误`, undefined, err instanceof Error ? err.message : String(err));
      }
    } else if (ext === '.yaml' || ext === '.yml') {
      try {
        rules = this.parseYaml(content);
      } catch (err) {
        throw new RuleParseError(`YAML 解析失败`, undefined, err instanceof Error ? err.message : String(err));
      }
    } else {
      throw new RuleParseError(`不支持的规则文件格式: ${ext}`, undefined, `支持格式: .json, .yaml, .yml`);
    }

    if (!Array.isArray(rules)) {
      throw new RuleParseError(`规则数据格式错误：期望数组`, undefined, filePath);
    }

    if (rules.length === 0) {
      throw new RuleParseError(`规则文件为空或没有有效规则`, undefined, filePath);
    }

    // 验证并添加规则
    const validRules: MedicalInsuranceRule[] = [];
    for (const rule of rules) {
      const validation = this.validateRule(rule);
      if (validation.valid) {
        this.addRule(rule);
        validRules.push(rule);
      } else {
        console.warn(`规则 ${rule.ruleId} 验证失败: ${validation.errors.join(', ')}`);
      }
    }

    if (validRules.length === 0) {
      throw new RuleParseError(`没有通过验证的规则`, undefined, `请检查规则格式`);
    }

    return validRules;
  }

  /**
   * 添加规则
   */
  addRule(rule: MedicalInsuranceRule): void {
    this.rules.set(rule.ruleId, { ...rule, enabled: rule.enabled !== false });
  }

  /**
   * 移除规则
   */
  removeRule(ruleId: string): boolean {
    return this.rules.delete(ruleId);
  }

  /**
   * 获取规则
   */
  getRule(ruleId: string): MedicalInsuranceRule | undefined {
    return this.rules.get(ruleId);
  }

  /**
   * 获取所有已启用的规则
   */
  getEnabledRules(): MedicalInsuranceRule[] {
    return Array.from(this.rules.values()).filter(r => r.enabled !== false);
  }

  /**
   * 获取所有规则
   */
  getAllRules(): MedicalInsuranceRule[] {
    return Array.from(this.rules.values());
  }

  /**
   * 按类别获取规则
   */
  getRulesByCategory(category: string): MedicalInsuranceRule[] {
    return this.getAllRules().filter(r => r.category === category);
  }

  /**
   * 启用/禁用规则
   */
  setRuleEnabled(ruleId: string, enabled: boolean): boolean {
    const rule = this.rules.get(ruleId);
    if (rule) {
      rule.enabled = enabled;
      return true;
    }
    return false;
  }

  /**
   * 验证规则
   */
  validateRule(rule: MedicalInsuranceRule): RuleValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!rule.ruleId) {
      errors.push('规则ID不能为空');
    }

    if (!rule.name) {
      errors.push('规则名称不能为空');
    }

    if (!rule.category) {
      warnings.push('规则类别未指定');
    }

    if (typeof rule.condition !== 'object' || rule.condition === null) {
      errors.push('规则条件必须是对象');
    }

    if (typeof rule.deductionRate !== 'number' || rule.deductionRate < 0 || rule.deductionRate > 1) {
      errors.push('扣款比例必须在 0-1 之间');
    }

    if (typeof rule.severity !== 'number' || rule.severity < 1 || rule.severity > 5) {
      errors.push('严重程度必须在 1-5 之间');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * 导出规则到文件
   */
  async exportRules(filePath: string): Promise<void> {
    const rules = this.getAllRules();
    const ext = extname(filePath).toLowerCase();

    if (ext === '.json') {
      const content = JSON.stringify(rules, null, 2);
      await import('fs/promises').then(fs => fs.writeFile(filePath, content, 'utf-8'));
    } else {
      throw new Error(`不支持的导出格式: ${ext}`);
    }
  }

  /**
   * 简单的 YAML 解析（仅支持基本格式）
   */
  private parseYaml(content: string): MedicalInsuranceRule[] {
    const rules: MedicalInsuranceRule[] = [];
    const lines = content.split('\n');
    let currentRule: Record<string, any> | null = null;
    let currentKey = '';
    let inList = false;

    for (const line of lines) {
      const trimmed = line.trim();

      if (!trimmed || trimmed.startsWith('#')) {
        continue;
      }

      if (trimmed.startsWith('-')) {
        if (currentRule) {
          rules.push(currentRule as MedicalInsuranceRule);
        }
        currentRule = {};
        inList = true;
        continue;
      }

      if (inList && trimmed.includes(':')) {
        const [key, ...valueParts] = trimmed.split(':');
        currentKey = key.trim();
        const value = valueParts.join(':').trim();

        if (value.startsWith('[') && value.endsWith(']')) {
          // 简单列表解析
          currentRule![currentKey] = value.slice(1, -1).split(',').map(s => s.trim());
        } else if (value === '') {
          currentRule![currentKey] = {};
        } else {
          // 尝试解析为合适类型
          currentRule![currentKey] = this.parseYamlValue(value);
        }
      } else if (trimmed.includes(':') && !inList) {
        const [key, ...valueParts] = trimmed.split(':');
        currentKey = key.trim();
        const value = valueParts.join(':').trim();
        currentRule![currentKey] = this.parseYamlValue(value);
      }
    }

    if (currentRule) {
      rules.push(currentRule as MedicalInsuranceRule);
    }

    return rules;
  }

  /**
   * 解析 YAML 值
   */
  private parseYamlValue(value: string): any {
    // 布尔值
    if (value === 'true') return true;
    if (value === 'false') return false;

    // 数字
    if (!isNaN(Number(value))) return Number(value);

    // 字符串
    return value.replace(/^['"]|['"]$/g, '');
  }

  /**
   * 清除所有规则
   */
  clear(): void {
    this.rules.clear();
  }

  /**
   * 获取规则数量
   */
  size(): number {
    return this.rules.size;
  }
}

// 默认实例
export const defaultRuleConfigManager = new RuleConfigManager();