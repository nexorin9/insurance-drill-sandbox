/**
 * 科室风险分析器 - 按科室聚合演练结果，支持横向对比和趋势分析
 */

import type { DrillResult } from '../types/index.js';

/**
 * 科室风险报告（扩展的科室汇总）
 */
export interface DeptRiskReport {
  deptCode: string;
  deptName: string;
  totalRecords: number;
  highRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
  totalDeductionRisk: number;
  averageRiskScore: number;
  highRiskRatio: number;       // 高风险占比 [0, 1]
  topViolationTypes: { ruleName: string; count: number }[];
  riskRank: number;            // 风险排名（1为最高）
}

/**
 * 趋势数据
 */
export interface TrendData {
  deptCode: string;
  deptName: string;
  dataPoints: TrendDataPoint[];
  overallTrend: 'increasing' | 'decreasing' | 'stable';
  changeRate: number;         // 变化率 [0, 1]
}

/**
 * 趋势数据点
 */
export interface TrendDataPoint {
  reportId: string;
  generatedAt: string;
  highRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
  totalDeductionRisk: number;
  riskScore: number;
}

/**
 * 科室横向对比结果
 */
export interface DeptComparisonResult {
  depts: DeptRiskReport[];
  metrics: {
    totalDepts: number;
    avgDeductionRisk: number;
    avgHighRiskRatio: number;
    worstPerforming: DeptRiskReport | null;
    bestPerforming: DeptRiskReport | null;
  };
  comparisonMatrix: DeptComparisonPair[];
}

/**
 * 科室对比条目
 */
export interface DeptComparisonPair {
  deptA: string;
  deptAName: string;
  deptB: string;
  deptBName: string;
  riskDiff: number;           // 风险差异（A - B）
  worseDept: 'A' | 'B' | 'equal';
}

/**
 * 科室分析器类
 */
export class DeptAnalyzer {
  private results: DrillResult[] = [];

  /**
   * 设置分析数据
   */
  setData(results: DrillResult[]): void {
    this.results = results;
  }

