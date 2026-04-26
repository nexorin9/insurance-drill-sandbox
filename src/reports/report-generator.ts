/**
 * 演练报告生成器 - 将演练结果生成为可视化HTML报告
 */

import type {
  DrillResult,
  DrillReport,
  DeptSummary,
} from '../types/index.js';

/**
 * 报告历史条目（用于趋势时间轴）
 */
export interface HistoryEntry {
  reportId: string;
  generatedAt: string;
  totalRecords: number;
  highRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
  totalDeductionRisk: number;
}

/**
 * 报告生成器类
 */
export class ReportGenerator {
  /**
   * 生成完整的HTML演练报告
   */
  generateHtmlReport(
    results: DrillResult[],
    totalRecords: number,
    dataFile: string = '',
    rulesFile: string = '',
    ruleVersion: string = '1.0',
    historyData?: HistoryEntry[]
  ): string {
    const report = this.buildReportData(results, totalRecords, dataFile, rulesFile);

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="医保自检演练报告 - 辅助医保办在提交前主动整改，降低拒付率">
  <title>医保自检演练报告 - ${this.formatDate(report.generatedAt)}</title>
  <script src="https://cdn.jsdelivr.net/npm/echarts@5.4.3/dist/echarts.min.js"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif;
      background: #f5f7fa;
      color: #333;
      line-height: 1.6;
    }
    .container { max-width: 1400px; margin: 0 auto; padding: 20px; }
    .header {
      background: linear-gradient(135deg, #1a73e8 0%, #0d47a1 100%);
      color: white;
      padding: 30px;
      border-radius: 12px;
      margin-bottom: 24px;
      box-shadow: 0 4px 12px rgba(26, 115, 232, 0.3);
      position: relative;
    }
    .header h1 { font-size: 28px; margin-bottom: 8px; }
    .header .meta { font-size: 14px; opacity: 0.9; }
    .header-actions {
      position: absolute;
      top: 20px;
      right: 20px;
      display: flex;
      gap: 10px;
    }
    .btn {
      padding: 8px 16px;
      border-radius: 6px;
      font-size: 14px;
      cursor: pointer;
      border: none;
      transition: background-color 0.2s;
      font-family: inherit;
    }
    .btn-primary {
      background: rgba(255,255,255,0.2);
      color: white;
      border: 1px solid rgba(255,255,255,0.3);
    }
    .btn-primary:hover { background: rgba(255,255,255,0.3); }
    .btn-secondary {
      background: #f8f9fa;
      color: #333;
      border: 1px solid #ddd;
    }
    .btn-secondary:hover { background: #e9ecef; }
    .report-version {
      font-size: 12px;
      opacity: 0.8;
      margin-top: 8px;
    }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .stat-card {
      background: white;
      border-radius: 10px;
      padding: 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }
    .stat-card.high { border-left: 4px solid #dc3545; }
    .stat-card.medium { border-left: 4px solid #ffc107; }
    .stat-card.low { border-left: 4px solid #28a745; }
    .stat-card .label { font-size: 13px; color: #666; margin-bottom: 4px; }
    .stat-card .value { font-size: 32px; font-weight: 700; }
    .stat-card .sub { font-size: 12px; color: #999; }
    .charts-row { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; }
    .chart-card {
      background: white;
      border-radius: 10px;
      padding: 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.08);
    }
    .chart-card h3 { font-size: 16px; margin-bottom: 16px; color: #333; }
    .chart { height: 280px; }
    .section { background: white; border-radius: 10px; padding: 20px; margin-bottom: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
    .section h2 { font-size: 18px; margin-bottom: 16px; padding-bottom: 10px; border-bottom: 2px solid #f0f0f0; display: flex; justify-content: space-between; align-items: center; }
    .section h2 .badge { font-size: 12px; background: #e9ecef; padding: 2px 8px; border-radius: 10px; font-weight: normal; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; padding: 12px 8px; border-bottom: 1px solid #eee; }
    th { background: #f8f9fa; font-weight: 600; color: #555; font-size: 13px; }
    td { font-size: 14px; }
    tr:hover { background: #f8f9fa; }
    .risk-badge {
      display: inline-block;
      padding: 3px 10px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 600;
    }
    .risk-badge.high { background: #fde8e8; color: #dc3545; }
    .risk-badge.medium { background: #fff3cd; color: #856404; }
    .risk-badge.low { background: #d4edda; color: #155724; }
    .risk-bar {
      height: 8px;
      background: #e9ecef;
      border-radius: 4px;
      overflow: hidden;
    }
    .risk-bar-fill { height: 100%; border-radius: 4px; transition: width 0.3s; }
    .risk-bar-fill.high { background: linear-gradient(90deg, #dc3545, #c82333); }
    .risk-bar-fill.medium { background: linear-gradient(90deg, #ffc107, #e0a800); }
    .risk-bar-fill.low { background: linear-gradient(90deg, #28a745, #1e7e34); }
    .dept-row { cursor: pointer; }
    .dept-row:hover { background: #f0f4ff; }
    .expand-content { display: none; background: #f8f9fa; }
    .expand-content.open { display: table-row; }
    .expand-content td { padding: 16px; }
    .violation-list { list-style: none; }
    .violation-list li {
      background: white;
      border-left: 3px solid #dc3545;
      padding: 10px 14px;
      margin-bottom: 8px;
      border-radius: 4px;
      font-size: 13px;
    }
    .violation-list .rule-name { font-weight: 600; color: #dc3545; }
    .violation-list .rule-detail { color: #666; margin-top: 4px; }
    .no-data { text-align: center; padding: 40px; color: #999; }
    /* 历史趋势时间轴 */
    .timeline-section { margin-bottom: 24px; }
    .timeline {
      display: flex;
      align-items: center;
      padding: 20px 0;
      overflow-x: auto;
      gap: 0;
    }
    .timeline-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      min-width: 120px;
      position: relative;
    }
    .timeline-item:not(:last-child)::after {
      content: '';
      position: absolute;
      top: 20px;
      left: 50%;
      width: 100%;
      height: 3px;
      background: #e9ecef;
    }
    .timeline-item:last-child::after {
      content: '';
      position: absolute;
      top: 20px;
      left: 50%;
      width: 0;
      height: 3px;
    }
    .timeline-dot {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      font-weight: bold;
      z-index: 1;
      margin-bottom: 8px;
    }
    .timeline-dot.high { background: #dc3545; color: white; }
    .timeline-dot.medium { background: #ffc107; color: white; }
    .timeline-dot.low { background: #28a745; color: white; }
    .timeline-date { font-size: 11px; color: #999; text-align: center; }
    .timeline-label { font-size: 12px; color: #666; margin-top: 4px; text-align: center; }
    /* 案例详情展开 */
    .case-row { cursor: pointer; }
    .case-row:hover { background: #f0f4ff; }
    .case-row td:first-child::before {
      content: '▶';
      font-size: 10px;
      margin-right: 8px;
      color: #999;
      transition: transform 0.2s;
    }
    .case-row.open td:first-child::before {
      content: '▼';
      transform: rotate(0deg);
    }
    .case-detail { display: none; background: #fafafa; }
    .case-detail.open { display: table-row; }
    .case-detail td { padding: 16px 8px 16px 40px; }
    .detail-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 12px;
    }
    .detail-item {
      background: white;
      padding: 12px;
      border-radius: 6px;
      border-left: 3px solid #1a73e8;
    }
    .detail-item .label { font-size: 12px; color: #666; margin-bottom: 4px; }
    .detail-item .value { font-size: 14px; font-weight: 500; }
    .detail-item.deduction { border-left-color: #dc3545; }
    .detail-item.deduction .value { color: #dc3545; }
    /* 雷达图容器 */
    .radar-section { margin-bottom: 24px; }
    .radar-chart { height: 300px; }
    /* 打印友好样式 */
    @media print {
      body { background: white; font-size: 12pt; }
      .container { max-width: 100%; padding: 0; }
      .header { background: #1a73e8 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; color: white; padding: 20px; margin-bottom: 16px; }
      .header-actions { display: none !important; }
      .stat-card, .chart-card, .section { box-shadow: none; border: 1px solid #ddd; page-break-inside: avoid; }
      .stats-grid { grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 16px; }
      .stat-card .value { font-size: 24pt; }
      .stat-card .label { font-size: 9pt; }
      .stat-card .sub { display: none; }
      .charts-row { grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
      .chart { height: 200px; }
      .section { margin-bottom: 12px; padding: 12px; }
      .section h2 { font-size: 14pt; margin-bottom: 8px; padding-bottom: 6px; }
      table { font-size: 10pt; }
      th, td { padding: 6px 4px; }
      .btn { display: none !important; }
      .timeline { overflow: visible; }
      .timeline-item::after { background: #ccc !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .timeline-dot { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .risk-bar-fill { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .risk-badge { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .no-print { display: none !important; }
      .case-row td:first-child::before { display: none; }
      .case-detail { display: table-row !important; }
      .case-detail td { padding: 8px 4px; }
    }
    @media (max-width: 768px) {
      .charts-row { grid-template-columns: 1fr; }
      .stats-grid { grid-template-columns: repeat(2, 1fr); }
      .header-actions { flex-direction: column; top: 10px; right: 10px; }
      .detail-grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>医保自检演练报告</h1>
      <div class="meta">
        生成时间: ${this.formatDate(report.generatedAt)} |
        数据文件: ${report.dataFile || '未指定'} |
        规则文件: ${report.rulesFile || '未指定'}
      </div>
      <div class="report-version">
        规则版本: ${ruleVersion} | 报告版本: 2.0
      </div>
      <div class="header-actions no-print">
        <button class="btn btn-primary" onclick="window.print()">打印报告</button>
        <button class="btn btn-secondary" onclick="exportCsv()">导出CSV</button>
      </div>
    </div>

    ${historyData && historyData.length > 0 ? this.buildTimelineSection(historyData, report) : ''}

    <div class="stats-grid">
      <div class="stat-card">
        <div class="label">总结算记录</div>
        <div class="value" style="color:#1a73e8">${report.totalRecords}</div>
        <div class="sub">本次演练覆盖记录数</div>
      </div>
      <div class="stat-card high">
        <div class="label">高风险</div>
        <div class="value" style="color:#dc3545">${report.highRiskCount}</div>
        <div class="sub">需立即整改 (占比 ${report.totalRecords > 0 ? ((report.highRiskCount / report.totalRecords) * 100).toFixed(1) : 0}%)</div>
      </div>
      <div class="stat-card medium">
        <div class="label">中风险</div>
        <div class="value" style="color:#ffc107">${report.mediumRiskCount}</div>
        <div class="sub">需关注整改</div>
      </div>
      <div class="stat-card low">
        <div class="label">低风险 / 通过</div>
        <div class="value" style="color:#28a745">${report.passedRecords}</div>
        <div class="sub">符合医保规范</div>
      </div>
      <div class="stat-card">
        <div class="label">总扣款风险</div>
        <div class="value" style="color:#dc3545">¥${this.formatAmount(report.totalDeductionRisk)}</div>
        <div class="sub">预估最大扣款金额</div>
      </div>
    </div>

    <div class="charts-row">
      <div class="chart-card">
        <h3>风险分布</h3>
        <div id="pieChart" class="chart"></div>
      </div>
      <div class="chart-card">
        <h3>科室风险排行 Top10</h3>
        <div id="deptChart" class="chart"></div>
      </div>
    </div>

    ${report.deptSummary.length > 3 ? this.buildRadarSection(report.deptSummary) : ''}

    <div class="section">
      <h2>
        高风险案例明细
        <span class="badge no-print">点击行展开详情</span>
      </h2>
      ${report.topRisks.length > 0 ? this.buildCaseDetailTable(report.topRisks) : '<div class="no-data">暂无高风险案例</div>'}
    </div>

    <div class="section">
      <h2>
        科室风险汇总
        <span class="badge no-print">点击行展开违规类型</span>
      </h2>
      ${report.deptSummary.length > 0 ? this.buildDeptTable(report.deptSummary) : '<div class="no-data">暂无科室数据</div>'}
    </div>
  </div>

  <script>
    // 全局数据（用于CSV导出）
    const drillResults = ${JSON.stringify(results)};
    const reportMeta = ${JSON.stringify({
      generatedAt: report.generatedAt,
      dataFile: report.dataFile,
      rulesFile: report.rulesFile,
      ruleVersion: ruleVersion,
      totalRecords: report.totalRecords,
      highRiskCount: report.highRiskCount,
      mediumRiskCount: report.mediumRiskCount,
      passedRecords: report.passedRecords,
      totalDeductionRisk: report.totalDeductionRisk
    })};

    // CSV导出函数
    function exportCsv() {
      const headers = ['记录ID', '患者ID', '科室', '总金额', '风险等级', '违规数', '扣分', 'DRG编码', 'DRG名称', '触发的规则', '整改建议'];
      const rows = drillResults.map(r => [
        r.recordId,
        r.patientId,
        r.deptName || r.deptCode,
        r.totalAmount,
        r.riskLevel,
        r.violationCount,
        r.deductionScore,
        r.drgCode || '',
        r.drgName || '',
        r.triggeredRules.map(v => v.ruleName).join('; '),
        r.recommendations.join('; ')
      ]);

      const csvContent = [headers.join(','), ...rows.map(r => r.map(v => {
        const s = String(v);
        if (s.includes(',') || s.includes('"') || s.includes('\\n')) {
          return '"' + s.replace(/"/g, '""') + '"';
        }
        return s;
      }).join(','))].join('\\n');

      const blob = new Blob(['\\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'drill-report-' + new Date().toISOString().slice(0,10) + '.csv';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }

    document.addEventListener('DOMContentLoaded', function() {
      // 风险分布饼图
      const pieChart = echarts.init(document.getElementById('pieChart'));
      pieChart.setOption({
        tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
        legend: { bottom: 0, textStyle: { fontSize: 12 } },
        series: [{
          type: 'pie',
          radius: ['40%', '70%'],
          avoidLabelOverlap: false,
          itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
          label: { show: false },
          emphasis: { label: { show: true, fontSize: 14, fontWeight: 'bold' } },
          data: [
            { value: ${report.highRiskCount}, name: '高风险', itemStyle: { color: '#dc3545' } },
            { value: ${report.mediumRiskCount}, name: '中风险', itemStyle: { color: '#ffc107' } },
            { value: ${report.passedRecords}, name: '低风险', itemStyle: { color: '#28a745' } }
          ]
        }]
      });

      // 科室风险排行柱状图
      const deptChart = echarts.init(document.getElementById('deptChart'));
      const deptData = ${JSON.stringify(report.deptSummary.slice(0, 10))};
      deptChart.setOption({
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: function(params) {
          const d = deptData[params[0].dataIndex];
          return params[0].name + '<br/>' +
            '扣款风险: ¥' + d.totalDeductionRisk.toLocaleString() + '<br/>' +
            '高风险: ' + d.highRiskCount + ' 例<br/>' +
            '中风险: ' + d.mediumRiskCount + ' 例<br/>' +
            '低风险: ' + d.lowRiskCount + ' 例';
        } },
        grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
        xAxis: {
          type: 'category',
          data: deptData.map(d => d.deptName.length > 6 ? d.deptName.substring(0, 6) + '...' : d.deptName),
          axisLabel: { interval: 0, rotate: 0, fontSize: 11 }
        },
        yAxis: { type: 'value', name: '扣款风险(元)', nameTextStyle: { fontSize: 11 } },
        series: [{
          type: 'bar',
          data: deptData.map(d => ({ value: Math.round(d.totalDeductionRisk), itemStyle: { color: d.highRiskCount > 3 ? '#dc3545' : d.highRiskCount > 1 ? '#ffc107' : '#28a745' } })),
          barWidth: '60%',
          itemStyle: { borderRadius: [4, 4, 0, 0] }
        }]
      });

      // 雷达图（如存在）
      const radarChartDom = document.getElementById('radarChart');
      if (radarChartDom) {
        const radarChart = echarts.init(radarChartDom);
        const radarData = deptData.slice(0, 6);
        radarChart.setOption({
          tooltip: { trigger: 'item' },
          legend: { bottom: 0, data: radarData.map(d => d.deptName) },
          radar: {
            indicator: [
              { name: '违规数量', max: Math.max(...radarData.map(d => d.highRiskCount + d.mediumRiskCount)) },
              { name: '总扣款', max: Math.max(...radarData.map(d => d.totalDeductionRisk)) },
              { name: '案例数', max: Math.max(...radarData.map(d => d.totalRecords)) },
              { name: '高风险占比', max: 100 }
            ],
            center: ['50%', '50%'],
            radius: '65%'
          },
          series: [{
            type: 'radar',
            data: radarData.map(d => ({
              value: [
                d.highRiskCount + d.mediumRiskCount,
                d.totalDeductionRisk,
                d.totalRecords,
                d.totalRecords > 0 ? (d.highRiskCount / d.totalRecords * 100) : 0
              ],
              name: d.deptName,
              itemStyle: { borderWidth: 1 }
            }))
          }]
        });
        window.addEventListener('resize', () => radarChart.resize());
      }

      // 科室行点击展开
      document.querySelectorAll('.dept-row').forEach(row => {
        row.addEventListener('click', () => {
          const content = row.nextElementSibling;
          if (content && content.classList.contains('expand-content')) {
            content.classList.toggle('open');
          }
        });
      });

      // 案例行点击展开
      document.querySelectorAll('.case-row').forEach(row => {
        row.addEventListener('click', () => {
          const content = row.nextElementSibling;
          if (content && content.classList.contains('case-detail')) {
            content.classList.toggle('open');
            row.classList.toggle('open');
          }
        });
      });

      window.addEventListener('resize', () => {
        pieChart.resize();
        deptChart.resize();
      });
    });
  </script>
</body>
</html>`;
  }

  /**
   * 构建报告数据
   */
  private buildReportData(
    results: DrillResult[],
    totalRecords: number,
    dataFile: string,
    rulesFile: string
  ): DrillReport {
    const highRisk = results.filter(r => r.riskLevel === 'high');
    const mediumRisk = results.filter(r => r.riskLevel === 'medium');
    const lowRisk = results.filter(r => r.riskLevel === 'low');

    // 计算总扣款风险
    const totalDeductionRisk = results.reduce((sum, r) => {
      return sum + r.triggeredRules.reduce((s, v) => s + v.deductionAmount, 0);
    }, 0);

    // 科室汇总
    const deptSummary = this.generateDeptSummary(results);

    // Top 高风险案例（取前20条）
    const topRisks = [...results]
      .filter(r => r.riskLevel === 'high' || r.riskLevel === 'medium')
      .sort((a, b) => b.deductionScore - a.deductionScore)
      .slice(0, 20);

    // Top 违规规则统计
    const ruleCountMap = new Map<string, { ruleId: string; ruleName: string; count: number }>();
    for (const r of results) {
      for (const v of r.triggeredRules) {
        const key = v.ruleId;
        const existing = ruleCountMap.get(key);
        if (existing) {
          existing.count++;
        } else {
          ruleCountMap.set(key, { ruleId: v.ruleId, ruleName: v.ruleName, count: 1 });
        }
      }
    }
    const topViolationRules = Array.from(ruleCountMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      generatedAt: new Date().toISOString(),
      dataFile,
      rulesFile,
      totalRecords,
      passedRecords: lowRisk.length,
      highRiskCount: highRisk.length,
      mediumRiskCount: mediumRisk.length,
      lowRiskCount: lowRisk.length,
      totalDeductionRisk: Math.round(totalDeductionRisk * 100) / 100,
      deptSummary,
      topRisks,
      topViolationRules,
    };
  }

  /**
   * 生成科室汇总
   */
  generateDeptSummary(results: DrillResult[]): DeptSummary[] {
    const deptMap = new Map<string, DeptSummary>();

    for (const r of results) {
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
          topViolationTypes: [],
        });
      }

      const dept = deptMap.get(key)!;
      dept.totalRecords++;
      dept.totalDeductionRisk += r.triggeredRules.reduce((s, v) => s + v.deductionAmount, 0);

      if (r.riskLevel === 'high') dept.highRiskCount++;
      else if (r.riskLevel === 'medium') dept.mediumRiskCount++;
      else dept.lowRiskCount++;
    }

    // 汇总违规类型
    for (const r of results) {
      const key = r.deptCode;
      const dept = deptMap.get(key);
      if (!dept) continue;

      for (const v of r.triggeredRules) {
        const existing = dept.topViolationTypes.find(t => t.ruleName === v.ruleName);
        if (existing) {
          existing.count++;
        } else {
          dept.topViolationTypes.push({ ruleName: v.ruleName, count: 1 });
        }
      }
      // 只保留Top3违规类型
      dept.topViolationTypes.sort((a, b) => b.count - a.count);
      dept.topViolationTypes = dept.topViolationTypes.slice(0, 3);
    }

    // 按扣款风险降序排序
    return Array.from(deptMap.values()).sort(
      (a, b) => b.totalDeductionRisk - a.totalDeductionRisk
    );
  }

  /**
   * 生成科室汇总表格HTML
   */
  private buildDeptTable(deptSummary: DeptSummary[]): string {
    const rows = deptSummary.map(d => {
      const total = d.highRiskCount + d.mediumRiskCount + d.lowRiskCount;
      const highPct = total > 0 ? ((d.highRiskCount / total) * 100).toFixed(1) : '0.0';
      return `
        <tr class="dept-row">
          <td>${this.escapeHtml(d.deptName)}</td>
          <td>${d.totalRecords}</td>
          <td><span class="risk-badge high">${d.highRiskCount}</span></td>
          <td><span class="risk-badge medium">${d.mediumRiskCount}</span></td>
          <td><span class="risk-badge low">${d.lowRiskCount}</span></td>
          <td>¥${this.formatAmount(d.totalDeductionRisk)}</td>
          <td>${highPct}%</td>
        </tr>
        <tr class="expand-content">
          <td colspan="7">
            <strong>Top 违规类型：</strong>
            <ul class="violation-list">
              ${d.topViolationTypes.map(v => `<li><span class="rule-name">${this.escapeHtml(v.ruleName)}</span> <span class="rule-detail">（${v.count}次）</span></li>`).join('')}
            </ul>
          </td>
        </tr>
      `;
    }).join('');

    return `
      <table>
        <thead>
          <tr>
            <th>科室</th>
            <th>记录数</th>
            <th>高风险</th>
            <th>中风险</th>
            <th>低风险</th>
            <th>扣款风险</th>
            <th>高风险占比</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="color:#999;font-size:12px;margin-top:10px">* 点击科室行展开查看违规类型详情</p>
    `;
  }

  /**
   * 生成CSV导出
   */
  generateCsvExport(results: DrillResult[]): string {
    const header = [
      '记录ID', '患者ID', '科室', '总金额', '风险等级', '违规数',
      '扣分', 'DRG编码', 'DRG名称', '触发的规则', '整改建议'
    ];

    const rows = results.map(r => [
      this.escapeCsv(r.recordId),
      this.escapeCsv(r.patientId),
      this.escapeCsv(r.deptName || r.deptCode),
      r.totalAmount,
      r.riskLevel,
      r.violationCount,
      r.deductionScore,
      this.escapeCsv(r.drgCode || ''),
      this.escapeCsv(r.drgName || ''),
      this.escapeCsv(r.triggeredRules.map(v => v.ruleName).join('; ')),
      this.escapeCsv(r.recommendations.join('; ')),
    ]);

    return [header.join(','), ...rows.map(r => r.join(','))].join('\n');
  }

  /**
   * 导出JSON格式报告
   */
  exportToJson(results: DrillResult[], report: Partial<DrillReport> = {}): string {
    const data = {
      ...report,
      generatedAt: new Date().toISOString(),
      totalRecords: results.length,
      results,
    };
    return JSON.stringify(data, null, 2);
  }

  /**
   * 构建历史趋势时间轴HTML
   */
  private buildTimelineSection(historyData: HistoryEntry[], currentReport: DrillReport): string {
    // 合并历史数据和当前报告数据
    const allEntries = [
      ...historyData.slice(-5),
      {
        reportId: 'current',
        generatedAt: currentReport.generatedAt,
        totalRecords: currentReport.totalRecords,
        highRiskCount: currentReport.highRiskCount,
        mediumRiskCount: currentReport.mediumRiskCount,
        lowRiskCount: currentReport.lowRiskCount,
        totalDeductionRisk: currentReport.totalDeductionRisk,
      }
    ];

    const timelineItems = allEntries.map((entry) => {
      const riskLevel = entry.highRiskCount > 3 ? 'high' : entry.highRiskCount > 1 ? 'medium' : 'low';
      const riskLabel = entry.highRiskCount > 3 ? '高' : entry.highRiskCount > 1 ? '中' : '低';
      const date = this.formatDate(entry.generatedAt);
      return `
        <div class="timeline-item">
          <div class="timeline-dot ${riskLevel}">${riskLabel}</div>
          <div class="timeline-date">${date.slice(5)}</div>
          <div class="timeline-label">高:${entry.highRiskCount} 中:${entry.mediumRiskCount}</div>
        </div>
      `;
    }).join('');

    return `
      <div class="section timeline-section">
        <h2>风险趋势时间轴 <span class="badge">近6次演练</span></h2>
        <div class="timeline">
          ${timelineItems}
        </div>
      </div>
    `;
  }

  /**
   * 构建科室风险雷达图HTML
   */
  private buildRadarSection(_deptSummary: DeptSummary[]): string {
    return `
      <div class="section radar-section">
        <h2>科室风险雷达对比</h2>
        <div id="radarChart" class="radar-chart"></div>
      </div>
    `;
  }

  /**
   * 构建可展开案例详情表格
   */
  private buildCaseDetailTable(results: DrillResult[]): string {
    const rows = results.map(r => {
      const deductions = r.triggeredRules.reduce((s, v) => s + v.deductionAmount, 0);
      const detailContent = r.triggeredRules.map(v => `
        <div class="detail-item ${v.severity >= 4 ? 'deduction' : ''}">
          <div class="label">规则: ${this.escapeHtml(v.ruleName)}</div>
          <div class="value">扣款风险: ¥${this.formatAmount(v.deductionAmount)} | 严重程度: ${v.severity}/5</div>
          <div class="label" style="margin-top:8px">详情</div>
          <div class="value">${this.escapeHtml(v.details || '无详细说明')}</div>
        </div>
      `).join('');

      const recommendations = r.recommendations.length > 0
        ? r.recommendations.map(rec => `<li>${this.escapeHtml(rec)}</li>`).join('')
        : '<li>无具体建议</li>';

      return `
        <tr class="case-row">
          <td>${this.escapeHtml(r.recordId)}</td>
          <td>${this.escapeHtml(r.deptName || r.deptCode)}</td>
          <td>¥${this.formatAmount(r.totalAmount)}</td>
          <td><span class="risk-badge ${r.riskLevel}">${r.riskLevel === 'high' ? '高' : '中'}</span></td>
          <td>${r.violationCount}</td>
          <td>¥${this.formatAmount(deductions)}</td>
          <td>
            <div class="risk-bar"><div class="risk-bar-fill ${r.riskLevel}" style="width:${Math.round(r.deductionScore * 100)}%"></div></div>
          </td>
        </tr>
        <tr class="case-detail">
          <td colspan="7">
            <div class="detail-grid">
              ${detailContent}
              <div class="detail-item">
                <div class="label">整改建议</div>
                <ul style="margin:0;padding-left:16px">${recommendations}</ul>
              </div>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    return `
      <table>
        <thead>
          <tr>
            <th style="width:100px">记录ID</th>
            <th style="width:80px">科室</th>
            <th style="width:90px">总金额</th>
            <th style="width:70px">风险</th>
            <th style="width:60px">违规数</th>
            <th style="width:90px">扣款风险</th>
            <th style="width:100px">风险评分</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  // --- 工具方法 ---

  private formatDate(iso: string): string {
    try {
      const d = new Date(iso);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    } catch {
      return iso;
    }
  }

  private formatAmount(amount: number): string {
    return amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  private escapeHtml(str: string): string {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  private escapeCsv(str: string): string {
    const s = String(str);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }
}
