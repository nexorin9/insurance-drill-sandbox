/**
 * 数据加载器模块 - 统一导出
 */

// 加载器类
export { CsvLoader } from './csv.loader.js';
export { JsonLoader } from './json.loader.js';
export { XlsxLoader } from './xlsx.loader.js';
export { DataLoaderFactoryImpl, defaultLoaderFactory } from './factory.js';

// 类型
export type {
  DataLoader,
  DataLoaderFactory,
  LoadOptions,
  LoadResult
} from '../types/loader.types.js';

// 便捷函数：根据文件路径加载数据
import { extname } from 'path';
import type { SettlementRecord } from '../types/index.js';
import { defaultLoaderFactory } from './factory.js';

/**
 * 加载结算数据（自动识别格式）
 * @param filePath 文件路径
 * @returns 结算记录数组
 */
export async function loadSettlementData(filePath: string): Promise<SettlementRecord[]> {
  const ext = extname(filePath).toLowerCase().replace(/^\./, '');
  const loader = defaultLoaderFactory.getLoader(ext);

  if (!loader) {
    throw new Error(`不支持的文件格式: .${ext}。支持的格式: ${defaultLoaderFactory.getSupportedFormats().join(', ')}`);
  }

  return loader.load(filePath);
}