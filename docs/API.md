# API 文档

## 概述

OpenClaw-bot-review 后端 API 基于 RESTful 规范设计，支持 JSON 格式的请求和响应。

**基础 URL：** `http://localhost:3000/api`

**响应格式：**

```json
{
  "success": true,
  "data": { ... },
  "timestamp": 1709270400000
}
```

**错误响应：**

```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Resource not found"
  },
  "timestamp": 1709270400000
}
```

---

## 健康检查

### GET /health

检查系统健康状态。

**响应：**

```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": 1709270400000
  },
  "timestamp": 1709270400000
}
```

---

## 系统状态

### GET /status

获取系统整体状态，包括 Gateway、机器人和会话统计。

**响应：**

```json
{
  "success": true,
  "data": {
    "gateway": {
      "status": "healthy",
      "version": "1.0.0",
      "uptime": 86400000,
      "activeBots": 5,
      "totalBots": 10,
      "activeSessions": 23
    },
    "bots": [...],
    "sessions": {
      "totalSessions": 100,
      "activeSessions": 23,
      "totalMessages": 5000,
      "totalTokens": 1000000
    }
  }
}
```

---

## 机器人管理

### GET /bots

获取所有机器人配置。

**响应：**

```json
{
  "success": true,
  "data": {
    "bots": [
      {
        "id": "bot-1",
        "name": "My Bot",
        "enabled": true,
        "gatewayUrl": "http://localhost:3001",
        "model": "gpt-4",
        "createdAt": 1709270400000,
        "updatedAt": 1709270400000
      }
    ]
  }
}
```

### GET /bots/:id

获取特定机器人的配置。

**参数：**
- `id` (路径) - 机器人 ID

**响应：**

```json
{
  "success": true,
  "data": {
    "bot": {
      "id": "bot-1",
      "name": "My Bot",
      "enabled": true
    }
  }
}
```

### GET /bots/:id/status

获取特定机器人的状态。

**参数：**
- `id` (路径) - 机器人 ID

**响应：**

```json
{
  "success": true,
  "data": {
    "status": {
      "botId": "bot-1",
      "status": "online",
      "lastSeen": 1709270400000,
      "uptime": 86400000
    }
  }
}
```

---

## 会话管理

### GET /sessions

获取会话列表，支持分页和过滤。

**查询参数：**
- `page` - 页码 (默认: 1)
- `pageSize` - 每页数量 (默认: 20)
- `botId` - 按机器人过滤
- `channel` - 按频道过滤
- `status` - 按状态过滤 (active | idle | closed)
- `startTime` - 开始时间戳
- `endTime` - 结束时间戳
- `userId` - 按用户过滤
- `keyword` - 关键词搜索

**示例：**

```
GET /api/sessions?botId=bot-1&status=active&page=1&pageSize=10
```

**响应：**

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "session-123",
        "botId": "bot-1",
        "channel": "#general",
        "channelType": "group",
        "userId": "user-1",
        "userName": "John",
        "status": "active",
        "createdAt": 1709270400000,
        "lastActivityAt": 1709270400000,
        "messageCount": 50,
        "totalTokens": 5000
      }
    ],
    "total": 100,
    "page": 1,
    "pageSize": 10,
    "totalPages": 10,
    "hasMore": true
  }
}
```

### GET /sessions/:id

获取会话详情。

**参数：**
- `id` (路径) - 会话 ID

**响应：**

```json
{
  "success": true,
  "data": {
    "session": {
      "id": "session-123",
      "botId": "bot-1",
      "channel": "#general",
      "status": "active",
      "messageCount": 50,
      "totalTokens": 5000
    }
  }
}
```

### GET /sessions/:id/messages

获取会话的消息列表。

**参数：**
- `id` (路径) - 会话 ID

**查询参数：**
- `page` - 页码 (默认: 1)
- `pageSize` - 每页数量 (默认: 50)

**响应：**

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "msg-1",
        "sessionId": "session-123",
        "botId": "bot-1",
        "direction": "inbound",
        "content": "Hello!",
        "tokens": 100,
        "timestamp": 1709270400000,
        "latency": 200
      }
    ],
    "total": 50,
    "page": 1,
    "pageSize": 50,
    "totalPages": 1,
    "hasMore": false
  }
}
```

### GET /sessions/stats

获取会话统计信息。

**查询参数：**
- 同 GET /sessions

**响应：**

```json
{
  "success": true,
  "data": {
    "stats": {
      "totalSessions": 100,
      "activeSessions": 25,
      "totalMessages": 5000,
      "totalTokens": 1000000,
      "avgSessionDuration": 3600000,
      "topChannels": [
        { "channel": "#general", "count": 30 }
      ],
      "topBots": [
        { "botId": "bot-1", "count": 50 }
      ]
    }
  }
}
```

---

## 消息统计

### GET /messages/stats

获取消息统计。

**查询参数：**
- `startTime` - 开始时间戳
- `endTime` - 结束时间戳

**响应：**

```json
{
  "success": true,
  "data": {
    "stats": {
      "byBot": [
        { "botId": "bot-1", "count": 1000, "tokens": 50000 }
      ],
      "byChannel": [
        { "channel": "#general", "count": 500 }
      ],
      "byHour": [
        { "hour": 10, "count": 100, "tokens": 5000 }
      ],
      "byDay": [
        { "date": "2024-03-01", "count": 500, "tokens": 25000 }
      ],
      "avgLatency": 250,
      "errorRate": 2.5
    }
  }
}
```

