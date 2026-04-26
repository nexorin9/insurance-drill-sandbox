/**
 * CLI 仪表盘渲染器 - 演练摘要命令行看板
 * 使用 ANSI 颜色在终端输出统计看板，支持 Windows cmd.exe
 */

import type { DrillResult, RuleViolation, DrillReport, DeptSummary } from '../types/index.js';

// 颜色代码
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
};

// Windows cmd.exe 不支持 ANSI 颜色，检测环境
const isWindowsCmd = process.platform === 'win32' && !process.env.TERM?.includes('xterm') && !process.env.COLORTERM;

function colorize(color: string, text: string): string {
  if (isWindowsCmd) return text;
  return `${color}${text}${colors.reset}`;
}

function blockChar(count: number, color: string): string {
  const char = '█';
  if (isWindowsCmd) return char.repeat(count);
  return colorize(color, char.repeat(count));
}

/**
 * 仪表盘渲染器类
 */
export class DashboardRenderer {
  /**
   * 渲染演练摘要看板
   */
  renderSummary(report: DrillReport): void {
    this.printHeader();
    this.printRiskDistribution(report);
    this.printTopRiskDepts(report.deptSummary);
    this.printTopRiskCases(report.topRisks);
    this.printTopViolationRules(report.topViolationRules);
    this.printFooter(report);
  }

  /**
   * 渲染违规详情列表
   */
  renderViolationDetails(violations: RuleViolation[]): void {
    if (violations.length === 0) {
      console.log(colorize(colors.dim, '  暂无违规记录'));
      return;
    }

    console.log(colorize(colors.cyan, '\n┌──────────────────── 违规详情 ────────────────────┐'));

    for (const v of violations.slice(0, 20)) {
      const severityBadge = this.getSeverityBadge(v.severity);
      console.log(colorize(colors.white, `│ ${severityBadge} ${v.ruleName}`));
      console.log(colorize(colors.dim, `│   记录ID: ${v.recordId}`));
      console.log(colorize(colors.dim, `│   扣款风险: ${colorize(colors.red, `¥${v.deductionAmount.toFixed(2)}`)}`));
      if (v.details) {
        const detailText = v.details.length > 50 ? v.details.substring(0, 47) + '...' : v.details;
        console.log(colorize(colors.dim, `│   详情: ${detailText}`));
      }
      console.log(colorize(colors.dim, '│'));
    }

    if (violations.length > 20) {
      console.log(colorize(colors.dim, `│ ... 还有 ${violations.length - 20} 条违规记录`));
    }
    console.log(colorize(colors.cyan, '└────────────────────────────────────────────────────┘'));
  }

  /**
   * 打印表头
   */
  private printHeader(): void {
    console.log();
    console.log(colorize(colors.cyan, '╔══════════════════════════════════════════════════════╗'));
    console.log(colorize(colors.cyan, '║          医保自检演练沙盘 - 演练报告看板             ║'));
    console.log(colorize(colors.cyan, '╚══════════════════════════════════════════════════════╝'));
    console.log();
  }

