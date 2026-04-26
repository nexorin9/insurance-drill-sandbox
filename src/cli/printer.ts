/**
 * CLI 格式化输出工具
 * 终端彩色输出和表格格式化
 */

// 颜色代码
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
};

// Windows cmd.exe 不支持 ANSI 颜色，检测环境
const isWindowsCmd = process.platform === 'win32' && !(process.env.TERM?.includes('xterm') || process.env.COLORTERM);

function colorize(color: string, text: string): string {
  if (isWindowsCmd) return text;
  return `${color}${text}${colors.reset}`;
}

export class Printer {
  /**
   * 打印标题
   */
  static title(text: string): void {
    console.log(colorize(colors.cyan, `\n═══ ${text} ═══`));
  }

  /**
   * 打印子标题
   */
  static subtitle(text: string): void {
    console.log(colorize(colors.blue, `\n── ${text} ──`));
  }

  /**
   * 打印成功信息
   */
  static success(text: string): void {
    console.log(colorize(colors.green, `✓ ${text}`));
  }

  /**
   * 打印警告信息
   */
  static warning(text: string): void {
    console.log(colorize(colors.yellow, `⚠ ${text}`));
  }

  /**
   * 打印错误信息
   */
  static error(text: string): void {
    console.log(colorize(colors.red, `✗ ${text}`));
  }

  /**
   * 打印信息
   */
  static info(text: string): void {
    console.log(colorize(colors.dim, text));
  }

  /**
   * 打印高亮文字
   */
  static highlight(text: string): void {
    console.log(colorize(colors.bright, text));
  }

  /**
   * 打印风险标签
   */
  static riskBadge(level: 'high' | 'medium' | 'low'): void {
    const labels = {
      high: colorize(colors.bgRed, '高风险'),
      medium: colorize(colors.bgYellow, '中风险'),
      low: colorize(colors.bgGreen, '低风险'),
    };
    process.stdout.write(labels[level]);
  }

  /**
   * 打印表格头部
   */
  static tableHeader(columns: string[]): void {
    const separator = columns.map(() => '─'.repeat(20)).join('┼');
    console.log(colorize(colors.dim, separator));
    console.log(columns.map(c => colorize(colors.bright, c.padEnd(20))).join(''));
    console.log(colorize(colors.dim, separator));
  }

  /**
   * 打印表格行
   */
  static tableRow(values: (string | number)[]): void {
    console.log(values.map(v => String(v).padEnd(20)).join(''));
  }

  /**
   * 打印表格底部
   */
  static tableFooter(): void {
    console.log(colorize(colors.dim, '─'.repeat(20 * 5)));
  }

  /**
   * 打印键值对
   */
  static kv(key: string, value: string | number): void {
    console.log(`  ${colorize(colors.cyan, key.padEnd(20))} ${value}`);
  }

  /**
   * 打印分隔线
   */
  static divider(): void {
    console.log(colorize(colors.dim, '─'.repeat(60)));
  }

  /**
   * 打印空行
   */
  static newline(): void {
    console.log();
  }

  /**
   * 打印风险分布条形图（Unicode方块）
   */
  static riskBar(high: number, medium: number, low: number, width: number = 40): void {
    const total = high + medium + low;
    if (total === 0) {
      console.log(colorize(colors.dim, '█'.repeat(width)));
      return;
    }

    const highWidth = Math.round((high / total) * width);
    const mediumWidth = Math.round((medium / total) * width);
    const lowWidth = width - highWidth - mediumWidth;

    const bar =
      colorize(colors.red, '█'.repeat(highWidth)) +
      colorize(colors.yellow, '█'.repeat(mediumWidth)) +
      colorize(colors.green, '█'.repeat(lowWidth));

    console.log(bar);
    console.log(colorize(colors.dim, `  高:${high}  中:${medium}  低:${low}  (总计:${total})`));
  }

