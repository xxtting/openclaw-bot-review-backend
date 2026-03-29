/**
 * DataSource - 数据访问层抽象
 * 
 * 功能：
 * - 提供统一的数据访问接口
 * - 支持多种数据源（文件、数据库等）
 * - 隐藏具体实现细节
 * 
 * @author Backend Developer - 核芯
 */

import {
  BotConfig,
  BotStatus,
  Session,
  Message,
  Skill,
  AlertRule,
  AlertHistory,
  GatewayStatus,
  SessionFilter,
  SkillFilter,
  PaginationParams,
  PaginatedResponse,
  SessionStats,
  MessageStats
} from '../types';

/**
 * 数据源接口
 * 所有数据源实现都应遵循此接口
 */
export interface IDataSource {
  // ==================== 初始化 ====================
  
  /**
   * 初始化数据源
   */
  initialize(): Promise<void>;

  /**
   * 关闭数据源连接
   */
  close(): Promise<void>;

  /**
   * 健康检查
   */
  healthCheck(): Promise<boolean>;

  // ==================== 机器人相关 ====================

  /**
   * 获取所有机器人配置
   */
  getAllBots(): Promise<BotConfig[]>;

  /**
   * 获取单个机器人配置
   */
  getBotById(botId: string): Promise<BotConfig | null>;

  /**
   * 获取机器人状态
   */
  getBotStatus(botId: string): Promise<BotStatus | null>;

  /**
   * 获取所有机器人状态
   */
  getAllBotStatuses(): Promise<BotStatus[]>;

  /**
   * 更新机器人状态
   */
  updateBotStatus(botId: string, status: Partial<BotStatus>): Promise<void>;

  // ==================== 会话相关 ====================

  /**
   * 获取会话列表
   */
  getSessions(filter?: SessionFilter, pagination?: PaginationParams): Promise<PaginatedResponse<Session>>;

  /**
   * 获取单个会话
   */
  getSessionById(sessionId: string): Promise<Session | null>;

  /**
   * 创建会话
   */
  createSession(session: Omit<Session, 'id' | 'createdAt'>): Promise<Session>;

  /**
   * 更新会话
   */
  updateSession(sessionId: string, data: Partial<Session>): Promise<void>;

  /**
   * 获取会话统计
   */
  getSessionStats(filter?: SessionFilter): Promise<SessionStats>;

  // ==================== 消息相关 ====================

  /**
   * 获取会话消息
   */
  getMessages(sessionId: string, pagination?: PaginationParams): Promise<PaginatedResponse<Message>>;

  /**
   * 添加消息
   */
  addMessage(message: Omit<Message, 'id' | 'timestamp'>): Promise<Message>;

  /**
   * 获取消息统计
   */
  getMessageStats(startTime?: number, endTime?: number): Promise<MessageStats>;

  /**
   * 计算Token使用量
   */
  getTokenUsage(startTime?: number, endTime?: number): Promise<{
    totalTokens: number;
    byBot: Array<{ botId: string; tokens: number }>;
    byDay: Array<{ date: string; tokens: number }>;
    trend: 'up' | 'down' | 'stable';
  }>;

  // ==================== 技能相关 ====================

  /**
   * 获取所有技能
   */
  getAllSkills(filter?: SkillFilter): Promise<Skill[]>;

  /**
   * 获取单个技能
   */
  getSkillById(skillId: string): Promise<Skill | null>;

  /**
   * 更新技能使用统计
   */
  updateSkillUsage(skillId: string): Promise<void>;

  // ==================== 告警相关 ====================

  /**
   * 获取所有告警规则
   */
  getAllAlertRules(): Promise<AlertRule[]>;

  /**
   * 获取单个告警规则
   */
  getAlertRuleById(ruleId: string): Promise<AlertRule | null>;

  /**
   * 创建告警规则
   */
  createAlertRule(rule: Omit<AlertRule, 'id'>): Promise<AlertRule>;

  /**
   * 更新告警规则
   */
  updateAlertRule(ruleId: string, data: Partial<AlertRule>): Promise<void>;

  /**
   * 删除告警规则
   */
  deleteAlertRule(ruleId: string): Promise<void>;

