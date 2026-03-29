/**
 * EventBus - 事件总线
 * 
 * 功能：
 * - 发布/订阅模式实现
 * - 支持异步事件处理
 * - 提供事件过滤和转换
 * 
 * @author Backend Developer - 核芯
 */

import { RealtimeEvent, RealtimeEventType } from '../types';

export type EventHandler = (event: RealtimeEvent) => void | Promise<void>;

export interface EventBusOptions {
  maxListeners?: number;
  asyncTimeout?: number;
}

export class EventBus {
  private listeners: Map<RealtimeEventType, Set<EventHandler>> = new Map();
  private globalListeners: Set<EventHandler> = new Set();
  private maxListeners: number;
  private asyncTimeout: number;
  private eventHistory: RealtimeEvent[] = [];
  private maxHistorySize: number = 100;

  constructor(options: EventBusOptions = {}) {
    this.maxListeners = options.maxListeners || 100;
    this.asyncTimeout = options.asyncTimeout || 5000;
  }

  /**
   * 订阅特定类型的事件
   */
  on(eventType: RealtimeEventType, handler: EventHandler): () => void {
    const listeners = this.listeners.get(eventType) || new Set();

    if (listeners.size >= this.maxListeners) {
      console.warn(`[EventBus] Max listeners (${this.maxListeners}) reached for event: ${eventType}`);
    }

    listeners.add(handler);
    this.listeners.set(eventType, listeners);

    // 返回取消订阅函数
    return () => {
      listeners.delete(handler);
      this.listeners.set(eventType, listeners);
    };
  }

  /**
   * 订阅所有事件
   */
  onAny(handler: EventHandler): () => void {
    this.globalListeners.add(handler);

    return () => {
      this.globalListeners.delete(handler);
    };
  }

  /**
   * 订阅一次事件
   */
  once(eventType: RealtimeEventType, handler: EventHandler): () => void {
    const wrappedHandler: EventHandler = async (event) => {
      await handler(event);
      this.off(eventType, wrappedHandler);
    };

    return this.on(eventType, wrappedHandler);
  }

  /**
   * 取消订阅
   */
  off(eventType: RealtimeEventType, handler: EventHandler): void {
    const listeners = this.listeners.get(eventType);
    if (listeners) {
      listeners.delete(handler);
    }
  }

  /**
   * 发布事件
   */
  async emit(eventType: RealtimeEventType, data: any): Promise<void> {
    const event: RealtimeEvent = {
      type: eventType,
      data,
      timestamp: Date.now()
    };

    // 记录到历史
    this.addToHistory(event);

    // 获取特定类型的监听器
    const listeners = this.listeners.get(eventType) || new Set();

    // 合并特定监听器和全局监听器
    const allListeners = [...listeners, ...this.globalListeners];

    // 异步执行所有监听器
    const promises = allListeners.map(async (handler) => {
      try {
        await Promise.race([
          handler(event),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Handler timeout')), this.asyncTimeout)
          )
        ]);
      } catch (error) {
        console.error(`[EventBus] Error in handler for ${eventType}:`, error);
      }
    });

    await Promise.allSettled(promises);
  }

  /**
   * 发布事件（不等待处理完成）
   */
  emitAsync(eventType: RealtimeEventType, data: any): void {
    this.emit(eventType, data).catch(error => {
      console.error(`[EventBus] Async emit error for ${eventType}:`, error);
    });
  }

  /**
   * 添加到历史记录
   */
  private addToHistory(event: RealtimeEvent): void {
    this.eventHistory.push(event);

    // 保持历史记录大小
    if (this.eventHistory.length > this.maxHistorySize) {
      this.eventHistory.shift();
    }
  }

  /**
   * 获取历史事件
   */
  getHistory(eventType?: RealtimeEventType, limit?: number): RealtimeEvent[] {
    let history = this.eventHistory;

    if (eventType) {
      history = history.filter(e => e.type === eventType);
    }

    if (limit) {
      history = history.slice(-limit);
    }

    return history;
  }

  /**
   * 清空历史记录
   */
  clearHistory(): void {
    this.eventHistory = [];
  }

  /**
   * 获取监听器数量
   */
  getListenerCount(eventType: RealtimeEventType): number {
    const listeners = this.listeners.get(eventType);
    return listeners ? listeners.size : 0;
  }

  /**
   * 获取所有事件类型的监听器数量
   */
  getAllListenerCounts(): Map<RealtimeEventType, number> {
    const counts = new Map<RealtimeEventType, number>();
    this.listeners.forEach((listeners, type) => {
      counts.set(type, listeners.size);
    });
    return counts;
  }

  /**
   * 移除所有监听器
   */
  removeAllListeners(eventType?: RealtimeEventType): void {
    if (eventType) {
      this.listeners.delete(eventType);
    } else {
      this.listeners.clear();
      this.globalListeners.clear();
    }
  }

  /**
   * 销毁事件总线
   */
  destroy(): void {
    this.removeAllListeners();
    this.clearHistory();
  }
}

/**
 * 创建全局事件总线实例
 */
export const globalEventBus = new EventBus({
  maxListeners: 200,
  asyncTimeout: 10000
});
