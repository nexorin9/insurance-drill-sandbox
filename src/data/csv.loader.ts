/**
 * CSV 格式结算数据加载器
 */

import { parse } from 'csv-parse';
import { readFile, stat } from 'fs/promises';
import type { SettlementRecord, BillingItem } from '../types/index.js';
import type { DataLoader } from '../types/loader.types.js';
import { DataLoadError } from '../errors/index.js';

export class CsvLoader implements DataLoader {
  async load(filePath: string): Promise<SettlementRecord[]> {
    // 检查文件是否存在
    try {
      await stat(filePath);
    } catch {
      throw new DataLoadError(`文件不存在或路径无效`, filePath);
    }

    let content: string;
    try {
      content = await readFile(filePath, 'utf-8');
    } catch (err) {
      throw new DataLoadError(`无法读取文件`, filePath, err instanceof Error ? err.message : String(err));
    }

    if (!content.trim()) {
      throw new DataLoadError(`文件为空`, filePath);
    }

    return new Promise((resolve, reject) => {
      const records: SettlementRecord[] = [];

      const parser = parse({
        columns: true,
        skip_empty_lines: true,
        trim: true,
        cast: false,
        relax_column_count: true
      });

      parser.on('readable', () => {
        let row: Record<string, string>;
        while ((row = parser.read() as Record<string, string>) !== null) {
          try {
            const record = this.parseRow(row);
            if (record) {
              records.push(record);
            }
          } catch (e) {
            console.warn(`CSV row 解析失败: ${e}`);
          }
        }
      });

      parser.on('error', (err) => {
        reject(new DataLoadError(`CSV 解析失败: ${err.message}`, filePath));
      });

      parser.on('end', () => {
        if (records.length === 0) {
          reject(new DataLoadError(`文件中没有有效的结算记录`, filePath));
        } else {
          resolve(records);
        }
      });

      parser.write(content);
      parser.end();
    });
  }

  private parseRow(row: Record<string, string>): SettlementRecord | null {
    // 允许缺少可选字段，进行降级处理
    const patientId = row['patient_id'];
    const settlementDate = row['settlement_date'];

    if (!patientId || !settlementDate) {
      // 缺少必填字段，记录警告但跳过该行
      console.warn(`跳过无效记录: patient_id=${patientId}, settlement_date=${settlementDate}`);
      return null;
    }

    // 解析计费项目（JSON 格式）
    let billingItems: BillingItem[] = [];
    if (row['billing_items']) {
      try {
        billingItems = JSON.parse(row['billing_items']);
      } catch {
        // 计费项目格式错误，降级为空数组
        console.warn(`计费项目 JSON 解析失败，使用空数组`);
        billingItems = [];
      }
    }

    // 解析诊断编码（CSV 格式）
    let diagnosisCodes: string[] = [];
    if (row['diagnosis_codes']) {
      diagnosisCodes = row['diagnosis_codes'].split(',').map(d => d.trim()).filter(d => d);
    }

    const totalAmount = parseFloat(row['total_amount']) || 0;

    return {
      recordId: row['record_id'] || `R${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      patientId,
      deptCode: row['dept_code'] || '',
      deptName: row['dept_name'] || '',
      diagnosisCodes,
      surgeryCode: row['surgery_code'] || undefined,
      surgeryName: row['surgery_name'] || undefined,
      billingItems,
      totalAmount,
      settlementDate,
      drgCode: row['drg_code'] || undefined,
      drgName: row['drg_name'] || undefined
    };
  }

  getSupportedExtensions(): string[] {
    return ['csv'];
  }

  async validate(filePath: string): Promise<boolean> {
    // 快速检查：仅验证文件扩展名
    if (!filePath.endsWith('.csv')) {
      return false;
    }
    // 尝试读取文件头验证格式（非阻塞，仅当文件存在时有效）
    try {
      const content = await readFile(filePath, 'utf-8');
      const firstLine = content.split('\n')[0].toLowerCase();
      return firstLine.includes('patient_id') || firstLine.includes('record_id');
    } catch {
      // 文件不存在时，仅依赖扩展名判断
      return true;
    }
  }
}