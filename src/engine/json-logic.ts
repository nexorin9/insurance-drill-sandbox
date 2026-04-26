/**
 * json-logic 规则引擎核心实现
 * 支持标准 json-logic 操作符
 */

import type { VarResolver } from '../types/rule.types.js';

export interface JsonLogicOptions {
  varResolver?: VarResolver;
  maxRecursionDepth?: number;
  strictMode?: boolean;
}

const DEFAULT_MAX_DEPTH = 10;

/**
 * 解析变量路径，支持点号分隔
 * 例如: "billingItems.total" -> { billingItems: { total: value } }
 * 支持 this 关键字引用当前数组项
 * 规则：简单变量名（如 'amount'）先查 data.amount，若不存在则查 data.this.amount
 */
export function resolveVarPath(varName: string, data: Record<string, any>): any {
  // 处理 this 关键字
  if (varName === 'this') {
    return data['this'];
  }
  if (varName.startsWith('this.')) {
    const rest = varName.slice(5);
    const item = data['this'];
    if (typeof item === 'object' && item !== null) {
      return (item as Record<string, any>)[rest];
    }
    return undefined;
  }

  const parts = varName.split('.');
  let current: any = data;

  // 特殊处理：对于简单变量名（无点号），先直接查找
  if (parts.length === 1 && !parts[0].includes('[')) {
    // 直接在 data 上查找
    const directValue = data[varName];
    if (directValue !== undefined) {
      return directValue;
    }
    // 若不存在且 data 有 this，则在 this 上查找
    if (data['this'] !== undefined) {
      const item = data['this'];
      if (typeof item === 'object' && item !== null) {
        return (item as Record<string, any>)[varName];
      }
    }
    return undefined;
  }

  for (const part of parts) {
    if (current === null || current === undefined) {
      return undefined;
    }
    // 处理数组索引访问，如 items.0 或 items[0]
    const arrayMatch = part.match(/^(\w+)\[(\d+)\]$/);
    if (arrayMatch) {
      const [, key, index] = arrayMatch;
      current = current[key];
      if (Array.isArray(current)) {
        current = current[parseInt(index, 10)];
      } else {
        return undefined;
      }
    } else {
      current = current[part];
    }
  }

  return current;
}

/**
 * 检查值是否为布尔假值
 */
function isFalsy(value: any): boolean {
  return value === null || value === undefined || value === false || value === '' ||
    (typeof value === 'number' && isNaN(value));
}

/**
 * json-logic 条件评估器
 */
export class JsonLogic {
  private varResolver: VarResolver;
  private maxRecursionDepth: number;
  private strictMode: boolean;

  constructor(options: JsonLogicOptions = {}) {
    this.varResolver = options.varResolver ?? resolveVarPath;
    this.maxRecursionDepth = options.maxRecursionDepth ?? DEFAULT_MAX_DEPTH;
    this.strictMode = options.strictMode ?? false;
  }

  /**
   * 评估 json-logic 条件表达式
   * @param condition json-logic 条件对象
   * @param data 上下文数据对象
   * @returns 评估结果
   */
  evaluate(condition: any, data: Record<string, any>): any {
    if (condition === null || condition === undefined) {
      return true;
    }

    // 如果是原始值，直接返回
    if (typeof condition !== 'object') {
      return condition;
    }

    // 数组作为数据值返回，不作为条件处理
    if (Array.isArray(condition)) {
      return condition;
    }

    // 空对象视为 true
    if (Object.keys(condition).length === 0) {
      return true;
    }

    // 获取操作符
    const op = Object.keys(condition)[0];
    const operands = condition[op];

    // 处理一元操作符（无操作数）
    if (operands === undefined) {
      return op === '!' ? false : true;
    }

    return this.evaluateOp(op, operands, data);
  }

