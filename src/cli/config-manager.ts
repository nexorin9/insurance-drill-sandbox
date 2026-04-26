/**
 * 配置文件管理器
 * 管理用户的本地配置（规则路径、数据路径等）
 * 配置保存到 ~/.insurance-drill-config.json
 */

import { homedir } from 'os';
import { join, resolve } from 'path';
import { readFile, writeFile, access, mkdir } from 'fs/promises';
import Printer from './printer.js';

/**
 * 用户配置接口
 */
export interface UserConfig {
  defaultDataPath: string;      // 默认数据文件路径
  defaultRulesPath: string;      // 默认规则文件路径
  defaultOutputPath: string;    // 默认输出路径
  defaultFormat: 'html' | 'csv' | 'json'; // 默认输出格式
  lastUsedScenario?: string;    // 上次使用的场景
  theme: 'auto' | 'light' | 'dark'; // 主题偏好
  recentFiles: string[];        // 最近使用的文件（最多10个）
  autoOpenReport: boolean;      // 生成报告后自动打开
}

/**
 * 默认配置
 */
const DEFAULT_CONFIG: UserConfig = {
  defaultDataPath: 'data/sample/sample-settlements.csv',
  defaultRulesPath: 'data/rules/insurance-rules.json',
  defaultOutputPath: 'output/report.html',
  defaultFormat: 'html',
  theme: 'auto',
  recentFiles: [],
  autoOpenReport: false,
};

/**
 * 配置文件路径
 */
const CONFIG_FILE_NAME = '.insurance-drill-config.json';

/**
 * 获取配置文件路径
 */
function getConfigPath(): string {
  return join(homedir(), CONFIG_FILE_NAME);
}

/**
 * ConfigManager 类
 * 管理本地配置文件
 */
export class ConfigManager {
  private config: UserConfig;
  private configPath: string;

  constructor() {
    this.configPath = getConfigPath();
    this.config = { ...DEFAULT_CONFIG };
  }

  /**
   * 加载配置文件
   * @returns 用户配置对象
   */
  async loadConfig(): Promise<UserConfig> {
    try {
      await access(this.configPath);
      const content = await readFile(this.configPath, 'utf-8');
      const loaded = JSON.parse(content) as Partial<UserConfig>;

      // 合并默认配置和加载的配置
      this.config = {
        ...DEFAULT_CONFIG,
        ...loaded,
        // 确保 recentFiles 是数组且不超过10个
        recentFiles: (loaded.recentFiles || []).slice(0, 10),
      };

      Printer.info(`已加载配置: ${this.configPath}`);
    } catch (error) {
      // 配置文件不存在，使用默认配置
      Printer.info('使用默认配置');
      this.config = { ...DEFAULT_CONFIG };
    }

    return this.config;
  }

  /**
   * 保存配置到文件
   * @param config 要保存的配置（可选，默认保存当前配置）
   */
  async saveConfig(config?: Partial<UserConfig>): Promise<void> {
    try {
      // 确保目录存在
      const dir = homedir();
      await access(dir).catch(async () => {
        await mkdir(dir, { recursive: true });
      });

      // 合并配置
      if (config) {
        this.config = {
          ...this.config,
          ...config,
          // 确保 recentFiles 不超过10个
          recentFiles: (config.recentFiles || this.config.recentFiles).slice(0, 10),
        };
      }

      const content = JSON.stringify(this.config, null, 2);
      await writeFile(this.configPath, content, 'utf-8');
      Printer.success(`配置已保存: ${this.configPath}`);
    } catch (error) {
      Printer.error(`保存配置失败: ${error instanceof Error ? error.message : error}`);
      throw error;
    }
  }

  /**
   * 获取当前配置
   */
  getConfig(): UserConfig {
    return { ...this.config };
  }

  /**
   * 更新配置项
   * @param key 配置键
   * @param value 配置值
   */
  async set<K extends keyof UserConfig>(key: K, value: UserConfig[K]): Promise<void> {
    this.config[key] = value;
    await this.saveConfig();
  }

  /**
   * 添加最近使用的文件
   * @param filePath 文件路径
   */
  async addRecentFile(filePath: string): Promise<void> {
    const absolutePath = resolve(filePath);

    // 移除已存在的相同路径
    this.config.recentFiles = this.config.recentFiles.filter(p => p !== absolutePath);

    // 添加到最前面
    this.config.recentFiles.unshift(absolutePath);

    // 限制为10个
    this.config.recentFiles = this.config.recentFiles.slice(0, 10);

    await this.saveConfig();
  }

  /**
   * 获取最近使用的文件列表
   */
  getRecentFiles(): string[] {
    return [...this.config.recentFiles];
  }

  /**
   * 清除最近文件列表
   */
  async clearRecentFiles(): Promise<void> {
    this.config.recentFiles = [];
    await this.saveConfig();
  }

  /**
   * 重置为默认配置
   */
  async resetToDefault(): Promise<void> {
    this.config = { ...DEFAULT_CONFIG };
    await this.saveConfig();
    Printer.success('配置已重置为默认值');
  }

  /**
   * 打印当前配置（用于调试）
   */
  printConfig(): void {
    Printer.title('当前配置');
    Printer.divider();
    Printer.kv('默认数据路径', this.config.defaultDataPath);
    Printer.kv('默认规则路径', this.config.defaultRulesPath);
    Printer.kv('默认输出路径', this.config.defaultOutputPath);
    Printer.kv('默认格式', this.config.defaultFormat);
    Printer.kv('主题', this.config.theme);
    Printer.kv('自动打开报告', this.config.autoOpenReport ? '是' : '否');
    Printer.kv('配置文件路径', this.configPath);

    if (this.config.recentFiles.length > 0) {
      Printer.newline();
      Printer.info('最近使用的文件:');
      for (const file of this.config.recentFiles.slice(0, 5)) {
        Printer.info(`  - ${file}`);
      }
    }

    Printer.divider();
    Printer.newline();
  }
}

// 导出单例
let configManagerInstance: ConfigManager | null = null;

export function getConfigManager(): ConfigManager {
  if (!configManagerInstance) {
    configManagerInstance = new ConfigManager();
  }
  return configManagerInstance;
}

export default ConfigManager;
