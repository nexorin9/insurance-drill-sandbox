# 示例结算数据字段说明

## 文件格式

本目录包含两套等价的示例结算数据：
- `sample-settlements.csv` - CSV 格式
- `sample-settlements.json` - JSON 格式

两份文件包含相同的 50 条记录，可互换使用。

## 字段说明

| 字段名 | 类型 | 说明 | 示例 |
|--------|------|------|------|
| record_id / recordId | string | 结算记录唯一标识 | R001 |
| patient_id / patientId | string | 患者唯一标识 | P001 |
| dept_code / deptCode | string | 科室编码 | D01 |
| dept_name / deptName | string | 科室名称 | 心内科 |
| diagnosis_codes / diagnosisCodes | string[] | 诊断编码列表（ICD-10），逗号分隔 | I21.0,I25.1 |
| surgery_code / surgeryCode | string | 手术编码（ICD-9-CM-3），可选 | 36.1 |
| surgery_name / surgeryName | string | 手术名称，可选 | 心脏支架置入术 |
| billing_items_json / billingItems | JSON array | 计费项目明细数组 | 见下方 |
| total_amount / totalAmount | number | 结算总金额（元） | 22000 |
| settlement_date / settlementDate | string | 结算日期（YYYY-MM-DD） | 2026-03-15 |
| drg_code / drgCode | string | DRG分组编码，可选 | FR11 |
| drg_name / drgName | string | DRG分组名称，可选 | 经皮心脏支架置入术 |

## 计费项目（BillingItem）

| 子字段 | 类型 | 说明 |
|--------|------|------|
| code | string | 项目编码 |
| name | string | 项目名称 |
| quantity | number | 数量 |
| price | number | 单价（元） |
| amount | number | 金额 = quantity × price |
| category | string | 类别：药品/检查/手术/材料/服务 |

## 风险场景说明

数据集中刻意覆盖了以下风险场景：

### 高风险案例（触发多条规则）
- **R001** - 心内科支架手术，总金额22000，含A001/A002受限药品
- **R008** - 心内科支架手术，3枚支架总金额36000，触发DRG权重
- **R011** - 呼吸科，手术编码99.99（异常编码），触发SUR-001规则
- **R012** - 骨科髋关节置换，总金额45000，超过50000阈值触发DRG超限
- **R023** - 心内科起搏器植入，总金额55000，触发DRG权重超限
- **R035** - 心内科心脏瓣膜置换，总金额66000，触发DRG权重超限
- **R039** - 骨科腰椎融合术，总金额29000，多个计费项目，触发多项
- **R041** - 心内科手术编码99.99（异常），总金额60000，触发DRG权重+手术异常
- **R046** - 骨科髋关节置换，总金额36000，触发DRG权重

### 中风险案例（触发1条规则）
- **R003** - 骨科髋关节，材料费用高
- **R013** - 肿瘤科肺叶切除，高金额手术
- **R015** - 肾内科透析，12次高频
- **R016** - 眼科白内障，材料费5000
- **R019** - 心内科射频消融，高金额
- **R027** - 骨科骨折手术，多项材料
- **R031** - 消化内科胃底折叠术
- **R032** - 神经内科癫痫手术，高金额
- **R037** - 呼吸科肺减容术
- **R038** - 疼痛科射频治疗
- **R048** - ICU呼吸机，8次高频

### 低风险案例（正常结算）
- **R002** - 呼吸科普通肺炎
- **R004** - 心内科高血压门诊
- **R005** - 消化内科胃镜检查
- **R006** - 神经内科脑梗死门诊
- **R007** - 普外科阑尾炎手术
- **R009** - 内分泌科糖尿病
- **R010** - 泌尿外科结石手术
- **R014** - 心内科冠状动脉粥样硬化
- **R017** - 呼吸科哮喘
- **R020** - 皮肤科银屑病
- **R021** - 消化内科肝硬化
- **R022** - 感染科腹泻
- **R024** - 产科剖宫产
- **R025** - 呼吸科呼吸衰竭
- **R026** - 精神科抑郁症
- **R028** - 耳鼻喉科中耳炎
- **R029** - 心内科支架手术（正常）
- **R030** - 口腔科拔牙
- **R033** - 普外科胆囊结石
- **R034** - 风湿免疫科关节炎
- **R036** - 血管外科下肢动脉
- **R040** - 康复科康复治疗
- **R042** - 中医科腰痛
- **R043** - 急诊科腹痛
- **R044** - 心内科支架（低风险）
- **R045** - 胸外科气胸
- **R047** - 烧伤科烧伤
- **R049** - 体检科健康体检
- **R050** - 心内科起搏器更换

## 使用方法

```bash
# 通过 CLI 加载 CSV 数据
npm run cli
# 选择演练模式，输入数据文件路径：data/sample/sample-settlements.csv

# 或通过 Node.js 加载
import { CsvLoader } from '../src/data/csv.loader.js';
const loader = new CsvLoader();
const records = await loader.load('data/sample/sample-settlements.csv');
```
