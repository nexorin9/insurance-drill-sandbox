/**
 * 规则引擎接口定义
 */

import type { MedicalInsuranceRule, RuleViolation, SettlementRecord } from './index.js';

/**
 * json-logic 变量解析器
 */
export type VarResolver = (varName: string, data: object) => any;

/**
 * 规则评估结果
 */
export interface EvaluationResult {
  /** 是否匹配 */
  matched: boolean;
  /** 违规信息（如匹配） */
  violation?: RuleViolation;
  /** 评估日志 */
  logs: string[];
}

/**
 * 规则引擎接口
 */
export interface RuleEngineInterface {
  /**
   * 评估单条结算记录是否违反规则
   */
  evaluate(record: SettlementRecord, rule: MedicalInsuranceRule): EvaluationResult;

  /**
   * 使用规则列表评估所有结算记录
   */
  evaluateAll(
    records: SettlementRecord[],
    rules: MedicalInsuranceRule[]
  ): RuleViolation[];
}

/**
 * 规则评估器配置
 */
export interface RuleEngineConfig {
  /** 是否启用缓存 */
  enableCache?: boolean;
  /** 变量解析器 */
  varResolver?: VarResolver;
  /** 最大递归深度（用于防止循环引用） */
  maxRecursionDepth?: number;
  /** 严格模式（遇错误即抛） */
  strictMode?: boolean;
}

/**
 * json-logic 操作符类型
 */
export type JsonLogicOperator =
  // 比较运算
  | '=='
  | '!='
  | '<'
  | '<='
  | '>'
  | '>='
  // 逻辑运算
  | 'and'
  | 'or'
  | '!'
  // 集合运算
  | 'in'
  | 'nin'
  // 算术运算
  | '+'
  | '-'
  | '*'
  | '/'
  | '%'
  // 变量
  | 'var'
  // 条件
  | 'if'
  // 数组
  | 'filter'
  | 'map'
  | 'reduce'
  | 'all'
  | 'none'
  | 'some';

/**
 * 规则验证结果
 */
export interface RuleValidationResult {
  /** 是否有效 */
  valid: boolean;
  /** 错误信息 */
  errors: string[];
  /** 警告信息 */
  warnings: string[];
}

/**
 * 规则变更事件
 */
export interface RuleChangeEvent {
  type: 'added' | 'removed' | 'updated' | 'enabled' | 'disabled';
  ruleId: string;
  timestamp: string;
  user?: string;
}