  /**
   * 记录告警历史
   */
  recordAlert(history: Omit<AlertHistory, 'id'>): Promise<AlertHistory>;

  /**
   * 获取告警历史
   */
  getAlertHistory(limit?: number): Promise<AlertHistory[]>;

  // ==================== Gateway相关 ====================

  /**
   * 获取Gateway状态
   */
  getGatewayStatus(): Promise<GatewayStatus | null>;

  /**
   * 更新Gateway状态
   */
  updateGatewayStatus(status: Partial<GatewayStatus>): Promise<void>;
}

/**
 * 抽象基类，提供一些通用实现
 */
export abstract class BaseDataSource implements IDataSource {
  protected initialized = false;

  abstract initialize(): Promise<void>;
  abstract close(): Promise<void>;

  async healthCheck(): Promise<boolean> {
    return this.initialized;
  }

  // 以下方法提供默认实现，子类可以覆盖

  async getAllBots(): Promise<BotConfig[]> {
    return [];
  }

  async getBotById(botId: string): Promise<BotConfig | null> {
    const bots = await this.getAllBots();
    return bots.find(b => b.id === botId) || null;
  }

  async getBotStatus(botId: string): Promise<BotStatus | null> {
    return null;
  }

  async getAllBotStatuses(): Promise<BotStatus[]> {
    return [];
  }

  async updateBotStatus(botId: string, status: Partial<BotStatus>): Promise<void> {
    // 默认空实现
  }

  async getSessions(filter?: SessionFilter, pagination?: PaginationParams): Promise<PaginatedResponse<Session>> {
    return { items: [], total: 0, page: 1, pageSize: 10, totalPages: 0, hasMore: false };
  }

  async getSessionById(sessionId: string): Promise<Session | null> {
    return null;
  }

  async createSession(session: Omit<Session, 'id' | 'createdAt'>): Promise<Session> {
    const newSession: Session = {
      ...session,
      id: this.generateId(),
      createdAt: Date.now()
    };
    return newSession;
  }

  async updateSession(sessionId: string, data: Partial<Session>): Promise<void> {
    // 默认空实现
  }

  async getSessionStats(filter?: SessionFilter): Promise<SessionStats> {
    return {
      totalSessions: 0,
      activeSessions: 0,
      totalMessages: 0,
      totalTokens: 0,
      avgSessionDuration: 0,
      topChannels: [],
      topBots: []
    };
  }

  async getMessages(sessionId: string, pagination?: PaginationParams): Promise<PaginatedResponse<Message>> {
    return { items: [], total: 0, page: 1, pageSize: 10, totalPages: 0, hasMore: false };
  }

  async addMessage(message: Omit<Message, 'id' | 'timestamp'>): Promise<Message> {
    const newMessage: Message = {
    ...message,
      id: this.generateId(),
      timestamp: Date.now()
    };
    return newMessage;
  }

  async getMessageStats(startTime?: number, endTime?: number): Promise<MessageStats> {
    return {
      byBot: [],
      byChannel: [],
      byHour: [],
      byDay: [],
      avgLatency: 0,
      errorRate: 0
    };
  }

  async getTokenUsage(startTime?: number, endTime?: number): Promise<{
    totalTokens: number;
    byBot: Array<{ botId: string; tokens: number }>;
    byDay: Array<{ date: string; tokens: number }>;
    trend: 'up' | 'down' | 'stable';
  }> {
    return {
      totalTokens: 0,
      byBot: [],
      byDay: [],
      trend: 'stable'
    };
  }

  async getAllSkills(filter?: SkillFilter): Promise<Skill[]> {
    return [];
  }

  async getSkillById(skillId: string): Promise<Skill | null> {
    const skills = await this.getAllSkills();
    return skills.find(s => s.id === skillId) || null;
  }

  async updateSkillUsage(skillId: string): Promise<void> {
    // 默认空实现
  }

  async getAllAlertRules(): Promise<AlertRule[]> {
    return [];
  }

  async getAlertRuleById(ruleId: string): Promise<AlertRule | null> {
    const rules = await this.getAllAlertRules();
    return rules.find(r => r.id === ruleId) || null;
  }