### GET /messages/tokens

获取 Token 使用量统计。

**查询参数：**
- `startTime` - 开始时间戳
- `endTime` - 结束时间戳

**响应：**

```json
{
  "success": true,
  "data": {
    "tokenUsage": {
      "totalTokens": 1000000,
      "inputTokens": 600000,
      "outputTokens": 400000,
      "byBot": [
        { "botId": "bot-1", "tokens": 500000, "percentage": 50 }
      ],
      "byDay": [
        { "date": "2024-03-01", "tokens": 100000, "inputTokens": 60000, "outputTokens": 40000 }
      ],
      "trend": {
        "direction": "up",
        "percentage": 15.5,
        "period": "day"
      }
    }
  }
}
```

---

## 技能管理

### GET /skills

获取技能列表。

**查询参数：**
- `category` - 按分类过滤
- `enabled` - 按启用状态过滤 (true | false)
- `keyword` - 关键词搜索

**响应：**

```json
{
  "success": true,
  "data": {
    "skills": [
      {
        "id": "skill-1",
        "name": "Weather Lookup",
        "description": "Get weather information",
        "category": "utilities",
        "version": "1.0.0",
        "enabled": true,
        "usageCount": 100,
        "lastUsedAt": 1709270400000
      }
    ]
  }
}
```

### GET /skills/:id

获取技能详情。

**参数：**
- `id` (路径) - 技能 ID

---

## 告警管理

### GET /alerts/rules

获取所有告警规则。

**响应：**

```json
{
  "success": true,
  "data": {
    "rules": [
      {
        "id": "rule-1",
        "name": "高错误率告警",
        "description": "错误率超过 10% 时触发",
        "enabled": true,
        "condition": {
          "type": "error_rate",
          "threshold": 10
        },
        "actions": [
          {
            "type": "feishu_notify",
            "config": {
              "webhookUrl": "https://..."
            }
          }
        ],
        "cooldown": 60000,
        "lastTriggered": 1709270400000
      }
    ]
  }
}
```

### GET /alerts/rules/:id

获取特定告警规则详情。

### POST /alerts/rules

创建告警规则。

**请求体：**

```json
{
  "name": "Gateway 离线告警",
  "description": "Gateway 离线时触发",
  "enabled": true,
  "condition": {
    "type": "gateway_offline"
  },
  "actions": [
    {
      "type": "feishu_notify",
      "config": {
        "webhookUrl": "https://..."
      }
    }
  ],
  "cooldown": 30000
}
```

**响应：**

```json
{
  "success": true,
  "data": {
    "rule": {
      "id": "rule-new-123",
      "name": "Gateway 离线告警",
      ...
    }
  }
}
```

### PUT /alerts/rules/:id

更新告警规则。

**请求体：**

```json
{
  "enabled": false,
  "cooldown": 60000
}
```

### DELETE /alerts/rules/:id

删除告警规则。

**响应：**

```json
{
  "success": true,
  "data": null
}
```

### GET /alerts/history

获取告警历史。

**查询参数：**
- `limit` - 返回数量 (默认: 50)

**响应：**

```json
{
  "success": true,
  "data": {
    "history": [
      {
        "id": "alert-1",
        "ruleId": "rule-1",
        "ruleName": "高错误率告警",
        "triggeredAt": 1709270400000,
        "resolvedAt": 1709271000000,
        "status": "resolved",
        "data": {
          "errorRate": 15.5
        }
      }
    ]
  }
}
```

---

## Gateway 状态

### GET /gateway/status

获取 Gateway 状态。

**响应：**

```json
{
  "success": true,
  "data": {
    "status": {
      "status": "healthy",
      "version": "1.0.0",
      "uptime": 86400000,
      "activeBots": 5,
      "totalBots": 10,
      "activeSessions": 23,
      "lastPing": 1709270400000,
      "memoryUsage": {
        "used": 1073741824,
        "total": 2147483648,
        "percentage": 50
      },
      "cpuUsage": 25.5
    }
  }
}
```

---

## 实时更新

### WebSocket /ws

连接 WebSocket 进行实时更新。

**连接 URL：** `ws://localhost:8080/ws`

**认证消息：**

```json
{
  "action": "authenticate",
  "token": "your-auth-token"
}
```

**订阅消息：**

```json
{
  "action": "subscribe",
  "events": ["gateway_status", "session_created", "alert_triggered"]
}
```

**接收事件示例：**

```json
{
  "type": "gateway_status",
  "data": {
    "status": "healthy",
    "activeBots": 5
  },
  "timestamp": 1709270400000
}
```

### SSE /api/ws

Server-Sent Events 端点，用于不需要 WebSocket 的场景。

---

## 错误码

| 错误码 | HTTP 状态码 | 描述 |
|--------|-------------|------|
| NOT_FOUND | 404 | 资源不存在 |
| BAD_REQUEST | 400 | 请求参数错误 |
| UNAUTHORIZED | 401 | 未授权 |
| FORBIDDEN | 403 | 禁止访问 |
| RATE_LIMITED | 429 | 请求过于频繁 |
| INTERNAL_ERROR | 500 | 服务器内部错误 |

---

## 速率限制

- 每分钟 100 请求/IP
- 超出限制返回 429 错误
