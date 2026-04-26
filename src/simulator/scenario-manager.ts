/**
 * 演练场景管理器
 * 管理预设演练场景的加载和应用
 */

import { readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import type { ScenarioConfig, ScenarioMetadata } from '../types/scenario.types.js';
import type { MedicalInsuranceRule } from '../types/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export class ScenarioManager {
  private scenarios: Map<string, ScenarioConfig> = new Map();
  private scenariosDir: string;

  constructor(scenariosDir?: string) {
    // 默认路径：data/scenarios/
    this.scenariosDir = scenariosDir || join(__dirname, '../../data/scenarios');
  }

  /**
   * 从文件加载单个场景
   */
  async loadScenarioFromFile(filePath: string): Promise<ScenarioConfig> {
    const content = await readFile(filePath, 'utf-8');
    const scenario: ScenarioConfig = JSON.parse(content);

    // 验证必需字段
    if (!scenario.scenarioId || !scenario.name || !scenario.targetRules) {
      throw new Error(`场景配置文件缺少必需字段: ${filePath}`);
    }

    return scenario;
  }

  /**
   * 从目录加载所有场景
   */
  async loadAllScenarios(): Promise<void> {
    const { readdir } = await import('fs/promises');

    try {
      const files = await readdir(this.scenariosDir);
      const jsonFiles = files.filter(f => f.endsWith('.json') && !f.includes('schema'));

      for (const file of jsonFiles) {
        const filePath = join(this.scenariosDir, file);
        try {
          const scenario = await this.loadScenarioFromFile(filePath);
          this.scenarios.set(scenario.scenarioId, scenario);
        } catch (error) {
          console.warn(`加载场景文件失败: ${file}, ${error}`);
        }
      }
    } catch (error) {
      // 目录不存在，返回空
    }
  }

  /**
   * 获取所有场景元数据
   */
  getAllScenarios(): ScenarioMetadata[] {
    return Array.from(this.scenarios.values()).map(s => ({
      scenarioId: s.scenarioId,
      name: s.name,
      description: s.description,
      category: s.category,
      ruleCount: s.targetRules.length
    }));
  }

  /**
   * 获取场景配置
   */
  getScenario(scenarioId: string): ScenarioConfig | undefined {
    return this.scenarios.get(scenarioId);
  }

  /**
   * 根据场景筛选规则
   * @param scenario 场景配置
   * @param allRules 所有可用规则
   * @returns 筛选后的规则列表
   */
  filterRulesByScenario(scenario: ScenarioConfig, allRules: MedicalInsuranceRule[]): MedicalInsuranceRule[] {
    let filtered = allRules;

    // 按目标规则ID筛选
    if (scenario.targetRules && scenario.targetRules.length > 0) {
      filtered = filtered.filter(r => scenario.targetRules.includes(r.ruleId));
    }

    // 按包含的类别筛选
    if (scenario.includedCategories && scenario.includedCategories.length > 0) {
      filtered = filtered.filter(r => scenario.includedCategories.includes(r.category));
    }

    // 按排除的类别筛选
    if (scenario.excludedCategories && scenario.excludedCategories.length > 0) {
      filtered = filtered.filter(r => !scenario.excludedCategories.includes(r.category));
    }

    // 只返回启用的规则
    return filtered.filter(r => r.enabled);
  }

  /**
   * 获取场景的风险阈值
   */
  getRiskThreshold(scenarioId: string): { high: number; medium: number } | null {
    const scenario = this.scenarios.get(scenarioId);
    if (!scenario) return null;
    return scenario.riskThreshold;
  }
}

export default ScenarioManager;
