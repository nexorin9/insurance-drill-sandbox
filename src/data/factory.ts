/**
 * 数据加载器工厂 - 策略模式
 */

import type { DataLoader, DataLoaderFactory } from '../types/loader.types.js';
import { CsvLoader } from './csv.loader.js';
import { JsonLoader } from './json.loader.js';
import { XlsxLoader } from './xlsx.loader.js';

/**
 * 数据加载器工厂
 * 根据文件扩展名返回对应的加载器实例
 */
export class DataLoaderFactoryImpl implements DataLoaderFactory {
  private loaders: Map<string, DataLoader> = new Map();

  constructor() {
    // 注册默认加载器
    this.registerLoader('csv', new CsvLoader());
    this.registerLoader('json', new JsonLoader());
    this.registerLoader('xlsx', new XlsxLoader());
    this.registerLoader('xls', new XlsxLoader());
  }

  /**
   * 根据文件扩展名获取对应的加载器
   */
  getLoader(extension: string): DataLoader | null {
    const ext = extension.toLowerCase().replace(/^\./, '');
    return this.loaders.get(ext) || null;
  }

  /**
   * 注册新的加载器
   */
  registerLoader(extension: string, loader: DataLoader): void {
    const ext = extension.toLowerCase().replace(/^\./, '');
    this.loaders.set(ext, loader);
  }

  /**
   * 获取所有已注册的扩展名
   */
  getSupportedFormats(): string[] {
    return Array.from(this.loaders.keys());
  }
}

// 默认工厂实例
export const defaultLoaderFactory = new DataLoaderFactoryImpl();