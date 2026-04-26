/**
 * 数据加载器接口定义
 */

import { SettlementRecord } from './index.js';

/**
 * 数据加载器接口
 * 支持从不同格式的文件加载结算数据
 */
export interface DataLoader {
  /**
   * 加载结算数据
   * @param filePath 文件路径
   * @returns 结算记录数组
   */
  load(filePath: string): Promise<SettlementRecord[]>;

  /**
   * 获取支持的文件扩展名
   */
  getSupportedExtensions(): string[];

  /**
   * 验证文件格式
   */
  validate(filePath: string): Promise<boolean>;
}

/**
 * CSV 加载器
 */
export interface CsvLoader extends DataLoader {
  // 继承 DataLoader
}

/**
 * JSON 加载器
 */
export interface JsonLoader extends DataLoader {
  // 继承 DataLoader
}

/**
 * Excel 加载器 (xlsx)
 */
export interface XlsxLoader extends DataLoader {
  // 继承 DataLoader
}

/**
 * 数据加载器工厂
 */
export interface DataLoaderFactory {
  /**
   * 根据文件扩展名获取对应的加载器
   * @param extension 文件扩展名（不含点号）
   */
  getLoader(extension: string): DataLoader | null;

  /**
   * 注册新的加载器
   */
  registerLoader(extension: string, loader: DataLoader): void;

  /**
   * 获取所有已注册的扩展名
   */
  getSupportedFormats(): string[];
}

/**
 * 加载选项
 */
export interface LoadOptions {
  /** 跳过无效记录 */
  skipInvalid?: boolean;
  /** 编码格式（用于 CSV） */
  encoding?: string;
  /** 表头行号（用于 Excel） */
  headerRow?: number;
  /** 数据起始行（用于 Excel） */
  dataStartRow?: number;
}

/**
 * 加载结果
 */
export interface LoadResult {
  /** 成功加载的记录数 */
  successCount: number;
  /** 跳过的记录数 */
  skippedCount: number;
  /** 错误信息列表 */
  errors: { row: number; message: string }[];
  /** 结算记录 */
  records: SettlementRecord[];
}