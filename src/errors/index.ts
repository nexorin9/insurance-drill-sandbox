/**
 * 医保自检演练沙盘 - 自定义错误类
 * 提供友好的中文错误提示
 */

/**
 * 数据加载错误
 */
export class DataLoadError extends Error {
  public readonly code = 'DATA_LOAD_ERROR';
  public readonly filePath: string;
  public readonly cause?: string;

  constructor(message: string, filePath: string, cause?: string) {
    super(message);
    this.name = 'DataLoadError';
    this.filePath = filePath;
    this.cause = cause;
  }

  toString(): string {
    return `[数据加载失败] ${this.message}\n  文件: ${this.filePath}${this.cause ? `\n  原因: ${this.cause}` : ''}`;
  }
}

/**
 * 规则解析错误
 */
export class RuleParseError extends Error {
  public readonly code = 'RULE_PARSE_ERROR';
  public readonly ruleId?: string;
  public readonly cause?: string;

  constructor(message: string, ruleId?: string, cause?: string) {
    super(message);
    this.name = 'RuleParseError';
    this.ruleId = ruleId;
    this.cause = cause;
  }

  toString(): string {
    return `[规则解析失败] ${this.message}${this.ruleId ? `\n  规则ID: ${this.ruleId}` : ''}${this.cause ? `\n  原因: ${this.cause}` : ''}`;
  }
}

/**
 * 演练引擎错误
 */
export class DrillEngineError extends Error {
  public readonly code = 'DRILL_ENGINE_ERROR';
  public readonly context?: string;

  constructor(message: string, context?: string) {
    super(message);
    this.name = 'DrillEngineError';
    this.context = context;
  }

  toString(): string {
    return `[演练引擎错误] ${this.message}${this.context ? `\n  上下文: ${this.context}` : ''}`;
  }
}

/**
 * 报告生成错误
 */
export class ReportGenerationError extends Error {
  public readonly code = 'REPORT_GENERATION_ERROR';
  public readonly format?: string;

  constructor(message: string, format?: string) {
    super(message);
    this.name = 'ReportGenerationError';
    this.format = format;
  }

  toString(): string {
    return `[报告生成失败] ${this.message}${this.format ? `\n  格式: ${this.format}` : ''}`;
  }
}

/**
 * 配置错误
 */
export class ConfigError extends Error {
  public readonly code = 'CONFIG_ERROR';

  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }

  toString(): string {
    return `[配置错误] ${this.message}`;
  }
}

/**
 * 插件错误
 */
export class PluginError extends Error {
  public readonly code = 'PLUGIN_ERROR';
  public readonly pluginId?: string;

  constructor(message: string, pluginId?: string) {
    super(message);
    this.name = 'PluginError';
    this.pluginId = pluginId;
  }

  toString(): string {
    return `[插件错误] ${this.message}${this.pluginId ? `\n  插件ID: ${this.pluginId}` : ''}`;
  }
}