  /**
   * 根据操作符分发评估
   */
  private evaluateOp(op: string, operands: any, data: Record<string, any>): any {
    switch (op) {
      // ========== 变量访问 ==========
      case 'var': {
        return this.evalVar(operands, data);
      }

      // ========== 比较运算 ==========
      case '==': {
        const [a, b] = this.evalOperands(operands, data);
        return this.equals(a, b);
      }

      case '!=': {
        const [a, b] = this.evalOperands(operands, data);
        return !this.equals(a, b);
      }

      case '>': {
        const [a, b] = this.evalOperands(operands, data);
        if (typeof a !== 'number' || typeof b !== 'number') return false;
        return a > b;
      }

      case '>=': {
        const [a, b] = this.evalOperands(operands, data);
        if (typeof a !== 'number' || typeof b !== 'number') return false;
        return a >= b;
      }

      case '<': {
        const [a, b] = this.evalOperands(operands, data);
        if (typeof a !== 'number' || typeof b !== 'number') return false;
        return a < b;
      }

      case '<=': {
        const [a, b] = this.evalOperands(operands, data);
        if (typeof a !== 'number' || typeof b !== 'number') return false;
        return a <= b;
      }

      // ========== 逻辑运算 ==========
      case '!': {
        const value = this.evaluate(operands, data);
        return !value;
      }

      case 'and': {
        if (!Array.isArray(operands)) return false;
        for (let i = 0; i < operands.length - 1; i++) {
          const result = this.evaluate(operands[i], data);
          if (isFalsy(result)) {
            return result;
          }
        }
        return this.evaluate(operands[operands.length - 1], data);
      }

      case 'or': {
        if (!Array.isArray(operands)) return false;
        for (const operand of operands) {
          const result = this.evaluate(operand, data);
          if (!isFalsy(result)) {
            return result;
          }
        }
        return operands.length > 0 ? this.evaluate(operands[operands.length - 1], data) : false;
      }

      // ========== 集合运算 ==========
      case 'in': {
        if (!Array.isArray(operands) || operands.length !== 2) return false;
        const [needle, haystack] = this.evalOperands(operands, data);
        if (Array.isArray(haystack)) {
          // 如果 needle 是数组，检查是否有任意元素在 haystack 中
          if (Array.isArray(needle)) {
            return needle.some(item => haystack.includes(item));
          }
          return haystack.includes(needle);
        }
        if (typeof haystack === 'string' && typeof needle === 'string') {
          return haystack.includes(needle);
        }
        return false;
      }

      case 'nin': {
        return !this.evaluate({ in: operands }, data);
      }

      // ========== 算术运算 ==========
      case '+': {
        if (!Array.isArray(operands)) {
          const num = Number(operands);
          return isNaN(num) ? 0 : num;
        }
        const nums = operands.map((op: any) => {
          const val = this.evaluate(op, data);
          const num = typeof val === 'number' ? val : Number(val);
          return isNaN(num) ? 0 : num;
        });
        return nums.reduce((a: number, b: number) => a + b, 0);
      }

      case '-': {
        if (!Array.isArray(operands)) {
          const num = Number(operands);
          return isNaN(num) ? 0 : -num;
        }
        if (operands.length === 1) {
          const val = this.evaluate(operands[0], data);
          return -(typeof val === 'number' ? val : Number(val));
        }
        const [a, b] = this.evalOperands(operands, data);
        const numA = typeof a === 'number' ? a : Number(a);
        const numB = typeof b === 'number' ? b : Number(b);
        return isNaN(numA) || isNaN(numB) ? 0 : numA - numB;
      }

      case '*': {
        if (!Array.isArray(operands)) {
          const num = Number(operands);
          return isNaN(num) ? 1 : num;
        }
        const nums = operands.map((op: any) => {
          const val = this.evaluate(op, data);
          const num = typeof val === 'number' ? val : Number(val);
          return isNaN(num) ? 0 : num;
        });
        return nums.reduce((a: number, b: number) => a * b, 1);
      }

      case '/': {
        if (!Array.isArray(operands) || operands.length < 2) return 0;
        const [a, b] = this.evalOperands(operands, data);
        const numA = typeof a === 'number' ? a : Number(a);
        const numB = typeof b === 'number' ? b : Number(b);
        if (numB === 0) return 0;
        return isNaN(numA) || isNaN(numB) ? 0 : numA / numB;
      }

      case '%': {
        if (!Array.isArray(operands) || operands.length < 2) return 0;
        const [a, b] = this.evalOperands(operands, data);
        const numA = typeof a === 'number' ? a : Number(a);
        const numB = typeof b === 'number' ? b : Number(b);
        if (numB === 0) return 0;
        return isNaN(numA) || isNaN(numB) ? 0 : numA % numB;
      }

      // ========== 条件运算 ==========
      case 'if': {
        if (!Array.isArray(operands)) return false;
        // if (cond, then, else, ...)
        for (let i = 0; i < operands.length - 1; i += 2) {
          const condResult = this.evaluate(operands[i], data);
          if (!isFalsy(condResult)) {
            return this.evaluate(operands[i + 1], data);
          }
        }
        // 如果是奇数个操作数，最后一个是 else
        if (operands.length % 2 === 1) {
          return this.evaluate(operands[operands.length - 1], data);
        }
        return null;
      }

      // ========== 数组运算 ==========
      case 'filter': {
        if (!Array.isArray(operands) || operands.length !== 2) return [];
        const array = this.evaluate(operands[0], data);
        if (!Array.isArray(array)) return [];
        const cond = operands[1];
        return array.filter((item: any) => this.evaluateWithDepth(cond, { ...data, this: item }, 1));
      }

      case 'map': {
        if (!Array.isArray(operands) || operands.length !== 2) return [];
        const array = this.evaluate(operands[0], data);
        if (!Array.isArray(array)) return [];
        const mapper = operands[1];
        return array.map((item: any) => this.evaluateWithDepth(mapper, { ...data, this: item }, 1));
      }

      case 'reduce': {
        if (!Array.isArray(operands) || operands.length !== 3) return null;
        const array = this.evaluate(operands[0], data);
        if (!Array.isArray(array)) return null;
        const operation = operands[1];
        const initial = this.evaluate(operands[2], data);
        return array.reduce((acc: any, item: any, index: number) => {
          return this.evaluateWithDepth(operation, { ...data, this: item, acc, index }, 1);
        }, initial);
      }

      case 'all': {
        if (!Array.isArray(operands) || operands.length !== 2) return false;
        const array = this.evaluate(operands[0], data);
        if (!Array.isArray(array) || array.length === 0) return false;
        const cond = operands[1];
        return array.every((item: any) => this.evaluateWithDepth(cond, { ...data, this: item }, 1));
      }

      case 'none': {
        if (!Array.isArray(operands) || operands.length !== 2) return true;
        const array = this.evaluate(operands[0], data);
        if (!Array.isArray(array) || array.length === 0) return true;
        const cond = operands[1];
        return !array.some((item: any) => this.evaluateWithDepth(cond, { ...data, this: item }, 1));
      }

      case 'some': {
        if (!Array.isArray(operands) || operands.length !== 2) return false;
        const array = this.evaluate(operands[0], data);
        if (!Array.isArray(array) || array.length === 0) return false;
        const cond = operands[1];
        return array.some((item: any) => this.evaluateWithDepth(cond, { ...data, this: item }, 1));
      }

      // ========== 字符串运算 ==========
      case 'cat': {
        if (!Array.isArray(operands)) return '';
        return operands.map((op: any) => String(this.evaluate(op, data))).join('');
      }

      case 'substr': {
        if (!Array.isArray(operands)) return '';
        const [str, start, length] = this.evalOperands(operands, data);
        const strVal = String(str);
        const startVal = Number(start);
        if (isNaN(startVal)) return strVal;
        if (length !== undefined) {
          return strVal.substr(startVal, Number(length));
        }
        return strVal.substr(startVal);
      }

      // ========== 其他 ==========
      case 'merge': {
        if (!Array.isArray(operands)) return [];
        const result: any[] = [];
        for (const op of operands) {
          const val = this.evaluate(op, data);
          if (Array.isArray(val)) {
            result.push(...val);
          } else {
            result.push(val);
          }
        }
        return result;
      }

      // 未知操作符
      default:
        if (this.strictMode) {
          throw new Error(`未知的 json-logic 操作符: ${op}`);
        }
        return false;
    }
  }

