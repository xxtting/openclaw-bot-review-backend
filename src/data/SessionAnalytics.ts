/**
 * SessionAnalytics - 会话数据分析
 * 
 * 功能：
 * - 会话数据聚合和统计
 * - Token 使用量计算和趋势分析
 * - 时间范围数据聚合
 * 
 * @author Backend Developer - 核芯
 */

import { Session, Message, SessionStats, SessionFilter } from '../types';

export interface TokenUsageStats {
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  byBot: Array<{ botId: string; tokens: number; percentage: number }>;
  byDay: Array<{ date: string; tokens: number; inputTokens: number; outputTokens: number }>;
  byHour: Array<{ hour: number; tokens: number }>;
  trend: {
    direction: 'up' | 'down' | 'stable';
    percentage: number;
    period: 'day' | 'week';
  };
}

export class SessionAnalytics {
  private sessions: Session[];
  private messages: Message[];

  constructor(sessions: Session[] = [], messages: Message[] = []) {
    this.sessions = sessions;
    this.messages = messages;
  }

  /**
   * 添加会话数据
   */
  addSession(session: Session): void {
    this.sessions.push(session);
  }

  /**
   * 添加消息数据
   */
  addMessage(message: Message): void {
    this.messages.push(message);
  }

  /**
   * 设置数据
   */
  setData(sessions: Session[], messages: Message[]): void {
    this.sessions = sessions;
    this.messages = messages;
  }