  /**
   * 打印进度条
   */
  static progressBar(current: number, total: number, width: number = 40): void {
    const filled = Math.round((current / total) * width);
    const empty = width - filled;
    const bar = colorize(colors.green, '█'.repeat(filled)) + colorize(colors.dim, '░'.repeat(empty));
    process.stdout.write(`\r[${bar}] ${current}/${total}`);
    if (current >= total) {
      process.stdout.write('\n');
    }
  }

  /**
   * 打印确认提示
   */
  static confirm(text: string): string {
    return colorize(colors.yellow, `[确认] ${text}`);
  }

  /**
   * 打印选项
   */
  static option(num: number, text: string): void {
    console.log(`  ${colorize(colors.cyan, `[${num}]`)} ${text}`);
  }

  /**
   * 格式化金额
   */
  static formatAmount(amount: number): string {
    return `¥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  /**
   * 打印演练摘要统计
   */
  static printSummary(stats: {
    total: number;
    highRisk: number;
    mediumRisk: number;
    lowRisk: number;
    totalDeductionRisk: number;
  }): void {
    Printer.newline();
    Printer.title('演练摘要');
    Printer.divider();

    Printer.kv('总结算记录', stats.total);
    Printer.kv('高风险案例', stats.highRisk);
    Printer.kv('中风险案例', stats.mediumRisk);
    Printer.kv('低风险/通过', stats.lowRisk);
    Printer.kv('高风险占比', `${stats.total > 0 ? ((stats.highRisk / stats.total) * 100).toFixed(1) : 0}%`);
    Printer.kv('总扣款风险', Printer.formatAmount(stats.totalDeductionRisk));

    Printer.divider();
    Printer.newline();
  }

  /**
   * 打印 Top N 高风险案例
   */
  static printTopRisks(results: Array<{
    recordId: string;
    deptName: string;
    totalAmount: number;
    riskLevel: string;
    deductionScore: number;
    violationCount: number;
    ruleNames?: string[];
  }>, count: number = 5): void {
    Printer.subtitle(`Top ${count} 高风险案例`);
    Printer.tableHeader(['记录ID', '科室', '金额', '风险', '评分', '违规数']);

    const topResults = results.slice(0, count);
    for (const r of topResults) {
      const riskColors = { high: colors.red, medium: colors.yellow, low: colors.green };
      const riskStr = colorize(riskColors[r.riskLevel as keyof typeof riskColors] || colors.white, r.riskLevel.padEnd(4));

      Printer.tableRow([
        r.recordId.substring(0, 16),
        r.deptName.substring(0, 8),
        Printer.formatAmount(r.totalAmount),
        riskStr,
        r.deductionScore.toFixed(2),
        r.violationCount
      ]);
    }

    Printer.tableFooter();
    Printer.newline();
  }

  /**
   * 打印规则列表
   */
  static printRulesList(rules: Array<{
    ruleId: string;
    name: string;
    category: string;
    severity: number;
    deductionRate: number;
    enabled: boolean;
  }>): void {
    Printer.title('医保规则列表');

    if (rules.length === 0) {
      Printer.info('暂无规则，请先加载规则文件');
      return;
    }

    Printer.tableHeader(['规则ID', '名称', '类别', '严重', '扣款率', '状态']);

    for (const rule of rules) {
      const severityStars = '★'.repeat(rule.severity) + '☆'.repeat(5 - rule.severity);
      const statusStr = rule.enabled ? colorize(colors.green, '启用') : colorize(colors.dim, '禁用');

      Printer.tableRow([
        rule.ruleId.substring(0, 12),
        rule.name.substring(0, 12),
        rule.category,
        severityStars,
        `${(rule.deductionRate * 100).toFixed(0)}%`,
        statusStr
      ]);
    }

    Printer.tableFooter();
    Printer.newline();
    Printer.info(`共 ${rules.length} 条规则`);
  }
}

export default Printer;