  /**
   * 带深度限制的评估（用于数组操作）
   */
  private evaluateWithDepth(condition: any, data: Record<string, any>, depth: number): any {
    if (depth > this.maxRecursionDepth) {
      if (this.strictMode) {
        throw new Error('超过最大递归深度');
      }
      return false;
    }
    return this.evaluate(condition, data);
  }

  /**
   * 获取操作数（评估后）
   */
  private evalOperands(operands: any, data: Record<string, any>): any[] {
    if (Array.isArray(operands)) {
      return operands.map((op: any) => this.evaluate(op, data));
    }
    return [this.evaluate(operands, data), null];
  }

  /**
   * 评估 var 操作符
   */
  private evalVar(operands: any, data: Record<string, any>): any {
    if (typeof operands === 'string') {
      const value = this.varResolver(operands, data);
      return value !== undefined ? value : null;
    }
    if (Array.isArray(operands) && operands.length >= 1) {
      const varName = operands[0];
      const varPath = operands[1];
      const defaultValue = operands[2] ?? null;
      const value = this.varResolver(varName, data);
      if (varPath !== undefined && varPath !== null) {
        return value !== undefined && value !== null ? this.evaluate(varPath, value) : defaultValue;
      }
      return value !== undefined ? value : defaultValue;
    }
    return null;
  }

  /**
   * 值相等比较（宽松比较）
   */
  private equals(a: any, b: any): boolean {
    // 处理 null 和 undefined
    if (a === null && b === null) return true;
    if (a === null || b === null) return false;

    // 处理数字字符串
    if (typeof a === 'string' && typeof b === 'string') {
      const numA = Number(a);
      const numB = Number(b);
      if (!isNaN(numA) && !isNaN(numB)) {
        return numA === numB;
      }
    }

    // 类型转换后的比较
    const strA = String(a).toLowerCase().trim();
    const strB = String(b).toLowerCase().trim();

    // 布尔值处理
    if (strA === 'true' && strB === 'true') return true;
    if (strA === 'false' && strB === 'false') return true;

    return strA === strB;
  }
}

// 默认实例
export const defaultJsonLogic = new JsonLogic();

/**
 * 评估条件表达式
 */
export function evaluateCondition(condition: object, data: Record<string, any>, options?: JsonLogicOptions): boolean {
  const engine = new JsonLogic(options);
  const result = engine.evaluate(condition, data);
  return Boolean(result);
}