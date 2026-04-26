/**
 * JSON 格式结算数据加载器
 */

import { readFile, stat } from 'fs/promises';
import type { SettlementRecord, BillingItem } from '../types/index.js';
import type { DataLoader } from '../types/loader.types.js';
import { DataLoadError } from '../errors/index.js';

interface JsonRecord {
  record_id?: string;
  patient_id: string;
  dept_code?: string;
  dept_name?: string;
  diagnosis_codes?: string | string[];
  surgery_code?: string;
  surgery_name?: string;
  billing_items?: BillingItem[];
  total_amount?: number;
  settlement_date: string;
  drg_code?: string;
  drg_name?: string;
}

export class JsonLoader implements DataLoader {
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

    let jsonData: any;
    try {
      jsonData = JSON.parse(content);
    } catch (err) {
      throw new DataLoadError(`JSON 格式错误`, filePath, err instanceof Error ? err.message : String(err));
    }

    const records: SettlementRecord[] = [];
    const items = Array.isArray(jsonData) ? jsonData : (jsonData.records || []);

    if (!Array.isArray(items)) {
      throw new DataLoadError(`JSON 数据格式错误：期望数组或包含 records 字段的数组`, filePath);
    }

    for (const item of items) {
      try {
        const record = this.parseRecord(item as JsonRecord);
        if (record) {
          records.push(record);
        }
      } catch (e) {
        console.warn(`JSON 记录解析失败: ${e}`);
      }
    }

    if (records.length === 0) {
      throw new DataLoadError(`文件中没有有效的结算记录`, filePath);
    }

    return records;
  }

  private parseRecord(item: JsonRecord): SettlementRecord | null {
    const patientId = item.patient_id;
    const settlementDate = item.settlement_date;

    if (!patientId || !settlementDate) {
      console.warn(`跳过无效记录: patient_id=${patientId}, settlement_date=${settlementDate}`);
      return null;
    }

    let diagnosisCodes: string[] = [];
    if (item.diagnosis_codes) {
      if (Array.isArray(item.diagnosis_codes)) {
        diagnosisCodes = item.diagnosis_codes;
      } else if (typeof item.diagnosis_codes === 'string') {
        diagnosisCodes = item.diagnosis_codes.split(',').map(d => d.trim()).filter(d => d);
      }
    }

    return {
      recordId: item.record_id || `R${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      patientId,
      deptCode: item.dept_code || '',
      deptName: item.dept_name || '',
      diagnosisCodes,
      surgeryCode: item.surgery_code || undefined,
      surgeryName: item.surgery_name || undefined,
      billingItems: item.billing_items || [],
      totalAmount: item.total_amount || 0,
      settlementDate,
      drgCode: item.drg_code || undefined,
      drgName: item.drg_name || undefined
    };
  }

  getSupportedExtensions(): string[] {
    return ['json'];
  }

  async validate(filePath: string): Promise<boolean> {
    // 快速检查：仅验证文件扩展名
    if (!filePath.endsWith('.json')) {
      return false;
    }
    // 尝试验证JSON格式（非阻塞，仅当文件存在时有效）
    try {
      const content = await readFile(filePath, 'utf-8');
      const data = JSON.parse(content);
      return Array.isArray(data) || (data.records && Array.isArray(data.records));
    } catch {
      // 文件不存在时，仅依赖扩展名判断
      return true;
    }
  }
}