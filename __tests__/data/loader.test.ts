/**
 * 数据加载器测试
 */

import { describe, test, expect, beforeAll } from '@jest/globals';
import { writeFile, unlink, mkdir } from 'fs/promises';
import { join } from 'path';
import { CsvLoader } from '../../src/data/csv.loader.js';
import { JsonLoader } from '../../src/data/json.loader.js';
import { loadSettlementData } from '../../src/data/index.js';

const testDataDir = join(process.cwd(), '__tests__', 'data');

beforeAll(async () => {
  await mkdir(testDataDir, { recursive: true });
});

describe('CsvLoader', () => {
  test('should parse CSV file correctly', async () => {
    const csvContent = `record_id,patient_id,dept_code,dept_name,diagnosis_codes,surgery_code,surgery_name,billing_items,total_amount,settlement_date,drg_code,drg_name
R001,P001,D01,心内科,I21.0,I46.8,心肺复苏,"[{""code"":""001"",""name"":""心电图"",""quantity"":1,""price"":50,""amount"":50,""category"":""检查""}]",500,2024-01-15,FM19,心肺复苏
R002,P002,D02,呼吸科,J18.9,,,,,300,2024-01-15,,`;

    const csvPath = join(testDataDir, 'sample-settlement.csv');
    await writeFile(csvPath, csvContent, 'utf-8');

    const loader = new CsvLoader();
    const records = await loader.load(csvPath);

    expect(records).toHaveLength(2);
    expect(records[0].recordId).toBe('R001');
    expect(records[0].patientId).toBe('P001');
    expect(records[0].deptName).toBe('心内科');
    expect(records[0].diagnosisCodes).toEqual(['I21.0']);
    expect(records[0].billingItems).toHaveLength(1);
    expect(records[0].billingItems[0].name).toBe('心电图');
    expect(records[0].totalAmount).toBe(500);
    expect(records[0].drgCode).toBe('FM19');

    expect(records[1].patientId).toBe('P002');
    expect(records[1].diagnosisCodes).toEqual(['J18.9']);

    await unlink(csvPath).catch(() => {});
  });

  test('should validate CSV format', async () => {
    const loader = new CsvLoader();
    expect(await loader.validate('/path/to/data.csv')).toBe(true);
    expect(await loader.validate('/path/to/data.txt')).toBe(false);
  });
});

describe('JsonLoader', () => {
  test('should parse JSON file correctly', async () => {
    const jsonContent = JSON.stringify([
      {
        record_id: 'R003',
        patient_id: 'P003',
        dept_code: 'D03',
        dept_name: '骨科',
        diagnosis_codes: ['S72.0', 'S72.1'],
        surgery_code: '79.3',
        surgery_name: '骨折复位',
        billing_items: [
          { code: '002', name: 'X光', quantity: 2, price: 80, amount: 160, category: '检查' }
        ],
        total_amount: 1600,
        settlement_date: '2024-01-16',
        drg_code: 'IF23',
        drg_name: '髋骨骨折'
      }
    ]);

    const jsonPath = join(testDataDir, 'sample-settlement.json');
    await writeFile(jsonPath, jsonContent, 'utf-8');

    const loader = new JsonLoader();
    const records = await loader.load(jsonPath);

    expect(records).toHaveLength(1);
    expect(records[0].recordId).toBe('R003');
    expect(records[0].deptName).toBe('骨科');
    expect(records[0].diagnosisCodes).toEqual(['S72.0', 'S72.1']);
    expect(records[0].surgeryCode).toBe('79.3');
    expect(records[0].billingItems[0].name).toBe('X光');

    await unlink(jsonPath).catch(() => {});
  });

  test('should validate JSON format', async () => {
    const loader = new JsonLoader();
    expect(await loader.validate('/path/to/data.json')).toBe(true);
    expect(await loader.validate('/path/to/data.txt')).toBe(false);
  });
});

describe('loadSettlementData (factory)', () => {
  test('should auto-detect format from file extension', async () => {
    const csvContent = `record_id,patient_id,dept_code,dept_name,diagnosis_codes,billing_items,total_amount,settlement_date
R004,P004,D01,心内科,I21.0,[],400,2024-01-17`;

    const csvPath = join(testDataDir, 'auto-detect.csv');
    await writeFile(csvPath, csvContent, 'utf-8');

    const records = await loadSettlementData(csvPath);
    expect(records).toHaveLength(1);
    expect(records[0].recordId).toBe('R004');

    await unlink(csvPath).catch(() => {});
  });

  test('should throw error for unsupported format', async () => {
    const txtPath = join(testDataDir, 'test.txt');
    await writeFile(txtPath, 'some data', 'utf-8');

    await expect(loadSettlementData(txtPath)).rejects.toThrow('不支持的文件格式');

    await unlink(txtPath).catch(() => {});
  });
});