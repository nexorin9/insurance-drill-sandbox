/**
 * Excel (xlsx) 格式结算数据加载器
 */

import * as XLSX from 'xlsx';
import { stat } from 'fs/promises';
import type { SettlementRecord, BillingItem } from '../types/index.js';
import type { DataLoader } from '../types/loader.types.js';
import { DataLoadError } from '../errors/index.js';

interface XlsxRow {
  record_id?: string;
  patient_id?: string;
  dept_code?: string;
  dept_name?: string;
  diagnosis_codes?: string;
  surgery_code?: string;
  surgery_name?: string;
  billing_items?: string;
  total_amount?: string | number;
  settlement_date?: string;
  drg_code?: string;
  drg_name?: string;
  [key: string]: any;
}

export class XlsxLoader implements DataLoader {
  async load(filePath: string): Promise<SettlementRecord[]> {
    // 检查文件是否存在
    try {
      await stat(filePath);
    } catch {
      throw new DataLoadError(`文件不存在或路径无效`, filePath);
    }

    let workbook: XLSX.WorkBook;
    try {
      workbook = XLSX.readFile(filePath, { cellText: false, cellDates: true });
    } catch (err) {
      throw new DataLoadError(`无法读取 Excel 文件`, filePath, err instanceof Error ? err.message : String(err));
    }

    if (workbook.SheetNames.length === 0) {
      throw new DataLoadError(`Excel 文件中没有工作表`, filePath);
    }

    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    let jsonData: XlsxRow[];
    try {
      jsonData = XLSX.utils.sheet_to_json(worksheet, { raw: false, dateNF: 'yyyy-mm-dd' });
    } catch (err) {
      throw new DataLoadError(`Excel 工作表解析失败`, filePath, err instanceof Error ? err.message : String(err));
    }

    const records: SettlementRecord[] = [];

    for (let i = 0; i < jsonData.length; i++) {
      try {
        const record = this.parseRow(jsonData[i]);
        if (record) {
          records.push(record);
        }
      } catch (e) {
        console.warn(`Excel row ${i + 2} 解析失败: ${e}`);
      }
    }

    if (records.length === 0) {
      throw new DataLoadError(`文件中没有有效的结算记录`, filePath);
    }

    return records;
  }

  private parseRow(row: XlsxRow): SettlementRecord | null {
    const patientId = row.patient_id;
    const settlementDate = row.settlement_date;

    if (!patientId || !settlementDate) {
      console.warn(`跳过无效记录: patient_id=${patientId}, settlement_date=${settlementDate}`);
      return null;
    }

    let billingItems: BillingItem[] = [];
    if (row.billing_items) {
      try {
        billingItems = JSON.parse(row.billing_items);
      } catch {
        console.warn(`计费项目 JSON 解析失败，使用空数组`);
        billingItems = [];
      }
    }

    let diagnosisCodes: string[] = [];
    if (row.diagnosis_codes) {
      diagnosisCodes = row.diagnosis_codes.split(',').map(d => d.trim()).filter(d => d);
    }

    const totalAmount = typeof row.total_amount === 'string'
      ? parseFloat(row.total_amount) || 0
      : (row.total_amount || 0);

    return {
      recordId: row.record_id || `R${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      patientId,
      deptCode: row.dept_code || '',
      deptName: row.dept_name || '',
      diagnosisCodes,
      surgeryCode: row.surgery_code || undefined,
      surgeryName: row.surgery_name || undefined,
      billingItems,
      totalAmount,
      settlementDate: String(settlementDate),
      drgCode: row.drg_code || undefined,
      drgName: row.drg_name || undefined
    };
  }

  getSupportedExtensions(): string[] {
    return ['xlsx', 'xls'];
  }

  async validate(filePath: string): Promise<boolean> {
    const ext = filePath.toLowerCase();
    if (!ext.endsWith('.xlsx') && !ext.endsWith('.xls')) {
      return false;
    }
    try {
      const workbook = XLSX.readFile(filePath, { sheetRows: 1 });
      return workbook.SheetNames.length > 0;
    } catch {
      return false;
    }
  }
}