/**
 * 医保自检演练沙盘 - 插件管理器
 * 管理插件的注册、加载和调度
 */

import { readFileSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';
import type {
  RulePlugin,
  PluginRegistration,
  PluginLoadResult,
  PluginValidationResult,
  PluginManagerConfig
} from './plugin-interface.js';
import type { SettlementRecord, RuleViolation, MedicalInsuranceRule } from '../types/index.js';

export class PluginManager {
  private plugins: Map<string, PluginRegistration> = new Map();
  private config: PluginManagerConfig;

  constructor(config: PluginManagerConfig = {}) {
    this.config = {
      pluginsDir: config.pluginsDir ?? 'data/plugins',
      autoLoadBuiltin: config.autoLoadBuiltin ?? true
    };
  }

  /**
   * 注册插件
   */
  registerPlugin(plugin: RulePlugin): PluginLoadResult {
    try {
      // 验证插件
      const validation = this.validatePlugin(plugin);
      if (!validation.valid) {
        return {
          success: false,
          error: `插件验证失败: ${validation.errors.join(', ')}`
        };
      }

      // 检查是否已存在
      if (this.plugins.has(plugin.pluginId)) {
        return {
          success: false,
          error: `插件 ${plugin.pluginId} 已存在`
        };
      }

      // 检查依赖
      if (plugin.dependencies && plugin.dependencies.length > 0) {
        for (const depId of plugin.dependencies) {
          if (!this.plugins.has(depId)) {
            return {
              success: false,
              error: `缺少依赖插件: ${depId}`
            };
          }
        }
      }

      // 注册插件
      this.plugins.set(plugin.pluginId, {
        plugin,
        registeredAt: new Date().toISOString(),
        enabled: true
      });

      return { success: true, plugin };
    } catch (error) {
      return {
        success: false,
        error: `注册插件失败: ${error instanceof Error ? error.message : error}`
      };
    }
  }

  /**
   * 注销插件
   */
  unregisterPlugin(pluginId: string): boolean {
    return this.plugins.delete(pluginId);
  }

  /**
   * 启用/禁用插件
   */
  setPluginEnabled(pluginId: string, enabled: boolean): boolean {
    const reg = this.plugins.get(pluginId);
    if (!reg) {
      return false;
    }
    reg.enabled = enabled;
    return true;
  }

  /**
   * 获取所有已注册插件
   */
  getAllPlugins(): RulePlugin[] {
    return Array.from(this.plugins.values())
      .filter(reg => reg.enabled)
      .map(reg => reg.plugin);
  }

  /**
   * 获取插件注册信息
   */
  getPluginRegistration(pluginId: string): PluginRegistration | undefined {
    return this.plugins.get(pluginId);
  }

  /**
   * 获取所有插件（包括禁用的）
   */
  getAllPluginRegistrations(): PluginRegistration[] {
    return Array.from(this.plugins.values());
  }

  /**
   * 获取所有规则（包括内置和插件规则）
   */
  getAllRules(): MedicalInsuranceRule[] {
    const rules: MedicalInsuranceRule[] = [];
    for (const reg of this.plugins.values()) {
      if (reg.enabled) {
        rules.push(...reg.plugin.rules);
      }
    }
    return rules;
  }

  /**
   * 获取启用的规则数量
   */
  getEnabledRuleCount(): number {
    return this.getAllRules().filter(r => r.enabled !== false).length;
  }

  /**
   * 从文件加载插件
   */
  loadPluginFromFile(filePath: string): PluginLoadResult {
    try {
      if (!existsSync(filePath)) {
        return { success: false, error: `文件不存在: ${filePath}` };
      }

      const content = readFileSync(filePath, 'utf-8');
      const plugin = JSON.parse(content) as RulePlugin;

      return this.registerPlugin(plugin);
    } catch (error) {
      return {
        success: false,
        error: `加载插件失败: ${error instanceof Error ? error.message : error}`
      };
    }
  }

  /**
   * 从目录加载所有插件
   */
  loadPluginsFromDir(dirPath?: string): { loaded: number; failed: number; errors: string[] } {
    const targetDir = dirPath ?? this.config.pluginsDir!;
    const result = { loaded: 0, failed: 0, errors: [] as string[] };

    try {
      if (!existsSync(targetDir)) {
        result.errors.push(`目录不存在: ${targetDir}`);
        return result;
      }

      const files = readdirSync(targetDir).filter((f: string) =>
        f.endsWith('.json') || f.endsWith('.js')
      );

      for (const file of files) {
        const filePath = join(targetDir, file);
        const loadResult = this.loadPluginFromFile(filePath);
        if (loadResult.success) {
          result.loaded++;
        } else {
          result.failed++;
          result.errors.push(`${file}: ${loadResult.error}`);
        }
      }
    } catch (error) {
      result.errors.push(`读取目录失败: ${error instanceof Error ? error.message : error}`);
    }

    return result;
  }

  /**
   * 使用自定义评估器运行插件
   */
  runCustomEvaluator(record: SettlementRecord, pluginId: string): RuleViolation[] {
    const reg = this.plugins.get(pluginId);
    if (!reg || !reg.enabled || !reg.plugin.evaluator) {
      return [];
    }

    try {
      return reg.plugin.evaluator(record);
    } catch (error) {
      console.warn(`插件 ${pluginId} 评估器执行失败:`, error);
      return [];
    }
  }

  /**
   * 运行所有自定义评估器
   */
  runAllCustomEvaluators(record: SettlementRecord): RuleViolation[] {
    const allViolations: RuleViolation[] = [];

    for (const reg of this.plugins.values()) {
      if (reg.enabled && reg.plugin.evaluator) {
        try {
          const violations = reg.plugin.evaluator(record);
          allViolations.push(...violations);
        } catch (error) {
          console.warn(`插件 ${reg.plugin.pluginId} 评估器执行失败:`, error);
        }
      }
    }

    return allViolations;
  }

  /**
   * 验证插件
   */
  validatePlugin(plugin: unknown): PluginValidationResult {
    const errors: string[] = [];

    if (!plugin || typeof plugin !== 'object') {
      return { valid: false, errors: ['插件必须是对象'] };
    }

    const p = plugin as Record<string, unknown>;

    // 必需字段
    if (!p.pluginId || typeof p.pluginId !== 'string') {
      errors.push('缺少有效 pluginId');
    }
    if (!p.name || typeof p.name !== 'string') {
      errors.push('缺少有效 name');
    }
    if (!Array.isArray(p.rules)) {
      errors.push('缺少有效 rules 数组');
    } else {
      // 验证每条规则
      for (let i = 0; i < p.rules.length; i++) {
        const rule = p.rules[i] as Record<string, unknown>;
        if (!rule.ruleId || !rule.name || !rule.condition) {
          errors.push(`规则 ${i} 缺少必需字段 (ruleId, name, condition)`);
        }
      }
    }

    // 可选字段验证
    if (p.evaluator && typeof p.evaluator !== 'function') {
      errors.push('evaluator 必须是函数');
    }
    if (p.dependencies && !Array.isArray(p.dependencies)) {
      errors.push('dependencies 必须是数组');
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * 获取插件列表摘要
   */
  getPluginSummary(): { total: number; enabled: number; disabled: number; totalRules: number } {
    let enabled = 0;
    let disabled = 0;
    let totalRules = 0;

    for (const reg of this.plugins.values()) {
      if (reg.enabled) {
        enabled++;
        totalRules += reg.plugin.rules.length;
      } else {
        disabled++;
      }
    }

    return {
      total: this.plugins.size,
      enabled,
      disabled,
      totalRules
    };
  }

  /**
   * 清除所有插件
   */
  clear(): void {
    this.plugins.clear();
  }
}

// 默认实例
export const defaultPluginManager = new PluginManager();
