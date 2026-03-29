/**
 * AlertEngine - 告警引擎
 * 
 * 功能：
 * - 告警规则配置存储和加载
 * - 告警条件检测引擎
 * - 告警触发和推送
 * - 告警历史记录
 * 
 * @author Backend Developer - 核芯
 */

import { AlertRule, AlertHistory, AlertCondition, GatewayStatus, BotStatus } from '../types';
import { EventBus, globalEventBus } from '../real-time/EventBus';

export interface AlertEngineOptions {
  storage?: AlertStorage;
  notificationHandlers?: NotificationHandler[];
  checkInterval?: number; // 检查间隔（毫秒）
}

export interface AlertStorage {
  loadRules(): Promise<AlertRule[]>;
  saveRules(rules: AlertRule[]): Promise<void>;
  saveHistory(history: AlertHistory): Promise<void>;
  loadHistory(limit?: number): Promise<AlertHistory[]>;
}

export interface NotificationHandler {
  send(rule: AlertRule, history: AlertHistory): Promise<void>;
}

export interface AlertContext {
  gatewayStatus?: GatewayStatus | null;
  botStatuses?: BotStatus[];
  errorRate?: number;
  responseTime?: number;
  tokenUsage?: number;
  [key: string]: any;
}

export class AlertEngine {
  private rules: Map<string, AlertRule> = new Map();
  private history: AlertHistory[] = [];
  private eventBus: EventBus;
  private storage?: AlertStorage;
  private notificationHandlers: NotificationHandler[] = [];
  private checkInterval?: number;
  private checkTimer?: NodeJS.Timeout;
  private context: AlertContext = {};

  constructor(options: AlertEngineOptions = {}, eventBus?: EventBus) {
    this.eventBus = eventBus || globalEventBus;
    this.storage = options.storage;
    this.notificationHandlers = options.notificationHandlers || [];
    this.checkInterval = options.checkInterval || 5000; // 默认 5 秒检查一次
  }

  /**
   * 初始化告警引擎
   */
  async initialize(): Promise<void> {
    // 加载规则
    if (this.storage) {
      const rules = await this.storage.loadRules();
      rules.forEach(rule => this.rules.set(rule.id, rule));
      console.log(`[AlertEngine] Loaded ${rules.length} alert rules`);

      // 加载历史
      this.history = await this.storage.loadHistory(100);
    }

    // 启动定期检查
    this.startCheckLoop();

    // 订阅相关事件
    this.subscribeToEvents();

    console.log('[AlertEngine] Initialized');
  }

  /**
   * 停止告警引擎
   */
  stop(): void {
    if (this.checkTimer) {
      clearInterval(this.checkTimer);
      this.checkTimer = undefined;
    }
  }

  /**
   * 添加告警规则
   */
  async addRule(rule: AlertRule): Promise<void> {
    this.rules.set(rule.id, rule);
    await this.persistRules();
    console.log(`[AlertEngine] Added rule: ${rule.name}`);
  }

  /**
   * 更新告警规则
   */
  async updateRule(ruleId: string, data: Partial<AlertRule>): Promise<void> {
    const rule = this.rules.get(ruleId);
    if (!rule) {
      throw new Error(`Rule not found: ${ruleId}`);
    }

    const updatedRule = { ...rule, ...data };
    this.rules.set(ruleId, updatedRule);
    await this.persistRules();
    console.log(`[AlertEngine] Updated rule: ${rule.name}`);
  }

  /**
   * 删除告警规则
   */
  async deleteRule(ruleId: string): Promise<void> {
    this.rules.delete(ruleId);
    await this.persistRules();
    console.log(`[AlertEngine] Deleted rule: ${ruleId}`);
  }

  /**
   * 获取所有规则
   */
  getAllRules(): AlertRule[] {
    return Array.from(this.rules.values());
  }

  /**
   * 获取单个规则
   */
  getRule(ruleId: string): AlertRule | undefined {
    return this.rules.get(ruleId);
  }