  /**
   * 获取会话统计
   */
  getSessionStats(filter?: SessionFilter): SessionStats {
    let filteredSessions = this.sessions;

    // 应用过滤
    if (filter) {
      if (filter.botId) {
        filteredSessions = filteredSessions.filter(s => s.botId === filter.botId);
      }
      if (filter.channel) {
        filteredSessions = filteredSessions.filter(s => s.channel === filter.channel);
      }
      if (filter.status) {
        filteredSessions = filteredSessions.filter(s => s.status === filter.status);
      }
      if (filter.startTime) {
        filteredSessions = filteredSessions.filter(s => s.createdAt >= filter.startTime!);
      }
      if (filter.endTime) {
        filteredSessions = filteredSessions.filter(s => s.createdAt <= filter.endTime!);
      }
      if (filter.userId) {
        filteredSessions = filteredSessions.filter(s => s.userId === filter.userId);
      }
    }

    const totalSessions = filteredSessions.length;
    const activeSessions = filteredSessions.filter(s => s.status === 'active').length;
    const totalMessages = filteredSessions.reduce((sum, s) => sum + s.messageCount, 0);
    const totalTokens = filteredSessions.reduce((sum, s) => sum + (s.totalTokens || 0), 0);

    // 计算平均会话时长
    const now = Date.now();
    const durations = filteredSessions.map(s => s.lastActivityAt - s.createdAt);
    const avgSessionDuration = durations.length > 0
      ? durations.reduce((sum, d) => sum + d, 0) / durations.length
      : 0;

    // 按频道统计
    const channelCounts = new Map<string, number>();
    filteredSessions.forEach(s => {
      channelCounts.set(s.channel, (channelCounts.get(s.channel) || 0) + 1);
    });
    const topChannels = Array.from(channelCounts.entries())
      .map(([channel, count]) => ({ channel, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // 按机器人统计
    const botCounts = new Map<string, number>();
    filteredSessions.forEach(s => {
      botCounts.set(s.botId, (botCounts.get(s.botId) || 0) + 1);
    });
    const topBots = Array.from(botCounts.entries())
      .map(([botId, count]) => ({ botId, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalSessions,
      activeSessions,
      totalMessages,
      totalTokens,
      avgSessionDuration,
      topChannels,
      topBots
    };
  }

  /**
   * 计算 Token 使用量
   */
  getTokenUsage(startTime?: number, endTime?: number): TokenUsageStats {
    const now = Date.now();
    const start = startTime || (now - 7 * 24 * 60 * 60 * 1000); // 默认最近 7 天
    const end = endTime || now;

    // 过滤时间范围内的消息
    const filteredMessages = this.messages.filter(m =>
      m.timestamp >= start && m.timestamp <= end
    );

    // 计算总 Token 数
    const totalTokens = filteredMessages.reduce((sum, m) => sum + (m.tokens || 0), 0);
    
    // 估算输入/输出 Token（假设 outbound 是输出，inbound 是输入）
    const inputTokens = filteredMessages
      .filter(m => m.direction === 'inbound')
      .reduce((sum, m) => sum + (m.tokens || 0), 0);
    const outputTokens = filteredMessages
      .filter(m => m.direction === 'outbound')
      .reduce((sum, m) => sum + (m.tokens || 0), 0);

    // 按机器人统计
    const botTokenMap = new Map<string, number>();
    filteredMessages.forEach(m => {
      botTokenMap.set(m.botId, (botTokenMap.get(m.botId) || 0) + (m.tokens || 0));
    });
    const byBot = Array.from(botTokenMap.entries())
      .map(([botId, tokens]) => ({
        botId,
        tokens,
        percentage: totalTokens > 0 ? (tokens / totalTokens) * 100 : 0
      }))
      .sort((a, b) => b.tokens - a.tokens);

    // 按天统计
    const dayTokenMap = new Map<string, { tokens: number; inputTokens: number; outputTokens: number }>();
    filteredMessages.forEach(m => {
      const date = new Date(m.timestamp).toISOString().split('T')[0];
      const existing = dayTokenMap.get(date) || { tokens: 0, inputTokens: 0, outputTokens: 0 };
      existing.tokens += m.tokens || 0;
      if (m.direction === 'inbound') {
        existing.inputTokens += m.tokens || 0;
      } else {
        existing.outputTokens += m.tokens || 0;
      }
      dayTokenMap.set(date, existing);
    });
    const byDay = Array.from(dayTokenMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // 按小时统计（最近 24 小时）
    const hourTokenMap = new Map<number, number>();
    const last24h = filteredMessages.filter(m => m.timestamp >= now - 24 * 60 * 60 * 1000);
    last24h.forEach(m => {
      const hour = new Date(m.timestamp).getHours();
      hourTokenMap.set(hour, (hourTokenMap.get(hour) || 0) + (m.tokens || 0));
    });
    const byHour = Array.from(hourTokenMap.entries())
      .map(([hour, tokens]) => ({ hour, tokens }))
      .sort((a, b) => a.hour - b.hour);

    // 计算趋势（比较前后两个周期）
    const periodLength = 24 * 60 * 60 * 1000; // 1 天
    const currentPeriod = filteredMessages.filter(m => m.timestamp >= end - periodLength);
    const previousPeriod = filteredMessages.filter(m =>
      m.timestamp >= end - 2 * periodLength && m.timestamp < end - periodLength
    );

    const currentTokens = currentPeriod.reduce((sum, m) => sum + (m.tokens || 0), 0);
    const previousTokens = previousPeriod.reduce((sum, m) => sum + (m.tokens || 0), 0);

    let trendDirection: 'up' | 'down' | 'stable' = 'stable';
    let trendPercentage = 0;

    if (previousTokens > 0) {
      trendPercentage = ((currentTokens - previousTokens) / previousTokens) * 100;
      if (trendPercentage > 10) {
        trendDirection = 'up';
      } else if (trendPercentage < -10) {
        trendDirection = 'down';
      }
    }

    return {
      totalTokens,
      inputTokens,
      outputTokens,
      byBot,
      byDay,
      byHour,
      trend: {
        direction: trendDirection,
        percentage: Math.abs(trendPercentage),
        period: 'day'
      }
    };
  }

  /**
   * 获取消息统计
   */
  getMessageStats(startTime?: number, endTime?: number) {
    const now = Date.now();
    const start = startTime || (now - 7 * 24 * 60 * 60 * 1000);
    const end = endTime || now;

    const filteredMessages = this.messages.filter(m =>
      m.timestamp >= start && m.timestamp <= end
    );

    // 按机器人统计
    const botStats = new Map<string, { count: number; tokens: number }>();
    filteredMessages.forEach(m => {
      const existing = botStats.get(m.botId) || { count: 0, tokens: 0 };
      existing.count++;
      existing.tokens += m.tokens || 0;
      botStats.set(m.botId, existing);
    });
    const byBot = Array.from(botStats.entries())
      .map(([botId, data]) => ({ botId, ...data }))
      .sort((a, b) => b.count - a.count);

    // 按频道统计（通过会话关联）
    const sessionMap = new Map(this.sessions.map(s => [s.id, s]));
    const channelStats = new Map<string, number>();
    filteredMessages.forEach(m => {
      const session = sessionMap.get(m.sessionId);
      if (session) {
        channelStats.set(session.channel, (channelStats.get(session.channel) || 0) + 1);
      }
    });
    const byChannel = Array.from(channelStats.entries())
      .map(([channel, count]) => ({ channel, count }))
      .sort((a, b) => b.count - a.count);

    // 按小时统计
    const hourStats = new Map<number, { count: number; tokens: number }>();
    filteredMessages.forEach(m => {
      const hour = new Date(m.timestamp).getHours();
      const existing = hourStats.get(hour) || { count: 0, tokens: 0 };
      existing.count++;
      existing.tokens += m.tokens || 0;
      hourStats.set(hour, existing);
    });
    const byHour = Array.from(hourStats.entries())
      .map(([hour, data]) => ({ hour, ...data }))
      .sort((a, b) => a.hour - b.hour);

    // 按天统计
    const dayStats = new Map<string, { count: number; tokens: number }>();
    filteredMessages.forEach(m => {
      const date = new Date(m.timestamp).toISOString().split('T')[0];
      const existing = dayStats.get(date) || { count: 0, tokens: 0 };
      existing.count++;
      existing.tokens += m.tokens || 0;
      dayStats.set(date, existing);
    });
    const byDay = Array.from(dayStats.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // 计算平均延迟
    const messagesWithLatency = filteredMessages.filter(m => m.latency !== undefined);
    const avgLatency = messagesWithLatency.length > 0
      ? messagesWithLatency.reduce((sum, m) => sum + (m.latency || 0), 0) / messagesWithLatency.length
      : 0;

    // 计算错误率
    const errorCount = filteredMessages.filter(m => m.error).length;
    const errorRate = filteredMessages.length > 0
      ? (errorCount / filteredMessages.length) * 100
      : 0;

    return {
      byBot,
      byChannel,
      byHour,
      byDay,
      avgLatency,
      errorRate
    };
  }

  /**
   * 清理旧数据
   */
  cleanupOldData(maxAge: number): number {
    const now = Date.now();
    const cutoff = now - maxAge;

    const oldSessions = this.sessions.filter(s => s.lastActivityAt < cutoff);
    const oldMessages = this.messages.filter(m => m.timestamp < cutoff);

    this.sessions = this.sessions.filter(s => s.lastActivityAt >= cutoff);
    this.messages = this.messages.filter(m => m.timestamp >= cutoff);

    return oldSessions.length + oldMessages.length;
  }
}
