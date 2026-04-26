/**
 * 演练场景类型定义
 */

export interface ScenarioConfig {
  scenarioId: string;       // 场景ID
  name: string;              // 场景名称
  description: string;       // 场景描述
  category: string;          // 场景类别
  targetRules: string[];     // 目标规则ID列表
  includedCategories: string[]; // 包含的规则类别
  excludedCategories: string[]; // 排除的规则类别
  riskThreshold: {
    high: number;
    medium: number;
  };
  recommendedActions: string[]; // 建议操作
}

export interface ScenarioMetadata {
  scenarioId: string;
  name: string;
  description: string;
  category: string;
  ruleCount: number;
}
