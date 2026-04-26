/**
 * 演练报告历史管理器 - 测试
 */

import * as fs from 'fs';
import * as path from 'path';
import { join } from 'path';
import { HistoryManager } from '../../src/reports/history-manager.js';
import type { DrillResult } from '../../src/types/index.js';

const testDir = join(process.cwd(), '__tests__', 'reports');

function createMockResult(overrides: Partial<DrillResult> = {}): DrillResult {
  return {
    recordId: 'R001',
    patientId: 'P001',
    deptCode: 'D001',
    deptName: '心内科',
    totalAmount: 15000,
    violationCount: 0,
    deductionScore: 0,
    riskLevel: 'low',
    triggeredRules: [],
    recommendations: [],
    ...overrides,
  };
}

describe('HistoryManager', () => {
  const testHistoryDir = join(testDir, '../test-output/history');
  let manager: HistoryManager;

  beforeEach(() => {
    // 清理测试目录
    if (fs.existsSync(testHistoryDir)) {
      fs.rmSync(testHistoryDir, { recursive: true });
    }
    manager = new HistoryManager(testHistoryDir);
  });

  afterEach(() => {
    // 清理测试目录
    if (fs.existsSync(testHistoryDir)) {
      fs.rmSync(testHistoryDir, { recursive: true });
    }
  });

  describe('saveResult', () => {
    it('应保存演练结果并返回报告路径', () => {
      const results: DrillResult[] = [
        createMockResult({ recordId: 'R001', riskLevel: 'high', violationCount: 2, deductionScore: 0.8, totalAmount: 50000 }),
        createMockResult({ recordId: 'R002', riskLevel: 'medium', violationCount: 1, deductionScore: 0.5, totalAmount: 30000 }),
        createMockResult({ recordId: 'R003', riskLevel: 'low', violationCount: 0, deductionScore: 0.1, totalAmount: 8000 }),
      ];

      const reportPath = manager.saveResult(results, {
        dataFile: 'test.csv',
        rulesFile: 'rules.json',
        ruleVersion: '1.0',
        generatedAt: new Date().toISOString(),
      }, 'test.csv', 'rules.json', '1.0');

      expect(reportPath).toContain('.html');
      expect(fs.existsSync(reportPath)).toBe(true);
    });

    it('应生成元数据文件和JSON报告', () => {
      const results: DrillResult[] = [
        createMockResult({ recordId: 'R001', riskLevel: 'high', violationCount: 2, deductionScore: 0.8 }),
      ];

      manager.saveResult(results, {
        dataFile: 'test.csv',
        rulesFile: 'rules.json',
        ruleVersion: '1.0',
        generatedAt: new Date().toISOString(),
      }, 'test.csv', 'rules.json', '1.0');

      const historyDir = manager.getHistoryDir();
      const files = fs.readdirSync(historyDir);

      // 应包含 HTML 报告、元数据 JSON 和详细结果 JSON
      expect(files.some(f => f.endsWith('.html'))).toBe(true);
      expect(files.some(f => f.endsWith('_meta.json'))).toBe(true);
      expect(files.some(f => f.endsWith('.json') && !f.endsWith('_meta.json'))).toBe(true);
    });
  });

  describe('loadHistory', () => {
    it('应加载历史记录列表', () => {
      const results: DrillResult[] = [
        createMockResult({ recordId: 'R001', riskLevel: 'high' }),
      ];

      // 保存两次演练
      manager.saveResult(results, {
        dataFile: 'test.csv',
        rulesFile: 'rules.json',
        ruleVersion: '1.0',
        generatedAt: new Date().toISOString(),
      }, 'test.csv', 'rules.json', '1.0');

      manager.saveResult(results, {
        dataFile: 'test2.csv',
        rulesFile: 'rules.json',
        ruleVersion: '1.0',
        generatedAt: new Date().toISOString(),
      }, 'test2.csv', 'rules.json', '1.0');

      const history = manager.loadHistory();

      expect(history.length).toBeGreaterThanOrEqual(2);
    });

    it('应限制返回记录数量', () => {
      const results: DrillResult[] = [createMockResult()];

      // 保存3次演练
      for (let i = 0; i < 3; i++) {
        manager.saveResult(results, {
          dataFile: `test${i}.csv`,
          rulesFile: 'rules.json',
          ruleVersion: '1.0',
          generatedAt: new Date().toISOString(),
        }, `test${i}.csv`, 'rules.json', '1.0');
      }

      const history = manager.loadHistory(2);
      expect(history.length).toBe(2);
    });
  });

  describe('compareReports', () => {
    it('应能对比两次演练报告', () => {
      const results1: DrillResult[] = [
        createMockResult({ recordId: 'R001', riskLevel: 'high', totalAmount: 50000 }),
        createMockResult({ recordId: 'R002', riskLevel: 'low', totalAmount: 10000 }),
      ];

      const results2: DrillResult[] = [
        createMockResult({ recordId: 'R001', riskLevel: 'medium', totalAmount: 50000 }), // 改善了
        createMockResult({ recordId: 'R002', riskLevel: 'low', totalAmount: 10000 }),
        createMockResult({ recordId: 'R003', riskLevel: 'high', totalAmount: 30000 }), // 新增高风险
      ];

      const reportPath1 = manager.saveResult(results1, {
        dataFile: 'test1.csv',
        rulesFile: 'rules.json',
        ruleVersion: '1.0',
        generatedAt: new Date(Date.now() - 10000).toISOString(),
      }, 'test1.csv', 'rules.json', '1.0');

      const reportPath2 = manager.saveResult(results2, {
        dataFile: 'test2.csv',
        rulesFile: 'rules.json',
        ruleVersion: '1.0',
        generatedAt: new Date().toISOString(),
      }, 'test2.csv', 'rules.json', '1.0');

      // 从文件路径提取报告ID
      const reportId1 = path.basename(reportPath1, '.html');
      const reportId2 = path.basename(reportPath2, '.html');

      const comparison = manager.compareReports(reportId1, reportId2);

      expect(comparison).not.toBeNull();
      if (comparison) {
        expect(comparison.reportA).toBeDefined();
        expect(comparison.reportB).toBeDefined();
        expect(comparison.differences).toBeDefined();
      }
    });

    it('当报告不存在时返回 null', () => {
      const comparison = manager.compareReports('NONEXISTENT_A', 'NONEXISTENT_B');
      expect(comparison).toBeNull();
    });
  });

  describe('deleteReport', () => {
    it('应删除指定报告的所有相关文件', () => {
      const results: DrillResult[] = [createMockResult()];

      const reportPath = manager.saveResult(results, {
        dataFile: 'test.csv',
        rulesFile: 'rules.json',
        ruleVersion: '1.0',
        generatedAt: new Date().toISOString(),
      }, 'test.csv', 'rules.json', '1.0');

      const reportId = path.basename(reportPath, '.html');
      const historyDir = manager.getHistoryDir();
      const filesBefore = fs.readdirSync(historyDir).length;

      const deleted = manager.deleteReport(reportId);

      expect(deleted).toBe(true);
      const filesAfter = fs.readdirSync(historyDir).length;
      expect(filesAfter).toBeLessThan(filesBefore);
    });

    it('删除不存在的报告返回 false', () => {
      const deleted = manager.deleteReport('NONEXISTENT_REPORT');
      expect(deleted).toBe(false);
    });
  });
});