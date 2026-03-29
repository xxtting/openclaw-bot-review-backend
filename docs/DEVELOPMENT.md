# 后端开发文档

## 项目概述

OpenClaw-bot-review 后端系统采用模块化架构，支持高并发、高可用的实时数据处理和 API 服务。

## 技术架构

```
┌─────────────────────────────────────────────────────────┐
│                      API Server                         │
│                   (Express/HTTP)                        │
├─────────────────────────────────────────────────────────┤
│                    Realtime Server                      │
│               (WebSocket / SSE)                         │
├─────────────┬─────────────┬─────────────┬────────────────┤
│   Data      │   Alert     │   Config    │   Analytics    │
│   Source    │   Engine    │   Manager   │   Service      │
├─────────────┴─────────────┴─────────────┴────────────────┤
│                    Event Bus                            │
├─────────────────────────────────────────────────────────┤
│                  MemoryCache                            │
├─────────────────────────────────────────────────────────┤
│              FileWatcher (chokidar)                     │
└─────────────────────────────────────────────────────────┘
```

## 目录结构

```
src/
├── types/           # 类型定义
│   └── index.ts
├── cache/          # 缓存层
│   └── MemoryCache.ts
├── watcher/        # 文件监听
│   └── FileWatcher.ts
├── data/           # 数据访问层
│   ├── ConfigManager.ts
│   ├── DataSource.ts
│   └── SessionAnalytics.ts
├── real-time/      # 实时通信
│   ├── EventBus.ts
│   └── RealtimeServer.ts
├── alerts/        # 告警系统
│   └── AlertEngine.ts
├── api/           # API 层
│   └── ApiServer.ts
└── index.ts       # 主程序入口

tests/
├── MemoryCache.test.ts
├── AlertEngine.test.ts
├── SessionAnalytics.test.ts
└── EventBus.test.ts

config/
└── default.json

docs/
├── DEVELOPMENT.md  # 本文档
└── API.md         # API 文档
```

## 核心模块

### 1. 配置管理器 (ConfigManager)

配置管理器负责读取和管理配置文件，支持：
- JSON/JSONC 文件格式
- 内存缓存和自动刷新
- 文件变化监听

**使用示例：**

```typescript
import { createConfigManager } from './data/ConfigManager';

const configManager = await createConfigManager('~/.openclaw/config');

// 获取配置
const bots = await configManager.getBots();
const botConfig = await configManager.getBotConfig('my-bot');
```

### 2. 数据访问层 (DataSource)

数据访问层提供统一的数据接口，支持：
- 多种数据源（文件、内存、数据库）
- 抽象接口设计，便于扩展

**使用示例：**

```typescript
import { FileDataSource, DataSourceFactory } from './data/DataSource';

const dataSource = DataSourceFactory.create('file', {
  dataDir: './data'
});

await dataSource.initialize();

// 获取会话列表
const sessions = await dataSource.getSessions(filter, pagination);

// 创建会话
const newSession = await dataSource.createSession({
  botId: 'bot-1',
  channel: '#general',
  channelType: 'group',
  status: 'active'
});
```

### 3. 会话分析 (SessionAnalytics)

会话分析模块提供数据统计和分析功能：
- 会话统计（总数、活跃数、趋势）
- Token 使用量统计
- 消息统计（按机器人、频道、时间）

**使用示例：**

```typescript
import { SessionAnalytics } from './data/SessionAnalytics';

const analytics = new SessionAnalytics();
analytics.setData(sessions, messages);

// 获取会话统计
const sessionStats = analytics.getSessionStats({
  botId: 'bot-1',
  status: 'active'
});

// 获取 Token 使用量
const tokenUsage = analytics.getTokenUsage(
  Date.now() - 7 * 24 * 60 * 60 * 1000, // 7天前
  Date.now()
);

// 获取消息统计
const messageStats = analytics.getMessageStats();
```

### 4. 事件总线 (EventBus)

事件总线提供发布/订阅模式：
- 支持多种事件类型
- 异步事件处理
- 事件历史记录

**使用示例：**

```typescript
import { globalEventBus } from './real-time/EventBus';

// 订阅事件
const unsubscribe = globalEventBus.on('session_created', (event) => {
  console.log('New session:', event.data);
});

// 发布事件
await globalEventBus.emit('session_created', {
  sessionId: 'session-123',
  botId: 'bot-1'
});

// 取消订阅
unsubscribe();
```

### 5. 实时服务器 (RealtimeServer)

实时服务器提供 WebSocket 和 SSE 支持：
- 连接管理
- 心跳检测
- 消息广播

**使用示例：**

```typescript
import { globalRealtimeServer } from './real-time/RealtimeServer';

// 启动服务器
await globalRealtimeServer.start(8080);

// 广播消息
globalRealtimeServer.broadcast({
  type: 'session_updated',
  data: { sessionId: 'session-123' },
  timestamp: Date.now()
});

// SSE 处理
app.get('/sse', (req, res) => {
  globalRealtimeServer.handleSSE(req, res);
});
```

