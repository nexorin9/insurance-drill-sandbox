/**
 * 医保自检演练沙盘 - 插件接口定义
 * 支持扩展演练规则集
 */

import type { SettlementRecord, RuleViolation, MedicalInsuranceRule } from '../types/index.js';

/**
 * 规则插件接口
 * 用于扩展医保演练规则的插件系统
 */
export interface RulePlugin {
  /** 插件唯一标识 */
  pluginId: string;
  /** 插件名称 */
  name: string;
  /** 插件版本 */
  version: string;
  /** 插件描述 */
  description: string;
  /** 插件提供的规则列表 */
  rules: MedicalInsuranceRule[];
  /** 可选的自定义评估器 */
  evaluator?: (record: SettlementRecord) => RuleViolation[];
  /** 插件作者 */
  author?: string;
  /** 插件依赖（其他插件ID） */
  dependencies?: string[];
  /** 插件配置 */
  config?: Record<string, unknown>;
}

/**
 * 插件注册信息
 */
export interface PluginRegistration {
  plugin: RulePlugin;
  registeredAt: string;
  enabled: boolean;
}

/**
 * 插件加载结果
 */
export interface PluginLoadResult {
  success: boolean;
  plugin?: RulePlugin;
  error?: string;
}

/**
 * 插件验证结果
 */
export interface PluginValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * 插件管理器配置
 */
export interface PluginManagerConfig {
  /** 插件目录路径 */
  pluginsDir?: string;
  /** 是否自动加载内置插件 */
  autoLoadBuiltin?: boolean;
}
