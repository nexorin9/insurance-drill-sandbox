/**
 * 演练报告生成器 - 测试
 */

import { ReportGenerator } from '../../src/reports/report-generator.js';
import type { DrillResult } from '../../src/types/index.js';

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

describe('ReportGenerator', () => {
  let generator: ReportGenerator;

  beforeEach(() => {
    generator = new ReportGenerator();
  });

  describe('generateHtmlReport', () => {
    it('应生成包含基本结构的HTML报告', () => {
      const results: DrillResult[] = [];
      const html = generator.generateHtmlReport(results, 0, 'test.csv', 'rules.json');

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<html lang="zh-CN">');
      expect(html).toContain('医保自检演练报告');
      expect(html).toContain('echarts');
    });

    it('应正确显示统计数据', () => {
      const results: DrillResult[] = [
        createMockResult({ recordId: 'R001', riskLevel: 'high', violationCount: 2, deductionScore: 0.8, totalAmount: 50000, triggeredRules: [{ ruleId: 'R1', ruleName: '规则1', recordId: 'R001', severity: 4, deductionRate: 0.3, deductionAmount: 15000, details: '', evidence: [], recommendation: '' }] }),
        createMockResult({ recordId: 'R002', riskLevel: 'medium', violationCount: 1, deductionScore: 0.5, totalAmount: 30000 }),
        createMockResult({ recordId: 'R003', riskLevel: 'low', violationCount: 0, deductionScore: 0.1, totalAmount: 8000 }),
      ];

      const html = generator.generateHtmlReport(results, 3, 'test.csv', 'rules.json');

      expect(html).toContain('总结算记录');
      expect(html).toContain('3'); // 总记录数
      expect(html).toContain('高风险');
      expect(html).toContain('1'); // 高风险数
      expect(html).toContain('中风险');
      expect(html).toContain('1'); // 中风险数
    });

    it('应包含ECharts饼图和柱状图容器', () => {
      const results: DrillResult[] = [
        createMockResult({ riskLevel: 'high' }),
        createMockResult({ riskLevel: 'medium' }),
        createMockResult({ riskLevel: 'low' }),
      ];

      const html = generator.generateHtmlReport(results, 3);

      expect(html).toContain('id="pieChart"');
      expect(html).toContain('id="deptChart"');
    });

    it('应显示科室风险汇总表格', () => {
      const results: DrillResult[] = [
        createMockResult({ deptCode: 'D001', deptName: '心内科', riskLevel: 'high' }),
        createMockResult({ deptCode: 'D001', deptName: '心内科', riskLevel: 'low' }),
        createMockResult({ deptCode: 'D002', deptName: '呼吸科', riskLevel: 'medium' }),
      ];

      const html = generator.generateHtmlReport(results, 3);

      expect(html).toContain('心内科');
      expect(html).toContain('呼吸科');
      expect(html).toContain('科室风险汇总');
    });

    it('应显示高风险案例明细', () => {
      const results: DrillResult[] = [
        createMockResult({ recordId: 'R001', riskLevel: 'high', violationCount: 2 }),
        createMockResult({ recordId: 'R002', riskLevel: 'low' }),
      ];

      const html = generator.generateHtmlReport(results, 2);

      expect(html).toContain('高风险案例明细');
      expect(html).toContain('R001');
    });

    it('应处理空结果集', () => {
      const results: DrillResult[] = [];
      const html = generator.generateHtmlReport(results, 0);

      expect(html).toContain('0'); // 总记录为0
      expect(html).toContain('暂无高风险案例');
    });

    it('应使用ECharts CDN引入', () => {
      const results: DrillResult[] = [];
      const html = generator.generateHtmlReport(results, 0);

      expect(html).toContain('cdn.jsdelivr.net/npm/echarts');
    });

    it('应包含可打印样式', () => {
      const results: DrillResult[] = [];
      const html = generator.generateHtmlReport(results, 0);

      expect(html).toContain('@media print');
    });

    it('应显示数据文件和规则文件名', () => {
      const results: DrillResult[] = [];
      const html = generator.generateHtmlReport(results, 0, 'my-data.csv', 'my-rules.json');

      expect(html).toContain('my-data.csv');
      expect(html).toContain('my-rules.json');
    });
  });

  describe('generateDeptSummary', () => {
    it('应正确按科室汇总', () => {
      const results: DrillResult[] = [
        createMockResult({ deptCode: 'D001', deptName: '心内科', riskLevel: 'high' }),
        createMockResult({ deptCode: 'D001', deptName: '心内科', riskLevel: 'medium' }),
        createMockResult({ deptCode: 'D002', deptName: '呼吸科', riskLevel: 'low' }),
      ];

      const summary = generator.generateDeptSummary(results);

      expect(summary.length).toBe(2);
      const cardio = summary.find(d => d.deptCode === 'D001');
      expect(cardio).toBeDefined();
      expect(cardio!.totalRecords).toBe(2);
      expect(cardio!.highRiskCount).toBe(1);
      expect(cardio!.mediumRiskCount).toBe(1);
    });

    it('应按扣款风险降序排列', () => {
      const results: DrillResult[] = [
        createMockResult({ deptCode: 'D001', deptName: '低风险科', riskLevel: 'low', totalAmount: 1000, triggeredRules: [] }),
        createMockResult({ deptCode: 'D002', deptName: '高风险科', riskLevel: 'high', totalAmount: 100000, triggeredRules: [{ ruleId: 'R1', ruleName: '规则', recordId: 'R1', severity: 5, deductionRate: 0.5, deductionAmount: 50000, details: '', evidence: [], recommendation: '' }] }),
      ];

      const summary = generator.generateDeptSummary(results);

      expect(summary[0].deptName).toBe('高风险科');
      expect(summary[1].deptName).toBe('低风险科');
    });

    it('应处理空数组', () => {
      const summary = generator.generateDeptSummary([]);
      expect(summary).toEqual([]);
    });

    it('应正确计算总扣款风险', () => {
      const results: DrillResult[] = [
        createMockResult({
          deptCode: 'D001',
          riskLevel: 'high',
          triggeredRules: [
            { ruleId: 'R1', ruleName: '规则1', recordId: 'R1', severity: 4, deductionRate: 0.3, deductionAmount: 5000, details: '', evidence: [], recommendation: '' },
            { ruleId: 'R2', ruleName: '规则2', recordId: 'R1', severity: 3, deductionRate: 0.2, deductionAmount: 3000, details: '', evidence: [], recommendation: '' },
          ],
        }),
      ];

      const summary = generator.generateDeptSummary(results);

      expect(summary[0].totalDeductionRisk).toBe(8000);
    });
  });

  describe('generateCsvExport', () => {
    it('应生成有效的CSV格式', () => {
      const results: DrillResult[] = [
        createMockResult({
          recordId: 'R001',
          patientId: 'P001',
          deptName: '心内科',
          totalAmount: 15000,
          riskLevel: 'high',
          violationCount: 2,
          deductionScore: 0.75,
          drgCode: 'F11',
          drgName: '心力衰竭',
          triggeredRules: [{ ruleId: 'R1', ruleName: '超限', recordId: 'R001', severity: 4, deductionRate: 0.3, deductionAmount: 4500, details: '', evidence: [], recommendation: '整改' }],
          recommendations: ['建议1', '建议2'],
        }),
      ];

      const csv = generator.generateCsvExport(results);
      const lines = csv.split('\n');

      expect(lines[0]).toContain('记录ID');
      expect(lines[0]).toContain('患者ID');
      expect(lines[0]).toContain('科室');
      expect(lines[1]).toContain('R001');
      expect(lines[1]).toContain('P001');
      expect(lines[1]).toContain('心内科');
    });

    it('应正确处理含逗号的字段', () => {
      const results: DrillResult[] = [
        createMockResult({
          recordId: 'R001',
          patientId: 'P001',
          deptName: '心内科,测试',
          riskLevel: 'low',
        }),
      ];

      const csv = generator.generateCsvExport(results);
      const lines = csv.split('\n');

      // 字段应被引号包裹
      expect(lines[1]).toContain('"心内科,测试"');
    });

    it('应处理空结果集', () => {
      const csv = generator.generateCsvExport([]);
      const lines = csv.split('\n');

      expect(lines.length).toBe(1); // 只有header行
      expect(lines[0]).toContain('记录ID');
    });
  });

  describe('exportToJson', () => {
    it('应生成有效的JSON格式', () => {
      const results: DrillResult[] = [
        createMockResult({ recordId: 'R001', riskLevel: 'high' }),
      ];

      const json = generator.exportToJson(results);

      expect(() => JSON.parse(json)).not.toThrow();
      const parsed = JSON.parse(json);
      expect(parsed.totalRecords).toBe(1);
      expect(parsed.results).toHaveLength(1);
      expect(parsed.generatedAt).toBeDefined();
    });
  });
});