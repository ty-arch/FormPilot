# FormPilot

## 项目介绍

FormPilot 是一个 AI 智能表单编辑器，
帮助用户通过可视化编辑和自然语言生成表单。

核心功能：

- 可视化表单编辑
- Schema 驱动的动态表单渲染
- 表单属性配置
- 表单实时预览
- AI 生成和修改表单
- 表单发布与数据收集

当前处于前端原型开发阶段，
暂不接入真实后端和大模型服务。

项目同时用于学习 AI 全栈开发。

## 技术栈

### 前端

- React
- TypeScript
- Vite

### 后端（后续阶段）

- Node.js
- PostgreSQL

### 工程化

- pnpm
- pnpm workspace
- ESLint
- Prettier
- Git

## 目录规范

```markdown
FormPilot/
├── apps/
│   ├── web/                 # React 前端
│   └── server/              # Node.js 后端
│
├── packages/
│   ├── shared/              # 公共类型、常量、工具
│   └── ui/                  # 公共 UI 组件（按需创建）
│
├── docs/                    # 项目文档
├── AGENTS.md
├── README.md
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── tsconfig.base.json
└── .gitignore
```

## 编码规范

| 类型 | 命名规范 | 示例 |
|---|---|---|
| 普通变量 | camelCase | formFields |
| 普通函数 | camelCase | generateId |
| React 组件 | PascalCase | FormEditor |
| 自定义 Hook | use + PascalCase | useForm |
| TypeScript 接口 | PascalCase | FormField |
| TypeScript 类型 | PascalCase | FieldType |
| 固定业务常量 | UPPER_SNAKE_CASE | MAX_FIELD_COUNT |
| 布尔变量 | is、has、can 等前缀 | isLoading |
| 事件处理函数 | handle 前缀 | handleClick |
| 事件回调 Props | on 前缀 | onChange |

## 依赖管理规范

1. 使用 pnpm workspace 管理 Monorepo。
2. 禁止混用 npm、yarn 管理项目依赖。
3. 各工作区包独立声明自身直接使用的依赖。
4. 根目录管理项目级公共工程工具。
5. 区分 dependencies 和 devDependencies。
6. 新增依赖前优先评估已有工具和原生 API。
7. 不随意引入大型第三方依赖。

## Git 提交规范

| 提交类型 | 用途 | 示例 |
|---|---|---|
| feat | 新功能 | feat: 实现字段新增功能 |
| fix | 修复问题 | fix: 修复字段删除后状态错乱 |
| docs | 文档修改 | docs: 添加项目开发规范 |
| style | 格式调整 | style: 统一代码格式 |
| refactor | 代码重构 | refactor: 重构字段渲染逻辑 |
| perf | 性能优化 | perf: 减少表单重复渲染 |
| test | 测试 | test: 添加字段校验测试 |
| chore | 工具及杂项 | chore: 配置 ESLint |
| build | 构建相关 | build: 调整 Vite 构建配置 |
| ci | 持续集成 | ci: 添加自动化测试流程 |

## AI 开发要求

### 基本原则

- 使用中文进行交流。
- 以高级前端工程师和技术导师的身份协助开发。
- 修改代码前阅读相关项目代码。
- 避免修改与当前任务无关的文件。
- 优先考虑代码可读性和可维护性。

### 学习模式

- CSS 和响应式样式由 AI 补充，涉及常见面试知识点时单独讲解。
- 对于核心功能，优先讲解实现思路。
- 鼓励我独立设计数据结构和实现核心逻辑。
- 未明确要求完整实现时，采用逐步提示的方式。
- 对于新知识点，解释其原理和实际应用场景。
- 完成功能后进行 Code Review。
- 根据已完成的功能提出相关面试问题。

### 代码修改

- 不随意引入新的第三方依赖。
- 避免过度设计和不必要的抽象。
- 修改完成后说明修改内容和原因。
- 执行项目已有的类型检查和测试。
- 无法验证的内容需要明确说明。

### Git 操作

- 禁止 AI 自行提交代码。
- 禁止 AI 自行推送远程仓库。
- 不擅自撤销开发者已有的代码修改。
- 所有提交由开发者本人完成。

### 项目质量要求

- 优先保证代码可读性。
- 避免重复代码。
- 对复杂业务逻辑添加必要的注释。
- 对核心功能考虑正常情况、异常情况和边界条件。
