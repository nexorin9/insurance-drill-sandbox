/**
 * json-logic 引擎测试
 */

import { describe, test, expect } from '@jest/globals';
import { JsonLogic, evaluateCondition } from '../../src/engine/json-logic.js';

describe('JsonLogic', () => {
  let engine: JsonLogic;

  beforeEach(() => {
    engine = new JsonLogic();
  });

  describe('比较运算', () => {
    test('== - 相等比较', () => {
      expect(engine.evaluate({ '==': [{ var: 'amount' }, 100] }, { amount: 100 })).toBe(true);
      expect(engine.evaluate({ '==': [{ var: 'amount' }, 100] }, { amount: 200 })).toBe(false);
    });

    test('!= - 不等比较', () => {
      expect(engine.evaluate({ '!=': [{ var: 'amount' }, 100] }, { amount: 200 })).toBe(true);
      expect(engine.evaluate({ '!=': [{ var: 'amount' }, 100] }, { amount: 100 })).toBe(false);
    });

    test('> - 大于', () => {
      expect(engine.evaluate({ '>': [{ var: 'amount' }, 100] }, { amount: 150 })).toBe(true);
      expect(engine.evaluate({ '>': [{ var: 'amount' }, 100] }, { amount: 100 })).toBe(false);
      expect(engine.evaluate({ '>': [{ var: 'amount' }, 100] }, { amount: 50 })).toBe(false);
    });

    test('>= - 大于等于', () => {
      expect(engine.evaluate({ '>=': [{ var: 'amount' }, 100] }, { amount: 150 })).toBe(true);
      expect(engine.evaluate({ '>=': [{ var: 'amount' }, 100] }, { amount: 100 })).toBe(true);
      expect(engine.evaluate({ '>=': [{ var: 'amount' }, 100] }, { amount: 50 })).toBe(false);
    });

    test('< - 小于', () => {
      expect(engine.evaluate({ '<': [{ var: 'amount' }, 100] }, { amount: 50 })).toBe(true);
      expect(engine.evaluate({ '<': [{ var: 'amount' }, 100] }, { amount: 100 })).toBe(false);
    });

    test('<= - 小于等于', () => {
      expect(engine.evaluate({ '<=': [{ var: 'amount' }, 100] }, { amount: 50 })).toBe(true);
      expect(engine.evaluate({ '<=': [{ var: 'amount' }, 100] }, { amount: 100 })).toBe(true);
    });
  });

  describe('逻辑运算', () => {
    test('! - 逻辑非', () => {
      expect(engine.evaluate({ '!': { var: 'active' } }, { active: false })).toBe(true);
      expect(engine.evaluate({ '!': { var: 'active' } }, { active: true })).toBe(false);
    });

    test('and - 逻辑与', () => {
      expect(engine.evaluate({ and: [{ '>': [{ var: 'amount' }, 0] }, { '<': [{ var: 'amount' }, 1000] }] }, { amount: 500 })).toBe(true);
      expect(engine.evaluate({ and: [{ '>': [{ var: 'amount' }, 0] }, { '<': [{ var: 'amount' }, 1000] }] }, { amount: -1 })).toBe(false);
    });

    test('or - 逻辑或', () => {
      expect(engine.evaluate({ or: [{ '==': [{ var: 'type' }, 'A'] }, { '==': [{ var: 'type' }, 'B'] }] }, { type: 'A' })).toBe(true);
      expect(engine.evaluate({ or: [{ '==': [{ var: 'type' }, 'A'] }, { '==': [{ var: 'type' }, 'B'] }] }, { type: 'C' })).toBe(false);
    });
  });

  describe('集合运算', () => {
    test('in - 包含', () => {
      expect(engine.evaluate({ in: [{ var: 'status' }, ['active', 'pending']] }, { status: 'active' })).toBe(true);
      expect(engine.evaluate({ in: [{ var: 'status' }, ['active', 'pending']] }, { status: 'completed' })).toBe(false);
      expect(engine.evaluate({ in: [{ var: 'name' }, 'John Doe'] }, { name: 'John' })).toBe(true);
    });

    test('nin - 不包含', () => {
      expect(engine.evaluate({ nin: [{ var: 'status' }, ['active', 'pending']] }, { status: 'completed' })).toBe(true);
      expect(engine.evaluate({ nin: [{ var: 'status' }, ['active', 'pending']] }, { status: 'active' })).toBe(false);
    });
  });

  describe('算术运算', () => {
    test('+ - 加法', () => {
      expect(engine.evaluate({ '+': [{ var: 'a' }, { var: 'b' }] }, { a: 10, b: 20 })).toBe(30);
      expect(engine.evaluate({ '+': [1, 2, 3] }, {})).toBe(6);
    });

    test('- - 减法', () => {
      expect(engine.evaluate({ '-': [{ var: 'a' }, { var: 'b' }] }, { a: 10, b: 3 })).toBe(7);
      expect(engine.evaluate({ '-': [{ var: 'value' }] }, { value: 5 })).toBe(-5);
    });

    test('* - 乘法', () => {
      expect(engine.evaluate({ '*': [{ var: 'price' }, { var: 'quantity' }] }, { price: 10, quantity: 3 })).toBe(30);
      expect(engine.evaluate({ '*': [2, 3, 4] }, {})).toBe(24);
    });

    test('/ - 除法', () => {
      expect(engine.evaluate({ '/': [{ var: 'total' }, { var: 'count' }] }, { total: 100, count: 4 })).toBe(25);
      expect(engine.evaluate({ '/': [{ var: 'total' }, 0] }, { total: 100 })).toBe(0); // 除以0返回0
    });

    test('% - 取模', () => {
      expect(engine.evaluate({ '%': [{ var: 'value' }, 3] }, { value: 10 })).toBe(1);
      expect(engine.evaluate({ '%': [10, 3] }, {})).toBe(1);
    });
  });

  describe('变量访问', () => {
    test('var - 基本变量', () => {
      expect(engine.evaluate({ var: 'name' }, { name: '张三' })).toBe('张三');
      expect(engine.evaluate({ var: 'name' }, {})).toBe(null);
    });

    test('var - 带默认值', () => {
      expect(engine.evaluate({ var: ['name', null, '默认名称'] }, {})).toBe('默认名称');
      expect(engine.evaluate({ var: ['name', null, '默认名称'] }, { name: '李四' })).toBe('李四');
    });

    test('var - 嵌套路径', () => {
      expect(engine.evaluate({ var: 'user.address.city' }, { user: { address: { city: '北京' } } })).toBe('北京');
      expect(engine.evaluate({ var: 'items.0.name' }, { items: [{ name: '第一项' }] })).toBe('第一项');
    });

    test('var - 数组索引', () => {
      expect(engine.evaluate({ var: 'items[0]' }, { items: ['a', 'b', 'c'] })).toBe('a');
      expect(engine.evaluate({ var: 'items[1]' }, { items: ['a', 'b', 'c'] })).toBe('b');
    });
  });

  describe('条件运算', () => {
    test('if - 基本条件', () => {
      expect(engine.evaluate({ if: [{ '>': [{ var: 'score' }, 60] }, '及格', '不及格'] }, { score: 80 })).toBe('及格');
      expect(engine.evaluate({ if: [{ '>': [{ var: 'score' }, 60] }, '及格', '不及格'] }, { score: 50 })).toBe('不及格');
    });

    test('if - 多条件', () => {
      const condition = {
        if: [
          { '<': [{ var: 'score' }, 60] }, '不及格',
          { '<': [{ var: 'score' }, 80] }, '及格',
          '优秀'
        ]
      };
      expect(engine.evaluate(condition, { score: 55 })).toBe('不及格');
      expect(engine.evaluate(condition, { score: 70 })).toBe('及格');
      expect(engine.evaluate(condition, { score: 90 })).toBe('优秀');
    });
  });

  describe('数组运算', () => {
    test('filter - 过滤', () => {
      const data = {
        items: [
          { code: 'A', amount: 100 },
          { code: 'B', amount: 200 },
          { code: 'C', amount: 150 }
        ]
      };
      const condition = {
        filter: [
          { var: 'items' },
          { '>': [{ var: 'amount' }, 120] }
        ]
      };
      const result = engine.evaluate(condition, data) as any[];
      expect(result).toHaveLength(2);
      expect(result[0].code).toBe('B');
      expect(result[1].code).toBe('C');
    });

    test('map - 映射', () => {
      const data = { items: [1, 2, 3, 4] };
      const condition = {
        map: [
          { var: 'items' },
          { '*': [{ var: 'this' }, 2] }
        ]
      };
      expect(engine.evaluate(condition, data)).toEqual([2, 4, 6, 8]);
    });

    test('all - 全匹配', () => {
      expect(engine.evaluate({ all: [{ var: 'items' }, { '>': [{ var: 'this' }, 0] }] }, { items: [1, 2, 3] })).toBe(true);
      expect(engine.evaluate({ all: [{ var: 'items' }, { '>': [{ var: 'this' }, 0] }] }, { items: [1, -1, 3] })).toBe(false);
    });

    test('none - 全不匹配', () => {
      expect(engine.evaluate({ none: [{ var: 'items' }, { '<': [{ var: 'this' }, 0] }] }, { items: [1, 2, 3] })).toBe(true);
      expect(engine.evaluate({ none: [{ var: 'items' }, { '<': [{ var: 'this' }, 0] }] }, { items: [1, -1, 3] })).toBe(false);
    });

    test('some - 部分匹配', () => {
      expect(engine.evaluate({ some: [{ var: 'items' }, { '<': [{ var: 'this' }, 0] }] }, { items: [1, -1, 3] })).toBe(true);
      expect(engine.evaluate({ some: [{ var: 'items' }, { '<': [{ var: 'this' }, 0] }] }, { items: [1, 2, 3] })).toBe(false);
    });
  });

  describe('边界情况', () => {
    test('空条件', () => {
      expect(engine.evaluate({}, { value: 100 })).toBe(true);
      expect(engine.evaluate(null, { value: 100 })).toBe(true);
    });

    test('原始值作为条件', () => {
      expect(engine.evaluate(100, {})).toBe(100);
      expect(engine.evaluate('test', {})).toBe('test');
      expect(engine.evaluate(true, {})).toBe(true);
    });

    test('缺失变量', () => {
      expect(engine.evaluate({ '==': [{ var: 'missing' }, 100] }, {})).toBe(false);
      expect(engine.evaluate({ var: 'missing' }, {})).toBe(null);
    });

    test('字符串与数字比较', () => {
      expect(engine.evaluate({ '==': [{ var: 'value' }, 100] }, { value: '100' })).toBe(true);
    });
  });

  describe('综合场景', () => {
    test('DRG权重超限规则', () => {
      // DRG权重 > 2 且总金额 > 10000
      const condition = {
        and: [
          { '>': [{ var: 'drgWeight' }, 2] },
          { '>': [{ var: 'totalAmount' }, 10000] }
        ]
      };

      expect(engine.evaluate(condition, { drgWeight: 3, totalAmount: 15000 })).toBe(true);
      expect(engine.evaluate(condition, { drgWeight: 3, totalAmount: 8000 })).toBe(false);
      expect(engine.evaluate(condition, { drgWeight: 1.5, totalAmount: 15000 })).toBe(false);
    });

    test('手术操作与诊断不匹配', () => {
      // 心脏手术但无心脏病诊断
      const condition = {
        and: [
          { in: [{ var: 'surgeryCode' }, ['30.1', '30.2', '30.3']] },
          { nin: [{ var: 'diagnosisCodes' }, ['I10', 'I20', 'I21', 'I25']] }
        ]
      };

      const record1 = {
        surgeryCode: '30.1',
        diagnosisCodes: ['J18.9']
      };
      expect(engine.evaluate(condition, record1)).toBe(true);

      const record2 = {
        surgeryCode: '30.1',
        diagnosisCodes: ['I10', 'J18.9']
      };
      expect(engine.evaluate(condition, record2)).toBe(false);
    });

    test('药品使用超指南范围', () => {
      // 抗菌药物使用天数超过7天
      const condition = {
        and: [
          { '==': [{ var: 'drugCategory' }, '抗生素'] },
          { '>': [{ var: 'usageDays' }, 7] }
        ]
      };

      expect(engine.evaluate(condition, { drugCategory: '抗生素', usageDays: 10 })).toBe(true);
      expect(engine.evaluate(condition, { drugCategory: '抗生素', usageDays: 5 })).toBe(false);
    });

    test('计费数量与医嘱不一致', () => {
      // 计费数量 > 医嘱数量 * 1.2（允许20%误差）
      const condition = {
        '>': [
          { var: 'billingQuantity' },
          { '*': [{ var: 'orderQuantity' }, 1.2] }
        ]
      };

      expect(engine.evaluate(condition, { billingQuantity: 13, orderQuantity: 10 })).toBe(true);
      expect(engine.evaluate(condition, { billingQuantity: 12, orderQuantity: 10 })).toBe(false);
    });
  });
});

describe('evaluateCondition 快捷函数', () => {
  test('返回布尔值', () => {
    expect(evaluateCondition({ '>': [{ var: 'amount' }, 100] }, { amount: 150 })).toBe(true);
    expect(evaluateCondition({ '>': [{ var: 'amount' }, 100] }, { amount: 50 })).toBe(false);
  });
});