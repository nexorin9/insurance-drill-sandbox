/**
 * PDF 报告生成器 - 将 HTML 报告导出为 PDF
 * 使用 html-pdf-node 实现，如依赖未安装则提供友好提示
 */

import { existsSync } from 'fs';
import { join } from 'path';

export interface PdfGeneratorOptions {
  printBackground?: boolean;
  format?: 'A4' | 'Letter' | 'Legal';
  margin?: {
    top?: string;
    right?: string;
    bottom?: string;
    left?: string;
  };
}

const DEFAULT_OPTIONS: PdfGeneratorOptions = {
  printBackground: true,
  format: 'A4',
  margin: {
    top: '10mm',
    right: '10mm',
    bottom: '10mm',
    left: '10mm',
  },
};

/**
 * PDF 生成器类
 */
export class PdfGenerator {
  private options: PdfGeneratorOptions;

  constructor(options: PdfGeneratorOptions = DEFAULT_OPTIONS) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
  }

  /**
   * 检查 html-pdf-node 是否可用
   */
  isAvailable(): boolean {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('html-pdf-node');
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 将 HTML 文件转换为 PDF
   * @param htmlPath HTML 文件路径
   * @param outputPath PDF 输出路径
   * @returns 生成的 PDF 文件路径
   */
  async generatePdf(htmlPath: string, outputPath: string): Promise<string> {
    // 检查 html-pdf-node 是否安装
    if (!this.isAvailable()) {
      throw new PdfNotInstalledError(
        'PDF 导出功能需要安装 html-pdf-node 依赖。\n' +
        '请运行: npm install html-pdf-node --save-optional\n' +
        '或访问: https://www.npmjs.com/package/html-pdf-node'
      );
    }

    // 检查 HTML 文件是否存在
    if (!existsSync(htmlPath)) {
      throw new PdfGenerationError(`HTML 文件不存在: ${htmlPath}`);
    }

    // 检查输出目录是否存在
    const outputDir = join(outputPath, '..');
    const { mkdir } = await import('fs/promises');
    await mkdir(outputDir, { recursive: true });

    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const htmlPdfNode = require('html-pdf-node') as {
        generatePdf: (file: object, options?: object) => Promise<Buffer>;
      };

      const file = { content: await this.readFile(htmlPath) };
      const options = {
        path: outputPath,
        format: this.options.format,
        printBackground: this.options.printBackground,
        margin: this.options.margin,
      };

      await htmlPdfNode.generatePdf(file, options);
      return outputPath;
    } catch (error) {
      throw new PdfGenerationError(
        `PDF 生成失败: ${error instanceof Error ? error.message : error}`
      );
    }
  }

  /**
   * 直接从 HTML 字符串生成 PDF
   * @param html HTML 内容字符串
   * @param outputPath PDF 输出路径
   * @returns 生成的 PDF 文件路径
   */
  async generatePdfFromHtml(html: string, outputPath: string): Promise<string> {
    if (!this.isAvailable()) {
      throw new PdfNotInstalledError(
        'PDF 导出功能需要安装 html-pdf-node 依赖。\n' +
        '请运行: npm install html-pdf-node --save-optional\n' +
        '或访问: https://www.npmjs.com/package/html-pdf-node'
      );
    }

    const outputDir = join(outputPath, '..');
    const { mkdir } = await import('fs/promises');
    await mkdir(outputDir, { recursive: true });

    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const htmlPdfNode = require('html-pdf-node') as {
        generatePdf: (file: object, options?: object) => Promise<Buffer>;
      };

      const file = { content: html };
      const options = {
        path: outputPath,
        format: this.options.format,
        printBackground: this.options.printBackground,
        margin: this.options.margin,
      };

      await htmlPdfNode.generatePdf(file, options);
      return outputPath;
    } catch (error) {
      throw new PdfGenerationError(
        `PDF 生成失败: ${error instanceof Error ? error.message : error}`
      );
    }
  }

  /**
   * 读取文件内容
   */
  private async readFile(filePath: string): Promise<string> {
    const { readFile } = await import('fs/promises');
    return readFile(filePath, 'utf-8');
  }
}

/**
 * PDF 功能未安装错误
 */
export class PdfNotInstalledError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PdfNotInstalledError';
  }
}

/**
 * PDF 生成错误
 */
export class PdfGenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PdfGenerationError';
  }
}

export default PdfGenerator;