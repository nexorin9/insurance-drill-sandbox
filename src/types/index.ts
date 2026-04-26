/**
 * 医保自检演练沙盘 - 核心类型定义
 */

// 结算记录（输入数据）
export interface BillingItem {
  code: string;       // 项目编码
  name: string;       // 项目名称
  quantity: number;   // 数量
  price: number;      // 单价
  amount: number;     // 金额
  category: string;   // 类别：药品/检查/手术/材料/服务
}

export interface SettlementRecord {
  recordId: string;           // 结算记录ID（唯一标识）
  patientId: string;          // 患者ID
  deptCode: string;           // 科室编码
  deptName: string;           // 科室名称
  diagnosisCodes: string[];   // 诊断编码列表（ICD-10）
  surgeryCode?: string;       // 手术编码（ICD-9-CM-3）
  surgeryName?: string;       // 手术名称
  billingItems: BillingItem[]; // 计费项目明细
  totalAmount: number;        // 总金额
  settlementDate: string;      // 结算日期 YYYY-MM-DD
  drgCode?: string;           // DRG分组编码
  drgName?: string;           // DRG分组名称
}

// 医保审核规则（配置数据）
export interface RuleCondition {
  // json-logic 格式的条件表达式
  [key: string]: any;
}

export interface MedicalInsuranceRule {
  ruleId: string;           // 规则ID
  name: string;             // 规则名称
  category: 'drg' | 'diagnosis' | 'medication' | 'billing' | 'surgery' | 'material' | 'other';
  description: string;      // 规则描述
  condition: RuleCondition; // json-logic 格式的条件
  deductionRate: number;    // 扣款比例 [0, 1]
  severity: number;         // 严重程度 [1, 5]
  recommendation: string;   // 整改建议
  enabled: boolean;         // 是否启用
}

// 规则违规（引擎输出）
export interface RuleViolation {
  ruleId: string;           // 触发的规则ID
  ruleName: string;         // 规则名称
  recordId: string;         // 关联的结算记录ID
  severity: number;         // 严重程度
  deductionRate: number;   // 扣款比例
  deductionAmount: number; // 预估扣款金额
  details: string;         // 违规详情
  evidence: {              // 证据数据
    field: string;
    expected: string;
    actual: string;
  }[];
  recommendation: string;   // 整改建议
}

// 演练结果（单条记录）
export interface DrillResult {
  recordId: string;              // 结算记录ID
  patientId: string;            // 患者ID
  deptCode: string;             // 科室编码
  deptName: string;             // 科室名称
  totalAmount: number;          // 总金额
  violationCount: number;       // 违规数量
  deductionScore: number;       // 扣分（风险评分）
  riskLevel: 'high' | 'medium' | 'low'; // 风险等级
  triggeredRules: RuleViolation[]; // 触发的规则列表
  recommendations: string[];    // 整改建议列表
  drgCode?: string;             // DRG编码
  drgName?: string;             // DRG名称
}

// 科室风险汇总
export interface DeptSummary {
  deptCode: string;
  deptName: string;
  totalRecords: number;        // 总记录数
  highRiskCount: number;      // 高风险记录数
  mediumRiskCount: number;    // 中风险记录数
  lowRiskCount: number;       // 低风险记录数
  totalDeductionRisk: number;  // 总扣款风险
  topViolationTypes: { ruleName: string; count: number }[]; // Top违规类型
}

// 演练报告（汇总）
export interface DrillReport {
  generatedAt: string;                    // 生成时间 ISO格式
  dataFile: string;                       // 数据文件名
  rulesFile: string;                      // 规则文件名
  totalRecords: number;                    // 总记录数
  passedRecords: number;                  // 通过记录数（低风险）
  highRiskCount: number;                   // 高风险记录数
  mediumRiskCount: number;                 // 中风险记录数
  lowRiskCount: number;                    // 低风险记录数
  totalDeductionRisk: number;              // 总扣款风险金额
  deptSummary: DeptSummary[];              // 科室风险汇总
  topRisks: DrillResult[];                 // Top高风险案例
  topViolationRules: { ruleId: string; ruleName: string; count: number }[]; // Top违规规则
}

// 数据加载器接口
export type SettlementLoader = {
  load(filePath: string): Promise<SettlementRecord[]>;
};

// 规则引擎接口
export type RuleEngine = {
  evaluate(record: SettlementRecord, rule: MedicalInsuranceRule): RuleViolation | null;
  evaluateAll(records: SettlementRecord[], rules: MedicalInsuranceRule[]): RuleViolation[];
};