/**
 * CLI 参数解析器
 * 使用原生 process.argv 解析命令行参数
 */

import Printer from './printer.js';

/**
 * CLI 配置接口
 */
export interface CliArgs {
  input?: string;
  rules?: string;
  output?: string;
  format?: 'html' | 'csv' | 'json';
  exportJson?: boolean;  // 等价于 --format json
  exportPdf?: boolean;  // 导出 PDF 格式报告
  help?: boolean;
  interactive?: boolean;
  scenario?: string;
  listRules?: boolean;
  listScenarios?: boolean;
}

/**
 * 解析命令行参数
 * @param args 原始命令行参数（默认 process.argv.slice(2)）
 * @returns 解析后的 CLI 配置对象
 */
export function parseArgs(args: string[] = process.argv.slice(2)): CliArgs {
  const config: CliArgs = {
    format: 'html',
    interactive: true,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case '--input':
      case '-i':
        config.input = args[++i];
        config.interactive = false;
        break;

      case '--rules':
      case '-r':
        config.rules = args[++i];
        config.interactive = false;
        break;

      case '--output':
      case '-o':
        config.output = args[++i];
        config.interactive = false;
        break;

      case '--format':
      case '-f':
        const format = args[++i]?.toLowerCase();
        if (format === 'html' || format === 'csv' || format === 'json') {
          config.format = format;
        } else {
          Printer.warning(`无效的格式: ${format}，使用默认值 html`);
          config.format = 'html';
        }
        config.interactive = false;
        break;

      case '--scenario':
      case '-s':
        config.scenario = args[++i];
        config.interactive = false;
        break;

      case '--help':
      case '-h':
        config.help = true;
        config.interactive = false;
        break;

      case '--interactive':
      case '-I':
        config.interactive = true;
        break;

      case '--list-rules':
        config.listRules = true;
        config.interactive = false;
        break;

      case '--list-scenarios':
        config.listScenarios = true;
        config.interactive = false;
        break;

      case '--export-json':
        config.exportJson = true;
        config.format = 'json';
        config.interactive = false;
        break;

      case '--export-pdf':
        config.exportPdf = true;
        config.interactive = false;
        break;

      case '--version':
      case '-v':
        console.log('insurance-drill-sandbox v1.0.0');
        process.exit(0);
        break;

      default:
        if (arg.startsWith('-')) {
          Printer.warning(`未知参数: ${arg}，使用 --help 查看可用参数`);
        } else {
          // 位置参数作为输入文件
          if (!config.input) {
            config.input = arg;
            config.interactive = false;
          }
        }
    }
  }

  return config;
}

/**
 * 显示完整帮助信息（中英文）
 */
export function showHelp(): void {
  Printer.title('医保自检演练沙盘 CLI - 帮助信息');
  Printer.newline();

  Printer.subtitle('使用方法');
  Printer.info('  npm run cli                              # 交互模式');
  Printer.info('  npm run cli -- [选项]                    # 命令行模式');
  Printer.info('  node dist/cli/cli.js [选项]              # 直接运行编译后的 CLI');
  Printer.newline();

  Printer.subtitle('命令行选项');
  Printer.kv('--input, -i <文件>', '结算数据文件路径 (CSV/JSON/Excel)');
  Printer.kv('--rules, -r <文件>', '规则配置文件路径 (默认: data/rules/insurance-rules.json)');
  Printer.kv('--output, -o <文件>', '输出报告路径 (默认: output/report.html)');
  Printer.kv('--format, -f <格式>', '输出格式: html, csv, json (默认: html)');
  Printer.kv('--scenario, -s <场景>', '使用预设演练场景 (如 drg-weight-scenario)');
  Printer.kv('--export-json', '导出 JSON 格式报告 (等价于 -f json)');
  Printer.kv('--export-pdf', '导出 PDF 格式报告 (需安装 html-pdf-node)');
  Printer.kv('--list-rules', '列出所有已加载的规则');
  Printer.kv('--list-scenarios', '列出所有可用的预设场景');
  Printer.kv('--help, -h', '显示帮助信息');
  Printer.kv('--version, -v', '显示版本信息');
  Printer.newline();

  Printer.subtitle('示例');
  Printer.info('  # 交互模式');
  Printer.info('  npm run cli');
  Printer.newline();
  Printer.info('  # 命令行模式（指定数据文件和规则）');
  Printer.info('  npm run cli -- -i data/sample/sample-settlements.csv -r data/rules/insurance-rules.json');
  Printer.newline();
  Printer.info('  # 指定输出格式和路径');
  Printer.info('  npm run cli -- -i data/sample.csv -r data/rules.json -o output/report.html -f html');
  Printer.newline();
  Printer.info('  # 导出 CSV 格式');
  Printer.info('  npm run cli -- -i data/sample.csv -r data/rules.json -o output/report.csv -f csv');
  Printer.newline();
  Printer.info('  # 使用预设场景');
  Printer.info('  npm run cli -- -s drg-weight-scenario -i data/sample.csv');
  Printer.newline();
  Printer.info('  # 列出规则和场景');
  Printer.info('  npm run cli -- --list-rules');
  Printer.info('  npm run cli -- --list-scenarios');
  Printer.newline();

  Printer.subtitle('支持的文件格式');
  Printer.info('  结算数据: .csv, .json, .xlsx, .xls');
  Printer.info('  规则配置: .json, .yaml, .yml');
  Printer.newline();

  Printer.subtitle('配置文件');
  Printer.info('  CLI 会自动保存用户偏好到 ~/.insurance-drill-config.json');
  Printer.info('  可用 config-manager 类的 loadConfig/saveConfig 方法管理');
  Printer.newline();

  Printer.subtitle('返回码');
  Printer.kv('0', '成功执行');
  Printer.kv('1', '执行失败（数据加载错误、规则错误等）');
  Printer.kv('2', '无效的命令行参数');
  Printer.newline();
}

/**
 * 验证 CLI 参数是否有效
 * @param config 解析后的 CLI 配置
 * @returns 验证结果和错误信息
 */
export function validateArgs(config: CliArgs): { valid: boolean; error?: string } {
  // 帮助模式直接通过
  if (config.help) {
    return { valid: true };
  }

  // 列出规则模式不需要其他参数
  if (config.listRules) {
    return { valid: true };
  }

  // 列出场景模式不需要其他参数
  if (config.listScenarios) {
    return { valid: true };
  }

  // 非交互模式需要 input 和 rules
  if (!config.interactive) {
    if (!config.input) {
      return { valid: false, error: '缺少 --input 参数' };
    }
    if (!config.rules) {
      // 使用默认值，不算错误
    }
  }

  // 验证格式
  if (config.format && !['html', 'csv', 'json'].includes(config.format)) {
    return { valid: false, error: `无效的格式: ${config.format}，支持 html, csv, json` };
  }

  return { valid: true };
}

export default { parseArgs, showHelp, validateArgs };
