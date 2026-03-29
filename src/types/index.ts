/**
 * 核心类型定义
 * 
 * @author Backend Developer - 核芯
 */

// ==================== 机器人相关 ====================

export interface BotConfig {
  id: string;
  name: string;
  enabled: boolean;
  gatewayUrl?: string;
  model?: string;
  createdAt: number;
  updatedAt: number;
}

export interface BotStatus {
  botId: string;
  status: 'online' | 'offline' | 'error';
  lastSeen: number;
  uptime: number;
  error?: string;
}

// ==================== 模型相关 ====================

export interface ModelInfo {
  id: string;
  name: string;
  provider: string;
  type: 'chat' | 'completion' | 'embedding';
  contextWindow: number;
  inputPricePer1k: number;
  outputPricePer1k: number;
  features: string[];
}

// ==================== 会话相关 ====================

export interface Session {
  id: string;
  botId: string;
  channel: string;
  channelType: 'direct' | 'group' | 'broadcast';
  userId?: string;
  userName?: string;
  status: 'active' | 'idle' | 'closed';
  createdAt: number;
  lastActivityAt: number;
  messageCount: number;
  totalTokens: number;
  metadata?: Record<string, any>;
}

export interface SessionFilter {
  botId?: string;
  channel?: string;
  status?: Session['status'];
  startTime?: number;
  endTime?: number;
  userId?: string;
  keyword?: string;
}

export interface SessionStats {
  totalSessions: number;
  activeSessions: number;
  totalMessages: number;
  totalTokens: number;
  avgSessionDuration: number;
  topChannels: Array<{ channel: string; count: number }>;
  topBots: Array<{ botId: string; count: number }>;
}

// ==================== 消息相关 ====================

export interface Message {
  id: string;
  sessionId: string;
  botId: string;
  direction: 'inbound' | 'outbound';
  content: string;
  tokens?: number;
  model?: string;
  timestamp: number;
  latency?: number;
  error?: string;
  metadata?: Record<string, any>;
}

export interface MessageStats {
  byBot: Array<{ botId: string; name: string; count: number; tokens: number }>;
  byChannel: Array<{ channel: string; count: number }>;
  byHour: Array<{ hour: number; count: number; tokens: number }>;
  byDay: Array<{ date: string; count: number; tokens: number }>;
  avgLatency: number;
  errorRate: number;
}

// ==================== 技能相关 ====================

export interface Skill {
  id: string;
  name: string;
  description: string;
  category: string;
  version: string;
  author?: string;
  enabled: boolean;
  triggers?: string[];
  usageCount: number;
  lastUsedAt?: number;
}

export interface SkillFilter {
  category?: string;
  enabled?: boolean;
  keyword?: string;
}

// ==================== 告警相关 ====================

export interface AlertRule {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  condition: AlertCondition;
  actions: AlertAction[];
  cooldown: number; // 冷却时间（毫秒）
  lastTriggered?: number;
}

export interface AlertCondition {
  type: 'gateway_offline' | 'error_rate' | 'token_usage' | 'response_time';
  threshold?: number;
  window?: number; // 时间窗口（毫秒）
  botId?: string;
}

export interface AlertAction {
  type: 'feishu_notify' | 'log' | 'webhook';
  config: Record<string, any>;
}

export interface AlertHistory {
  id: string;
  ruleId: string;
  ruleName: string;
  triggeredAt: number;
  resolvedAt?: number;
  status: 'active' | 'resolved';
  data: Record<string, any>;
}

// ==================== Gateway相关 ====================

export interface GatewayStatus {
  status: 'healthy' | 'degraded' | 'down';
  version: string;
  uptime: number;
  activeBots: number;
  totalBots: number;
  activeSessions: number;
  lastPing: number;
  memoryUsage?: {
    used: number;
    total: number;
    percentage: number;
  };
  cpuUsage?: number;
}

// ==================== API响应 ====================

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: number;
}

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
}

// ==================== 实时事件 ====================

export type RealtimeEventType =
  | 'gateway_status'
  | 'config_changed'
  | 'session_created'
  | 'session_updated'
  | 'session_closed'
  | 'message_sent'
  | 'alert_triggered'
  | 'skill_used';

export interface RealtimeEvent {
  type: RealtimeEventType;
  data: any;
  timestamp: number;
}