  /**
   * 打印风险分布
   */
  private printRiskDistribution(report: DrillReport): void {
    const total = report.totalRecords;
    const passed = report.lowRiskCount;
    const high = report.highRiskCount;
    const medium = report.mediumRiskCount;
    const lowRisk = report.lowRiskCount;

    console.log(colorize(colors.bright, '【总体风险分布】'));
    console.log(colorize(colors.dim, '─'.repeat(50)));

    // 风险分布条形图
    if (total > 0) {
      const barWidth = 40;
      const highWidth = Math.round((high / total) * barWidth);
      const mediumWidth = Math.round((medium / total) * barWidth);
      const lowWidth = barWidth - highWidth - mediumWidth;

      const bar =
        blockChar(highWidth, colors.red) +
        blockChar(mediumWidth, colors.yellow) +
        blockChar(lowWidth, colors.green);

      console.log(`  ${bar}`);
      console.log(colorize(colors.dim, `  高风险: ${colorize(colors.red, String(high).padEnd(4))}  中风险: ${colorize(colors.yellow, String(medium).padEnd(4))}  低风险: ${colorize(colors.green, String(lowRisk).padEnd(4))}`));
    }

    // 统计数据
    console.log();
    console.log(`  ${colorize(colors.cyan, '总记录数:   ')}${colorize(colors.white, String(total))}`);
    console.log(`  ${colorize(colors.cyan, '通过/低风险: ')}${colorize(colors.green, String(passed))} ${colorize(colors.dim, `(${(total > 0 ? (passed / total * 100) : 0).toFixed(1)}%)`)}`);
    console.log(`  ${colorize(colors.cyan, '高风险占比: ')}${colorize(colors.red, String(high))} ${colorize(colors.dim, `(${(total > 0 ? (high / total * 100) : 0).toFixed(1)}%)`)}`);
    console.log(`  ${colorize(colors.cyan, '总扣款风险: ')}${colorize(colors.red, `¥${report.totalDeductionRisk.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)}`);
    console.log();
  }

  /**
   * 打印 Top 高风险科室
   */
  private printTopRiskDepts(deptSummary: DeptSummary[]): void {
    console.log(colorize(colors.bright, '【Top 高风险科室】'));
    console.log(colorize(colors.dim, '─'.repeat(50)));

    if (deptSummary.length === 0) {
      console.log(colorize(colors.dim, '  暂无科室数据'));
      console.log();
      return;
    }

    // 取 Top 3
    const topDepts = deptSummary.slice(0, 3);

    for (let i = 0; i < topDepts.length; i++) {
      const dept = topDepts[i];
      const rank = i + 1;
      const rankStr = rank === 1 ? colorize(colors.red, '🔴 1') : rank === 2 ? colorize(colors.yellow, '🟡 2') : colorize(colors.blue, '🔵 3');

      console.log(`  ${rankStr} ${colorize(colors.white, dept.deptName)}`);
      console.log(colorize(colors.dim, `     高风险: ${colorize(colors.red, String(dept.highRiskCount))}  |  中风险: ${colorize(colors.yellow, String(dept.mediumRiskCount))}  |  扣款风险: ${colorize(colors.red, `¥${dept.totalDeductionRisk.toFixed(2)}`)}`));

      // 显示 Top 违规类型
      if (dept.topViolationTypes && dept.topViolationTypes.length > 0) {
        const topViolations = dept.topViolationTypes.slice(0, 2)
          .map(v => v.ruleName)
          .join(', ');
        console.log(colorize(colors.dim, `     主要违规: ${topViolations}`));
      }
      console.log();
    }
  }

  /**
   * 打印 Top 高风险案例
   */
  private printTopRiskCases(topRisks: DrillResult[]): void {
    console.log(colorize(colors.bright, '【Top 易感案例】'));
    console.log(colorize(colors.dim, '─'.repeat(50)));

    if (topRisks.length === 0) {
      console.log(colorize(colors.dim, '  暂无高风险案例'));
      console.log();
      return;
    }

    // 表头
    console.log(colorize(colors.dim, '  排名  记录ID            科室       金额       评分   违规'));
    console.log(colorize(colors.dim, '  ' + '─'.repeat(55)));

    // 取 Top 5
    const topCases = topRisks.slice(0, 5);

    for (let i = 0; i < topCases.length; i++) {
      const r = topCases[i];
      const rank = i + 1;
      const rankStr = String(rank).padStart(2, ' ');
      const recordId = r.recordId.substring(0, 16).padEnd(18);
      const deptName = (r.deptName || r.deptCode).substring(0, 10).padEnd(12);
      const amount = `¥${r.totalAmount.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`.padEnd(10);
      const score = r.deductionScore.toFixed(2).padEnd(6);
      const violations = String(r.violationCount);

      const rankColor = rank === 1 ? colors.red : rank === 2 ? colors.yellow : colors.white;

      console.log(
        `  ${colorize(rankColor, rankStr)}  ${colorize(colors.white, recordId)}${colorize(colors.cyan, deptName)}${colorize(colors.yellow, amount)}${colorize(colors.red, score)}${colorize(rankColor, violations)}`
      );
    }
    console.log();
  }

  /**
   * 打印 Top 违规规则
   */
  private printTopViolationRules(topViolationRules: { ruleId: string; ruleName: string; count: number }[]): void {
    if (!topViolationRules || topViolationRules.length === 0) return;

    console.log(colorize(colors.bright, '【高发违规类型】'));
    console.log(colorize(colors.dim, '─'.repeat(50)));

    for (const v of topViolationRules.slice(0, 5)) {
      const barLen = Math.min(v.count, 20);
      const bar = '█'.repeat(barLen);
      console.log(`  ${colorize(colors.red, bar)} ${colorize(colors.white, v.ruleName)} ${colorize(colors.dim, `(${v.count}次)`)}`);
    }
    console.log();
  }

  /**
   * 打印页脚
   */
  private printFooter(report: DrillReport): void {
    console.log(colorize(colors.dim, '─'.repeat(50)));
    const timeStr = new Date(report.generatedAt).toLocaleString('zh-CN');
    console.log(colorize(colors.dim, `  生成时间: ${timeStr}`));
    console.log(colorize(colors.dim, `  数据来源: ${report.dataFile}`));
    console.log(colorize(colors.dim, `  规则来源: ${report.rulesFile}`));
    console.log();
  }

  /**
   * 获取严重程度徽章
   */
  private getSeverityBadge(severity: number): string {
    if (severity >= 4) return colorize(colors.bgRed, '严重') + ' ';
    if (severity >= 3) return colorize(colors.bgYellow, '中等') + ' ';
    return colorize(colors.bgGreen, '一般') + ' ';
  }

  /**
   * 渲染科室风险雷达图数据（文字版）
   */
  renderDeptRadar(deptSummary: DeptSummary[]): void {
    if (deptSummary.length === 0) return;

    console.log(colorize(colors.bright, '\n【科室风险多维对比】'));
    console.log(colorize(colors.dim, '─'.repeat(50)));

    // 简单文字雷达图
    const indicators = ['违规数', '扣款风险', '案例数', '高风险占比'];

    // 表头
    let header = '  科室       ';
    for (const ind of indicators) {
      header += ind.substring(0, 6).padEnd(8);
    }
    console.log(colorize(colors.cyan, header));
    console.log(colorize(colors.dim, '  ' + '─'.repeat(50)));

    // 数据行（最多6个科室）
    for (const dept of deptSummary.slice(0, 6)) {
      const row =
        `  ${dept.deptName.substring(0, 8).padEnd(10)}` +
        `${String(dept.highRiskCount + dept.mediumRiskCount).padEnd(8)}` +
        `${String(`¥${dept.totalDeductionRisk.toFixed(0)}`).substring(0, 8).padEnd(8)}` +
        `${String(dept.totalRecords).padEnd(8)}` +
        `${String(`${(dept.highRiskCount / (dept.totalRecords || 1) * 100).toFixed(0)}%`).padEnd(8)}`;
      console.log(colorize(colors.white, row));
    }
    console.log();
  }
}

export default DashboardRenderer;