  async createAlertRule(rule: Omit<AlertRule, 'id'>): Promise<AlertRule> {
    const newRule: AlertRule = {
      ...rule,
      id: this.generateId()
    };
    return newRule;
  }

  async updateAlertRule(ruleId: string, data: Partial<AlertRule>): Promise<void> {
    // 默认空实现
  }

  async deleteAlertRule(ruleId: string): Promise<void> {
    // 默认空实现
  }

  async recordAlert(history: Omit<AlertHistory, 'id'>): Promise<AlertHistory> {
    const newHistory: AlertHistory = {
      ...history,
      id: this.generateId()
    };
    return newHistory;
  }

  async getAlertHistory(limit?: number): Promise<AlertHistory[]> {
    return [];
  }

  async getGatewayStatus(): Promise<GatewayStatus | null> {
    return null;
  }

  async updateGatewayStatus(status: Partial<GatewayStatus>): Promise<void> {
    // 默认空实现
  }

  /**
   * 生成唯一ID
   */
  protected generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * 文件数据源实现
 */
export class FileDataSource extends BaseDataSource {
  private dataDir: string;

  constructor(dataDir: string) {
    super();
    this.dataDir = dataDir;
  }

  async initialize(): Promise<void> {
    const fs = await import('fs/promises');
    await fs.mkdir(this.dataDir, { recursive: true });
    this.initialized = true;
  }

  async close(): Promise<void> {
    this.initialized = false;
  }

  // 实现具体的文件读写逻辑
  // 这里使用内存存储作为示例，实际实现应该读写文件
  private bots: Map<string, BotConfig> = new Map();
  private sessions: Map<string, Session> = new Map();
  private messages: Map<string, Message[]> = new Map();

  async getAllBots(): Promise<BotConfig[]> {
    return Array.from(this.bots.values());
  }

  async getSessions(filter?: SessionFilter, pagination?: PaginationParams): Promise<PaginatedResponse<Session>> {
    let sessions = Array.from(this.sessions.values());

    // 应用过滤
    if (filter) {
      if (filter.botId) {
        sessions = sessions.filter(s => s.botId === filter.botId);
      }
      if (filter.channel) {
        sessions = sessions.filter(s => s.channel === filter.channel);
      }
      if (filter.status) {
        sessions = sessions.filter(s => s.status === filter.status);
      }
      if (filter.startTime) {
        sessions = sessions.filter(s => s.createdAt >= filter.startTime!);
      }
      if (filter.endTime) {
        sessions = sessions.filter(s => s.createdAt <= filter.endTime!);
      }
      if (filter.userId) {
        sessions = sessions.filter(s => s.userId === filter.userId);
      }
      if (filter.keyword) {
        const keyword = filter.keyword.toLowerCase();
        sessions = sessions.filter(s => 
          s.channel.toLowerCase().includes(keyword) ||
          s.userName?.toLowerCase().includes(keyword)
        );
      }
    }

    const total = sessions.length;

    // 分页
    if (pagination) {
      const { page, pageSize } = pagination;
      const start = (page - 1) * pageSize;
      const end = start + pageSize;
      sessions = sessions.slice(start, end);

      return {
        items: sessions,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
        hasMore: page * pageSize < total
      };
    }

    return {
      items: sessions,
      total,
      page: 1,
      pageSize: total,
      totalPages: 1,
      hasMore: false
    };
  }

  async createSession(session: Omit<Session, 'id' | 'createdAt'>): Promise<Session> {
    const newSession = await super.createSession(session);
    this.sessions.set(newSession.id, newSession);
    return newSession;
  }
}

/**
 * 数据源工厂
 */
export class DataSourceFactory {
  static create(type: 'file' | 'memory' | 'database', config?: any): IDataSource {
    switch (type) {
      case 'file':
        return new FileDataSource(config?.dataDir || './data');
      case 'memory':
        return new FileDataSource('./data'); // 复用文件数据源作为内存存储
      case 'database':
        throw new Error('Database data source not implemented yet');
      default:
        throw new Error(`Unknown data source type: ${type}`);
    }
  }
}
