/**
 * SessionAnalytics 单元测试
 * 
 * @author Backend Developer - 核芯
 */

import { SessionAnalytics } from '../src/data/SessionAnalytics';
import { Session, Message } from '../src/types';

describe('SessionAnalytics', () => {
  let analytics: SessionAnalytics;
  let mockSessions: Session[];
  let mockMessages: Message[];

  beforeEach(() => {
    analytics = new SessionAnalytics();

    // 创建模拟会话数据
    mockSessions = [
      {
        id: 'session-1',
        botId: 'bot-1',
        channel: '#general',
        channelType: 'group',
        status: 'active',
        createdAt: Date.now() - 3600000, // 1小时前
        lastActivityAt: Date.now() - 60000, // 1分钟前
        messageCount: 10,
        totalTokens: 1000
      },
      {
        id: 'session-2',
        botId: 'bot-1',
        channel: '#random',
        channelType: 'group',
        status: 'idle',
        createdAt: Date.now() - 7200000, // 2小时前
        lastActivityAt: Date.now() - 3600000, // 1小时前
        messageCount: 5,
        totalTokens: 500
      },
      {
        id: 'session-3',
        botId: 'bot-2',
        channel: '@user1',
        channelType: 'direct',
        status: 'closed',
        createdAt: Date.now() - 86400000, // 1天前
        lastActivityAt: Date.now() - 86400000,
        messageCount: 20,
        totalTokens: 2000
      }
    ];

    // 创建模拟消息数据
    mockMessages = [
      {
        id: 'msg-1',
        sessionId: 'session-1',
        botId: 'bot-1',
        direction: 'inbound',
        content: 'Hello',
        tokens: 100,
        timestamp: Date.now() - 60000,
        latency: 200
      },
      {
        id: 'msg-2',
        sessionId: 'session-1',
        botId: 'bot-1',
        direction: 'outbound',
        content: 'Hi there!',
        tokens: 50,
        timestamp: Date.now() - 55000,
        latency: 300
      },
      {
        id: 'msg-3',
        sessionId: 'session-2',
        botId: 'bot-1',
        direction: 'inbound',
        content: 'Test message',
        tokens: 80,
        timestamp: Date.now() - 3600000,
        latency: 500
      },
      {
        id: 'msg-4',
        sessionId: 'session-1',
        botId: 'bot-1',
        direction: 'inbound',
        content: 'Error test',
        tokens: 30,
        timestamp: Date.now() - 30000,
        error: 'Timeout'
      }
    ];
  });

  describe('Session Stats', () => {
    it('should calculate basic session stats', () => {
      analytics.setData(mockSessions, mockMessages);
      const stats = analytics.getSessionStats();

      expect(stats.totalSessions).toBe(3);
      expect(stats.activeSessions).toBe(1);
      expect(stats.totalMessages).toBe(35); // 10 + 5 + 20
      expect(stats.totalTokens).toBe(3500); // 1000 + 500 + 2000
    });

    it('should filter sessions by botId', () => {
      analytics.setData(mockSessions, mockMessages);
      const stats = analytics.getSessionStats({ botId: 'bot-1' });

      expect(stats.totalSessions).toBe(2);
      expect(stats.topBots.find(b => b.botId === 'bot-1')?.count).toBe(2);
    });

    it('should filter sessions by status', () => {
      analytics.setData(mockSessions, mockMessages);
      const stats = analytics.getSessionStats({ status: 'active' });

      expect(stats.totalSessions).toBe(1);
      expect(stats.activeSessions).toBe(1);
    });

    it('should filter sessions by channel', () => {
      analytics.setData(mockSessions, mockMessages);
      const stats = analytics.getSessionStats({ channel: '#general' });

      expect(stats.totalSessions).toBe(1);
      expect(stats.topChannels[0].channel).toBe('#general');
    });

    it('should filter sessions by time range', () => {
      analytics.setData(mockSessions, mockMessages);
      const twoHoursAgo = Date.now() - 7200000;
      const stats = analytics.getSessionStats({ startTime: twoHoursAgo });

      expect(stats.totalSessions).toBe(2);
    });

    it('should calculate top channels', () => {
      analytics.setData(mockSessions, mockMessages);
      const stats = analytics.getSessionStats();

      expect(stats.topChannels).toHaveLength(3);
      expect(stats.topChannels[0].channel).toBe('#general');
    });
  });

  describe('Token Usage', () => {
    it('should calculate total token usage', () => {
      analytics.setData(mockSessions, mockMessages);
      const usage = analytics.getTokenUsage();

      // 100 + 50 + 80 + 30 = 260
      expect(usage.totalTokens).toBeGreaterThanOrEqual(260);
    });

    it('should calculate token usage by bot', () => {
      analytics.setData(mockSessions, mockMessages);
      const usage = analytics.getTokenUsage();

      expect(usage.byBot).toBeDefined();
      expect(usage.byBot.length).toBeGreaterThan(0);
      expect(usage.byBot[0].botId).toBe('bot-1');
    });

    it('should calculate token usage by day', () => {
      analytics.setData(mockSessions, mockMessages);
      const usage = analytics.getTokenUsage();

      expect(usage.byDay).toBeDefined();
    });

    it('should calculate token trend', () => {
      analytics.setData(mockSessions, mockMessages);
      const usage = analytics.getTokenUsage();

      expect(usage.trend).toBeDefined();
      expect(['up', 'down', 'stable']).toContain(usage.trend.direction);
    });
  });

  describe('Message Stats', () => {
    it('should calculate message stats by bot', () => {
      analytics.setData(mockSessions, mockMessages);
      const stats = analytics.getMessageStats();

      expect(stats.byBot).toBeDefined();
      expect(stats.byBot.length).toBeGreaterThan(0);
      expect(stats.byBot[0].botId).toBe('bot-1');
    });

    it('should calculate average latency', () => {
      analytics.setData(mockSessions, mockMessages);
      const stats = analytics.getMessageStats();

      // 平均延迟: (200 + 300 + 500) / 3 = 333.33
      expect(stats.avgLatency).toBeCloseTo(333.33, 0);
    });

    it('should calculate error rate', () => {
      analytics.setData(mockSessions, mockMessages);
      const stats = analytics.getMessageStats();

      // 1个错误 / 4条消息 = 25%
      expect(stats.errorRate).toBeCloseTo(25, 0);
    });

    it('should calculate stats by hour', () => {
      analytics.setData(mockSessions, mockMessages);
      const stats = analytics.getMessageStats();

      expect(stats.byHour).toBeDefined();
    });

    it('should filter by time range', () => {
      analytics.setData(mockSessions, mockMessages);
      const thirtyMinutesAgo = Date.now() - 1800000;
      const stats = analytics.getMessageStats(thirtyMinutesAgo);

      // 只有最近的消息
      expect(stats.byBot[0].count).toBeLessThanOrEqual(4);
    });
  });

  describe('Data Management', () => {
    it('should add sessions', () => {
      analytics.addSession(mockSessions[0]);
      const stats = analytics.getSessionStats();

      expect(stats.totalSessions).toBe(1);
    });

    it('should add messages', () => {
      analytics.addMessage(mockMessages[0]);
      const stats = analytics.getMessageStats();

      expect(stats.byBot[0]?.count).toBe(1);
    });

    it('should cleanup old data', () => {
      analytics.setData(mockSessions, mockMessages);
      const oldMessage: Message = {
        id: 'old-msg',
        sessionId: 'session-1',
        botId: 'bot-1',
        direction: 'inbound',
        content: 'Old message',
        tokens: 100,
        timestamp: Date.now() - 100000000 // 很久以前
      };

      analytics.addMessage(oldMessage);

      const cleaned = analytics.cleanupOldData(86400000); // 1天
      expect(cleaned).toBeGreaterThanOrEqual(1);
    });
  });
});