### 6. 告警引擎 (AlertEngine)

告警引擎提供告警规则管理和触发：
- 多种告警条件（Gateway 离线、错误率、Token 使用量、响应时间）
- 多种通知方式（飞书、Webhook、日志）
- 告警历史记录

**使用示例：**

```typescript
import { AlertEngine, MemoryAlertStorage } from './alerts/AlertEngine';

const alertEngine = new AlertEngine({
  storage: new MemoryAlertStorage(),
  checkInterval: 5000
});

await alertEngine.initialize();

// 添加告警规则
await alertEngine.addRule({
  id: 'high-error-rate',
  name: '高错误率告警',
  enabled: true,
  condition: {
    type: 'error_rate',
    threshold: 10 // 10%
  },
  actions: [
    {
      type: 'feishu_notify',
      config: {
        webhookUrl: 'https://open.feishu.cn/...'
      }
    }
  ],
  cooldown: 60000 // 1分钟冷却
});

// 更新上下文
alertEngine.updateContext({
  errorRate: 15,
  gatewayStatus: { status: 'healthy', ... }
});

// 获取告警历史
const history = alertEngine.getHistory(50);
```

### 7. API 服务器 (ApiServer)

API 服务器提供 RESTful API 接口：

**可用接口：**

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/health | 健康检查 |
| GET | /api/status | 系统状态 |
| GET | /api/bots | 获取所有机器人 |
| GET | /api/bots/:id | 获取机器人详情 |
| GET | /api/bots/:id/status | 获取机器人状态 |
| GET | /api/sessions | 获取会话列表 |
| GET | /api/sessions/:id | 获取会话详情 |
| GET | /api/sessions/:id/messages | 获取会话消息 |
| GET | /api/sessions/stats | 获取会话统计 |
| GET | /api/messages/stats | 获取消息统计 |
| GET | /api/messages/tokens | 获取 Token 使用量 |
| GET | /api/skills | 获取技能列表 |
| GET | /api/alerts/rules | 获取告警规则 |
| POST | /api/alerts/rules | 创建告警规则 |
| PUT | /api/alerts/rules/:id | 更新告警规则 |
| DELETE | /api/alerts/rules/:id | 删除告警规则 |
| GET | /api/alerts/history | 获取告警历史 |
| GET | /api/gateway/status | 获取 Gateway 状态 |

**使用示例：**

```typescript
import { ApiServer } from './api/ApiServer';

const apiServer = new ApiServer(
  dataSource,
  analytics,
  alertEngine,
  realtimeServer,
  { port: 3000 }
);

await apiServer.start();
```

## 数据类型

详见 [types/index.ts](src/types/index.ts)

## 开发指南

### 环境要求

- Node.js >= 18.0.0
- TypeScript >= 5.0.0
- npm >= 9.0.0

### 安装依赖

```bash
npm install
```

### 开发

```bash
# 启动开发服务器
npm run dev

# 类型检查
npm run type-check

# 代码检查
npm run lint
```

### 测试

```bash
# 运行所有测试
npm test

# 监听模式
npm run test:watch

# 覆盖率报告
npm run test:coverage
```

### 构建

```bash
# 编译 TypeScript
npm run build

# 运行生产版本
npm start
```

## 性能优化

### 缓存策略

- 内存缓存（TTL 5秒）
- 自动清理过期数据
- 配置变更监听

### 请求限流

- 每分钟 100 请求/IP
- 自动清理旧计数

### 大数据分页

- 默认分页大小 20-50
- 支持自定义 pageSize
- 返回 hasMore 标志

## 扩展开发

### 添加新的数据源

```typescript
import { BaseDataSource, IDataSource } from './data/DataSource';

class MySQLDataSource extends BaseDataSource {
  async initialize(): Promise<void> {
    // 连接数据库
  }

  async getSessions(filter, pagination): Promise<PaginatedResponse<Session>> {
    // 实现查询逻辑
  }

  // ... 其他方法
}

// 使用
const dataSource = new MySQLDataSource();
await dataSource.initialize();
```

### 添加新的告警条件

```typescript
// 在 AlertEngine 中添加新的条件类型
private checkCustomCondition(condition: AlertCondition): boolean {
  // 实现自定义条件检测逻辑
}
```

## 注意事项

1. **类型安全**：所有代码使用 TypeScript 严格模式
2. **错误处理**：所有异步操作使用 try-catch
3. **日志记录**：关键操作记录日志，便于排查问题
4. **资源清理**：使用完记得调用 destroy() 方法

## 联系方式

- 开发主管：凌霄
- 后端工程师：核芯
- 团队：创博数字科技 - 开发部
