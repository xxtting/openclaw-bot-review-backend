# OpenClaw-bot-review 后端系统

## 项目简介

OpenClaw-bot-review 后端系统是一个高性能、高可用的实时数据处理和 API 服务平台，采用全新的模块化架构设计。

## 核心特性

- 🚀 **高性能 API** - RESTful API，支持分页、过滤、限流
- 🔄 **实时更新** - WebSocket 和 SSE 支持，实时推送数据
- 📊 **数据分析** - 会话统计、Token 使用量、趋势分析
- 🚨 **告警系统** - 灵活的告警规则，支持飞书通知
- 💾 **配置管理** - 文件监听、热更新
- 🧪 **完整测试** - 单元测试和集成测试覆盖

## 技术栈

- **运行环境**: Node.js >= 18.0.0
- **开发语言**: TypeScript 5.x (严格模式)
- **实时通信**: WebSocket (ws), Server-Sent Events
- **文件监听**: chokidar
- **测试框架**: Jest, ts-jest

## 项目结构

```
openclaw-bot-review/
├── src/                    # 源代码
│   ├── types/              # 类型定义
│   ├── cache/              # 缓存层
│   ├── watcher/            # 文件监听
│   ├── data/               # 数据访问层
│   ├── real-time/          # 实时通信
│   ├── alerts/             # 告警系统
│   ├── api/                # API 服务器
│   └── index.ts            # 主入口
├── tests/                  # 测试文件
├── config/                 # 配置文件
├── docs/                   # 文档
└── package.json
```

## 快速开始

### 环境要求

- Node.js >= 18.0.0
- npm >= 9.0.0

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

### 构建生产版本

```bash
npm run build
npm start
```

### 运行测试

```bash
# 运行所有测试
npm test

# 监听模式
npm run test:watch

# 覆盖率报告
npm run test:coverage
```

## API 文档

启动服务后访问：
- API 端点: `http://localhost:3000/api`
- 健康检查: `http://localhost:3000/api/health`
- WebSocket: `ws://localhost:8080/ws`

详细 API 文档请查看 [docs/API.md](docs/API.md)

## 开发文档

详细开发指南请查看 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)

## 配置说明

### 环境变量

| 变量名 | 默认值 | 描述 |
|--------|--------|------|
| CONFIG_DIR | ~/.openclaw/config | 配置目录 |
| DATA_DIR | ./data | 数据目录 |
| API_PORT | 3000 | API 服务器端口 |
| WS_PORT | 8080 | WebSocket 服务器端口 |

### 配置文件

配置文件放在 `CONFIG_DIR` 目录下，支持 JSON 格式：

```json
{
  "bots": {
    "bot-1": {
      "name": "My Bot",
      "enabled": true
    }
  },
  "plugins": {},
  "skills": {}
}
```

## 团队成员

- **开发主管**: 凌霄
- **后端工程师**: 核芯
- **团队**: 创博数字科技 - 开发部

## 许可证

MIT License

## 支持

如有问题，请联系开发团队。
