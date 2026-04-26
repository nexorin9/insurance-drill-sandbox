/**
 * 演练报告生成器 - 导出模块
 */

export { ReportGenerator } from './report-generator.js';
export { HistoryManager } from './history-manager.js';
export { JsonExporter } from './json-exporter.js';
export { PdfGenerator, PdfNotInstalledError, PdfGenerationError } from './pdf-generator.js';
export type { ReportMetadata, StoredHistoryEntry, ComparisonResult } from './history-manager.js';
export type { JsonDrillReport, DeptSummaryJson, DrillResultJson, RuleViolationJson } from './json-exporter.js';