  /**
   * 获取告警历史
   */
  getHistory(limit?: number): AlertHistory[] {
    const sorted = [...this.history].sort((a, b) => b.triggeredAt - a.triggeredAt);
    return limit ? sorted.slice(0, limit) : sorted;
  }

  /**
   * 更新告警上下文
   */
  updateContext(context: Partial<AlertContext>): void {
    this.context = { ...this.context, ...context };
  }

  /**
   * 检查所有规则
   */
  async checkRules(): Promise<void> {
    for (const rule of this.rules.values()) {
      if (!rule.enabled) continue;

      // 检查冷却时间
      if (rule.lastTriggered) {
        const elapsed = Date.now() - rule.lastTriggered;
        if (elapsed < rule.cooldown) {
          continue;
        }
      }

      // 检查条件
      const triggered = await this.evaluateCondition(rule.condition);

      if (triggered) {
        await this.triggerAlert(rule);
      }
    }
  }

  /**
   * 评估告警条件
   */
  private async evaluateCondition(condition: AlertCondition): Promise<boolean> {
    switch (condition.type) {
      case 'gateway_offline':
        return this.checkGatewayOffline(condition);

      case 'error_rate':
        return this.checkErrorRate(condition);

      case 'token_usage':
        return this.checkTokenUsage(condition);

      case 'response_time':
        return this.checkResponseTime(condition);

      default:
        return false;
    }
  }

  /**
   * 检查 Gateway 离线
   */
  private checkGatewayOffline(condition: AlertCondition): boolean {
    if (!this.context.gatewayStatus) return false;
    
    const status = this.context.gatewayStatus.status;
    return status === 'down' || status === 'degraded';
  }

  /**
   * 检查错误率
   */
  private checkErrorRate(condition: AlertCondition): boolean {
    if (this.context.errorRate === undefined) return false;
    
    const threshold = condition.threshold || 10; // 默认 10%
    return this.context.errorRate > threshold;
  }

  /**
   * 检查 Token 使用量
   */
  private checkTokenUsage(condition: AlertCondition): boolean {
    if (this.context.tokenUsage === undefined) return false;
    
    const threshold = condition.threshold || 100000;
    return this.context.tokenUsage > threshold;
  }

  /**
   * 检查响应时间
   */
  private checkResponseTime(condition: AlertCondition): boolean {
    if (this.context.responseTime === undefined) return false;
    
    const threshold = condition.threshold || 1000; // 默认 1000ms
    return this.context.responseTime > threshold;
  }

  /**
   * 触发告警
   */
  private async triggerAlert(rule: AlertRule): Promise<void> {
    console.log(`[AlertEngine] Alert triggered: ${rule.name}`);

    // 创建告警历史
    const history: AlertHistory = {
      id: this.generateId(),
      ruleId: rule.id,
      ruleName: rule.name,
      triggeredAt: Date.now(),
      status: 'active',
      data: {
        condition: rule.condition,
        context: { ...this.context }
      }
    };

    // 更新规则的最后触发时间
    rule.lastTriggered = Date.now();

    // 保存历史
    await this.saveHistory(history);

    // 发送通知
    await this.sendNotifications(rule, history);

    // 发布事件
    await this.eventBus.emit('alert_triggered', {
      rule,
      history
    });
  }

  /**
   * 发送通知
   */
  private async sendNotifications(rule: AlertRule, history: AlertHistory): Promise<void> {
    for (const action of rule.actions) {
      try {
        switch (action.type) {
          case 'feishu_notify':
            await this.sendFeishuNotification(rule, history, action.config);
            break;

          case 'log':
            console.log(`[AlertEngine] ${rule.name}: ${JSON.stringify(history.data)}`);
            break;

          case 'webhook':
            await this.sendWebhookNotification(rule, history, action.config);
            break;
        }
      } catch (error) {
        console.error(`[AlertEngine] Failed to send notification for ${rule.name}:`, error);
      }
    }
  }