  /**
   * 按科室聚合演练结果
   */
  analyzeByDept(results?: DrillResult[]): DeptRiskReport[] {
    const data = results || this.results;
    if (data.length === 0) return [];

    const deptMap = new Map<string, {
      deptCode: string;
      deptName: string;
      totalRecords: number;
      highRiskCount: number;
      mediumRiskCount: number;
      lowRiskCount: number;
      totalDeductionRisk: number;
      totalRiskScore: number;
      violationTypes: Map<string, number>;
    }>();

    for (const r of data) {
      const key = r.deptCode;
      if (!deptMap.has(key)) {
        deptMap.set(key, {
          deptCode: r.deptCode,
          deptName: r.deptName || r.deptCode,
          totalRecords: 0,
          highRiskCount: 0,
          mediumRiskCount: 0,
          lowRiskCount: 0,
          totalDeductionRisk: 0,
          totalRiskScore: 0,
          violationTypes: new Map(),
        });
      }

      const dept = deptMap.get(key)!;
      dept.totalRecords++;
      dept.totalDeductionRisk += r.triggeredRules.reduce((s, v) => s + v.deductionAmount, 0);
      dept.totalRiskScore += r.deductionScore;

      if (r.riskLevel === 'high') dept.highRiskCount++;
      else if (r.riskLevel === 'medium') dept.mediumRiskCount++;
      else dept.lowRiskCount++;

      // 统计违规类型
      for (const v of r.triggeredRules) {
        const count = dept.violationTypes.get(v.ruleName) || 0;
        dept.violationTypes.set(v.ruleName, count + 1);
      }
    }

    // 转换为 DeptRiskReport 数组
    const reports: DeptRiskReport[] = Array.from(deptMap.values()).map(dept => {
      const topViolationTypes = Array.from(dept.violationTypes.entries())
        .map(([ruleName, count]) => ({ ruleName, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      return {
        deptCode: dept.deptCode,
        deptName: dept.deptName,
        totalRecords: dept.totalRecords,
        highRiskCount: dept.highRiskCount,
        mediumRiskCount: dept.mediumRiskCount,
        lowRiskCount: dept.lowRiskCount,
        totalDeductionRisk: Math.round(dept.totalDeductionRisk * 100) / 100,
        averageRiskScore: dept.totalRecords > 0 ? dept.totalRiskScore / dept.totalRecords : 0,
        highRiskRatio: dept.totalRecords > 0 ? dept.highRiskCount / dept.totalRecords : 0,
        topViolationTypes,
        riskRank: 0, // 稍后计算
      };
    });

    // 按总扣款风险降序排序并分配排名
    reports.sort((a, b) => b.totalDeductionRisk - a.totalDeductionRisk);
    reports.forEach((report, index) => {
      report.riskRank = index + 1;
    });

    return reports;
  }

  /**
   * 获取 Top N 高风险科室
   */
  getTopRiskDepts(n: number, results?: DrillResult[]): DeptRiskReport[] {
    const reports = this.analyzeByDept(results);
    return reports.slice(0, n);
  }

  /**
   * 获取科室趋势数据（如果有历史数据）
   */
  getDeptTrend(deptCode: string, historyData?: { reportId: string; generatedAt: string; results: DrillResult[] }[]): TrendData | null {
    if (!historyData || historyData.length === 0) {
      // 使用当前数据生成单点趋势
      const deptResults = this.results.filter(r => r.deptCode === deptCode);
      if (deptResults.length === 0) return null;

      const dataPoint = this.createTrendDataPoint('current', new Date().toISOString(), deptResults);
      const deptReport = this.analyzeByDept(deptResults)[0];

      return {
        deptCode,
        deptName: deptReport?.deptName || deptCode,
        dataPoints: [dataPoint],
        overallTrend: 'stable',
        changeRate: 0,
      };
    }

    const dataPoints: TrendDataPoint[] = [];
    for (const history of historyData) {
      const deptResults = history.results.filter(r => r.deptCode === deptCode);
      if (deptResults.length > 0) {
        dataPoints.push(this.createTrendDataPoint(history.reportId, history.generatedAt, deptResults));
      }
    }

    if (dataPoints.length === 0) return null;

    // 计算趋势
    const overallTrend = this.calculateTrend(dataPoints);
    const deptReport = this.analyzeByDept(this.results.filter(r => r.deptCode === deptCode))[0];

    return {
      deptCode,
      deptName: deptReport?.deptName || deptCode,
      dataPoints,
      overallTrend: overallTrend.trend,
      changeRate: overallTrend.changeRate,
    };
  }

  /**
   * 科室横向对比
   */
  compareDepts(results?: DrillResult[]): DeptComparisonResult {
    const reports = this.analyzeByDept(results);

    if (reports.length === 0) {
      return {
        depts: [],
        metrics: {
          totalDepts: 0,
          avgDeductionRisk: 0,
          avgHighRiskRatio: 0,
          worstPerforming: null,
          bestPerforming: null,
        },
        comparisonMatrix: [],
      };
    }

    const totalDeductionRisk = reports.reduce((s, r) => s + r.totalDeductionRisk, 0);
    const totalHighRiskRatio = reports.reduce((s, r) => s + r.highRiskRatio, 0);

    const metrics = {
      totalDepts: reports.length,
      avgDeductionRisk: totalDeductionRisk / reports.length,
      avgHighRiskRatio: totalHighRiskRatio / reports.length,
      worstPerforming: reports[0] || null,
      bestPerforming: reports[reports.length - 1] || null,
    };

    // 生成对比矩阵（只比较相邻排名的科室）
    const comparisonMatrix: DeptComparisonPair[] = [];
    for (let i = 0; i < Math.min(reports.length, 10); i++) {
      for (let j = i + 1; j < Math.min(reports.length, 10); j++) {
        const deptA = reports[i];
        const deptB = reports[j];
        const riskDiff = deptA.averageRiskScore - deptB.averageRiskScore;

        comparisonMatrix.push({
          deptA: deptA.deptCode,
          deptAName: deptA.deptName,
          deptB: deptB.deptCode,
          deptBName: deptB.deptName,
          riskDiff: Math.round(riskDiff * 100) / 100,
          worseDept: riskDiff > 0 ? 'A' : riskDiff < 0 ? 'B' : 'equal',
        });
      }
    }

    return {
      depts: reports,
      metrics,
      comparisonMatrix,
    };
  }

  /**
   * 获取科室风险分布矩阵（用于雷达图）
   */
  getDeptRiskMatrix(depts?: DeptRiskReport[]): {
    indicators: { name: string; max: number }[];
    deptValues: { deptName: string; values: number[] }[];
  } {
    const reports = depts || this.analyzeByDept();

    if (reports.length === 0) {
      return { indicators: [], deptValues: [] };
    }

    // 定义雷达图指标
    const maxRecords = Math.max(...reports.map(r => r.totalRecords));
    const maxDeduction = Math.max(...reports.map(r => r.totalDeductionRisk), 1);
    const maxViolations = Math.max(...reports.map(r => r.highRiskCount + r.mediumRiskCount), 1);

    const indicators = [
      { name: '违规数量', max: maxViolations },
      { name: '总扣款', max: maxDeduction },
      { name: '案例数', max: maxRecords },
      { name: '高风险占比', max: 100 },
    ];

    const deptValues = reports.slice(0, 6).map(dept => ({
      deptName: dept.deptName,
      values: [
        dept.highRiskCount + dept.mediumRiskCount,
        dept.totalDeductionRisk,
        dept.totalRecords,
        dept.highRiskRatio * 100,
      ],
    }));

    return { indicators, deptValues };
  }

  /**
   * 生成科室风险分析摘要
   */
  getSummary(results?: DrillResult[]): {
    totalDepts: number;
    topRiskDepts: DeptRiskReport[];
    avgDeductionRisk: number;
    worstDept: DeptRiskReport | null;
    improvementSuggestions: string[];
  } {
    const reports = this.analyzeByDept(results);

    if (reports.length === 0) {
      return {
        totalDepts: 0,
        topRiskDepts: [],
        avgDeductionRisk: 0,
        worstDept: null,
        improvementSuggestions: [],
      };
    }

    const suggestions: string[] = [];
    const worstDept = reports[0];

    // 生成改进建议
    if (worstDept.highRiskRatio > 0.3) {
      suggestions.push(`【${worstDept.deptName}】高风险占比过高（${(worstDept.highRiskRatio * 100).toFixed(1)}%），建议优先整改`);
    }

    const avgHighRiskRatio = reports.reduce((s, r) => s + r.highRiskRatio, 0) / reports.length;
    if (worstDept.totalDeductionRisk > avgHighRiskRatio * 2) {
      suggestions.push(`【${worstDept.deptName}】扣款风险显著高于平均水平，建议加强费用审核`);
    }

    // 找出最常见的违规类型
    const allViolationTypes = new Map<string, number>();
    for (const dept of reports) {
      for (const v of dept.topViolationTypes) {
        const count = allViolationTypes.get(v.ruleName) || 0;
        allViolationTypes.set(v.ruleName, count + v.count);
      }
    }

    const topViolation = Array.from(allViolationTypes.entries())
      .sort((a, b) => b[1] - a[1])[0];
    if (topViolation) {
      suggestions.push(`全院最常见违规类型：【${topViolation[0]}】（${topViolation[1]}次），建议针对性培训`);
    }

    return {
      totalDepts: reports.length,
      topRiskDepts: reports.slice(0, 5),
      avgDeductionRisk: reports.reduce((s, r) => s + r.totalDeductionRisk, 0) / reports.length,
      worstDept,
      improvementSuggestions: suggestions,
    };
  }

  // --- 私有辅助方法 ---

  private createTrendDataPoint(reportId: string, generatedAt: string, results: DrillResult[]): TrendDataPoint {
    return {
      reportId,
      generatedAt,
      highRiskCount: results.filter(r => r.riskLevel === 'high').length,
      mediumRiskCount: results.filter(r => r.riskLevel === 'medium').length,
      lowRiskCount: results.filter(r => r.riskLevel === 'low').length,
      totalDeductionRisk: results.reduce((s, r) => s + r.triggeredRules.reduce((ss, v) => ss + v.deductionAmount, 0), 0),
      riskScore: results.reduce((s, r) => s + r.deductionScore, 0) / results.length,
    };
  }

  private calculateTrend(dataPoints: TrendDataPoint[]): { trend: 'increasing' | 'decreasing' | 'stable'; changeRate: number } {
    if (dataPoints.length < 2) {
      return { trend: 'stable', changeRate: 0 };
    }

    // 按时间排序
    const sorted = [...dataPoints].sort(
      (a, b) => new Date(a.generatedAt).getTime() - new Date(b.generatedAt).getTime()
    );

    // 简单线性回归计算趋势
    const n = sorted.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    const riskScores = sorted.map(p => p.riskScore);

    for (let i = 0; i < n; i++) {
      sumX += i;
      sumY += riskScores[i];
      sumXY += i * riskScores[i];
      sumXX += i * i;
    }

    const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
    const avgScore = sumY / n;

    // 计算变化率
    const changeRate = avgScore > 0 ? Math.abs(slope) / avgScore : 0;

    let trend: 'increasing' | 'decreasing' | 'stable';
    if (slope > 0.1) {
      trend = 'increasing';
    } else if (slope < -0.1) {
      trend = 'decreasing';
    } else {
      trend = 'stable';
    }

    return { trend, changeRate: Math.round(changeRate * 100) / 100 };
  }
}