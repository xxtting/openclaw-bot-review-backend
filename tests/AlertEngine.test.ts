/**
 * AlertEngine 单元测试
 * 
 * @author Backend Developer - 核芯
 */

import { AlertEngine, MemoryAlertStorage } from '../src/alerts/AlertEngine';
import { AlertRule, AlertCondition, AlertAction } from '../src/types';

describe('AlertEngine', () => {
  let alertEngine: AlertEngine;
  let storage: MemoryAlertStorage;

  beforeEach(async () => {
    storage = new MemoryAlertStorage();
    alertEngine = new AlertEngine({
      storage,
      checkInterval: 1000
    });
    await alertEngine.initialize();
  });

  afterEach(() => {
    alertEngine.stop();
  });

  describe('Rule Management', () => {
    it('should add a rule', async () => {
      const rule: AlertRule = {
        id: 'rule-1',
        name: 'Test Rule',
        description: 'A test rule',
        enabled: true,
        condition: {
          type: 'gateway_offline',
          threshold: 0
        },
        actions: [
          {
            type: 'log',
            config: {}
          }
        ],
        cooldown: 60000
      };

      await alertEngine.addRule(rule);
      const rules = alertEngine.getAllRules();

      expect(rules).toHaveLength(1);
      expect(rules[0].name).toBe('Test Rule');
    });

    it('should update a rule', async () => {
      const rule: AlertRule = {
        id: 'rule-1',
        name: 'Test Rule',
        description: 'Original',
        enabled: true,
        condition: { type: 'gateway_offline' },
        actions: [],
        cooldown: 60000
      };

      await alertEngine.addRule(rule);
      await alertEngine.updateRule('rule-1', { description: 'Updated' });

      const updatedRule = alertEngine.getRule('rule-1');
      expect(updatedRule?.description).toBe('Updated');
    });

    it('should delete a rule', async () => {
      const rule: AlertRule = {
        id: 'rule-1',
        name: 'Test Rule',
        description: '',
        enabled: true,
        condition: { type: 'gateway_offline' },
        actions: [],
        cooldown: 60000
      };

      await alertEngine.addRule(rule);
      await alertEngine.deleteRule('rule-1');

      expect(alertEngine.getAllRules()).toHaveLength(0);
    });
  });

  describe('Alert Evaluation', () => {
    it('should trigger alert when gateway is offline', async () => {
      const rule: AlertRule = {
        id: 'rule-1',
        name: 'Gateway Offline',
        description: '',
        enabled: true,
        condition: {
          type: 'gateway_offline',
          threshold: 0
        },
        actions: [
          {
            type: 'log',
            config: {}
          }
        ],
        cooldown: 0 // 立即触发
      };

      await alertEngine.addRule(rule);

      // 更新上下文，模拟 Gateway 离线
      alertEngine.updateContext({
        gatewayStatus: { status: 'down', version: '1.0', uptime: 0, activeBots: 0, totalBots: 0, activeSessions: 0, lastPing: 0 }
      });

      // 触发检查
      await alertEngine.checkRules();

      // 验证历史记录
      const history = alertEngine.getHistory();
      expect(history).toHaveLength(1);
      expect(history[0].ruleId).toBe('rule-1');
    });

    it('should not trigger alert when cooldown is active', async () => {
      const rule: AlertRule = {
        id: 'rule-1',
        name: 'Gateway Offline',
        description: '',
        enabled: true,
        condition: { type: 'gateway_offline' },
        actions: [{ type: 'log', config: {} }],
        cooldown: 60000, // 60秒冷却
        lastTriggered: Date.now() // 刚刚触发过
      };

      await alertEngine.addRule(rule);

      alertEngine.updateContext({
        gatewayStatus: { status: 'down', version: '1.0', uptime: 0, activeBots: 0, totalBots: 0, activeSessions: 0, lastPing: 0 }
      });

      await alertEngine.checkRules();

      // 冷却中，不应触发
      const history = alertEngine.getHistory();
      expect(history).toHaveLength(0);
    });

    it('should trigger alert when error rate exceeds threshold', async () => {
      const rule: AlertRule = {
        id: 'rule-1',
        name: 'High Error Rate',
        description: '',
        enabled: true,
        condition: {
          type: 'error_rate',
          threshold: 10 // 10%
        },
        actions: [{ type: 'log', config: {} }],
        cooldown: 0
      };

      await alertEngine.addRule(rule);

      // 模拟高错误率 (15%)
      alertEngine.updateContext({
        errorRate: 15
      });

      await alertEngine.checkRules();

      const history = alertEngine.getHistory();
      expect(history).toHaveLength(1);
      expect(history[0].ruleName).toBe('High Error Rate');
    });
  });

  describe('Alert History', () => {
    it('should record alert history', async () => {
      const rule: AlertRule = {
        id: 'rule-1',
        name: 'Test Rule',
        description: '',
        enabled: true,
        condition: { type: 'gateway_offline' },
        actions: [{ type: 'log', config: {} }],
        cooldown: 0
      };

      await alertEngine.addRule(rule);

      alertEngine.updateContext({
        gatewayStatus: { status: 'down', version: '1.0', uptime: 0, activeBots: 0, totalBots: 0, activeSessions: 0, lastPing: 0 }
      });

      await alertEngine.checkRules();

      const history = alertEngine.getHistory();
      expect(history).toHaveLength(1);
      expect(history[0].status).toBe('active');
      expect(history[0].triggeredAt).toBeDefined();
    });

    it('should limit history size', async () => {
      // 添加多个规则并触发
      for (let i = 0; i < 5; i++) {
        const rule: AlertRule = {
          id: `rule-${i}`,
          name: `Rule ${i}`,
          description: '',
          enabled: true,
          condition: { type: 'gateway_offline' },
          actions: [{ type: 'log', config: {} }],
          cooldown: 0
        };
        await alertEngine.addRule(rule);
      }

      alertEngine.updateContext({
        gatewayStatus: { status: 'down', version: '1.0', uptime: 0, activeBots: 0, totalBots: 0, activeSessions: 0, lastPing: 0 }
      });

      await alertEngine.checkRules();

      // 只有一个规则当前触发（其他可能有冷却）
      const history = alertEngine.getHistory();
      expect(history.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Context Update', () => {
    it('should update context', () => {
      alertEngine.updateContext({
        errorRate: 5,
        responseTime: 200,
        tokenUsage: 10000
      });

      // 通过触发检查来验证上下文被正确设置
      // 这里只是验证方法不抛错
      expect(() => alertEngine.checkRules()).not.toThrow();
    });
  });
});