  /**
   * 发送飞书通知
   */
  private async sendFeishuNotification(
    rule: AlertRule,
    history: AlertHistory,
    config: Record<string, any>
  ): Promise<void> {
    const { webhookUrl, mentionUsers } = config;

    if (!webhookUrl) {
      throw new Error('Feishu webhook URL not configured');
    }

    const content = {
      msg_type: 'interactive',
      card: {
        header: {
          title: {
            tag: 'plain_text',
            content: `🚨 告警：${rule.name}`
          },
          template: 'red'
        },
        elements: [
          {
            tag: 'div',
            text: {
              tag: 'lark_md',
              content: `**告警规则**: ${rule.name}\n**触发时间**: ${new Date(history.triggeredAt).toLocaleString('zh-CN')}\n**状态**: ${history.status}`
            }
          },
          {
            tag: 'div',
            text: {
              tag: 'lark_md',
              content: `**详情**: ${JSON.stringify(history.data, null, 2)}`
            }
          }
        ]
      }
    };

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(content)
    });

    if (!response.ok) {
      throw new Error(`Feishu webhook failed: ${response.status}`);
    }
  }

  /**
   * 发送 Webhook 通知
   */
  private async sendWebhookNotification(
    rule: AlertRule,
    history: AlertHistory,
    config: Record<string, any>
  ): Promise<void> {
    const { url, method = 'POST', headers = {} } = config;

    if (!url) {
      throw new Error('Webhook URL not configured');
    }

    const response = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      },
      body: JSON.stringify({
        rule,
        history
      })
    });

    if (!response.ok) {
      throw new Error(`Webhook failed: ${response.status}`);
    }
  }

  /**
   * 保存历史
   */
  private async saveHistory(history: AlertHistory): Promise<void> {
    this.history.push(history);

    // 保持历史记录大小
    if (this.history.length > 1000) {
      this.history.shift();
    }

    if (this.storage) {
      await this.storage.saveHistory(history);
    }
  }

  /**
   * 持久化规则
   */
  private async persistRules(): Promise<void> {
    if (this.storage) {
      const rules = Array.from(this.rules.values());
      await this.storage.saveRules(rules);
    }
  }

  /**
   * 启动检查循环
   */
  private startCheckLoop(): void {
    this.checkTimer = setInterval(() => {
      this.checkRules().catch(error => {
        console.error('[AlertEngine] Error in check loop:', error);
      });
    }, this.checkInterval);
  }

  /**
   * 订阅事件
   */
  private subscribeToEvents(): void {
    // 订阅 Gateway 状态变化
    this.eventBus.on('gateway_status', (event) => {
      this.updateContext({ gatewayStatus: event.data });
    });

    // 订阅错误率更新
    this.eventBus.on('metrics_updated', (event) => {
      if (event.data.errorRate !== undefined) {
        this.updateContext({ errorRate: event.data.errorRate });
      }
      if (event.data.responseTime !== undefined) {
        this.updateContext({ responseTime: event.data.responseTime });
      }
      if (event.data.tokenUsage !== undefined) {
        this.updateContext({ tokenUsage: event.data.tokenUsage });
      }
    });
  }

  /**
   * 生成唯一 ID
   */
  private generateId(): string {
    return `alert-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 解析告警规则（从配置或 API）
   */
  static parseRule(data: any): AlertRule {
    return {
      id: data.id || `rule-${Date.now()}`,
      name: data.name,
      description: data.description || '',
      enabled: data.enabled ?? true,
      condition: data.condition,
      actions: data.actions || [],
      cooldown: data.cooldown || 60000,
      lastTriggered: data.lastTriggered
    };
  }
}

/**
 * 内存存储实现（用于测试）
 */
export class MemoryAlertStorage implements AlertStorage {
  private rules: AlertRule[] = [];
  private history: AlertHistory[] = [];

  async loadRules(): Promise<AlertRule[]> {
    return [...this.rules];
  }

  async saveRules(rules: AlertRule[]): Promise<void> {
    this.rules = [...rules];
  }

  async saveHistory(history: AlertHistory): Promise<void> {
    this.history.push(history);
  }

  async loadHistory(limit?: number): Promise<AlertHistory[]> {
    const sorted = [...this.history].sort((a, b) => b.triggeredAt - a.triggeredAt);
    return limit ? sorted.slice(0, limit) : sorted;
  }
}
