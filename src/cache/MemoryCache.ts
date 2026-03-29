/**
 * MemoryCache - 内存缓存类
 * 
 * 功能：
 * - 使用Map存储键值对
 * - 支持TTL（Time To Live）自动过期
 * - 定期清理过期条目
 * 
 * @author Backend Developer - 核芯
 */

interface CacheItem<T> {
  value: T;
  expiresAt: number;
}

export class MemoryCache<T = any> {
  private cache: Map<string, CacheItem<T>>;
  private defaultTTL: number;
  private cleanupTimer?: NodeJS.Timeout;
  private cleanupInterval: number;

  /**
   * 构造函数
   * @param defaultTTL 默认过期时间（毫秒），默认5000ms（5秒）
   * @param cleanupInterval 清理间隔（毫秒），默认1000ms
   */
  constructor(defaultTTL: number = 5000, cleanupInterval: number = 1000) {
    this.cache = new Map();
    this.defaultTTL = defaultTTL;
    this.cleanupInterval = cleanupInterval;
    
    // 启动定时清理任务
    this.startCleanup();
  }

  /**
   * 设置缓存
   * @param key 键
   * @param value 值
   * @param ttl 过期时间（毫秒），可选，默认使用构造函数的defaultTTL
   */
  set(key: string, value: T, ttl?: number): void {
    const expiresAt = Date.now() + (ttl || this.defaultTTL);
    this.cache.set(key, { value, expiresAt });
  }

  /**
   * 获取缓存
   * @param key 键
   * @returns 值，如果不存在或已过期则返回undefined
   */
  get(key: string): T | undefined {
    const item = this.cache.get(key);
    
    if (!item) {
      return undefined;
    }

    // 检查是否过期
    if (Date.now() > item.expiresAt) {
      this.cache.delete(key);
      return undefined;
    }

    return item.value;
  }

  /**
   * 检查键是否存在且未过期
   * @param key 键
   * @returns 是否存在
   */
  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  /**
   * 删除缓存
   * @param key 键
   * @returns 是否删除成功
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * 清空所有缓存
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * 获取缓存大小所有（包括可能过期的）
   * @returns 缓存条目数
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * 获取所有有效的键
   * @returns 键数组
   */
  keys(): string[] {
    this.cleanup(); // 先清理过期条目
    return Array.from(this.cache.keys());
  }

  /**
   * 获取所有有效的值
   * @returns 值数组
   */
  values(): T[] {
    this.cleanup(); // 先清理过期条目
    return Array.from(this.cache.values()).map(item => item.value);
  }

  /**
   * 手动清理过期条目
   * @returns 清理的条目数
   */
  cleanup(): number {
    const now = Date.now();
    let cleanedCount = 0;

    for (const [key, item] of this.cache.entries()) {
      if (now > item.expiresAt) {
        this.cache.delete(key);
        cleanedCount++;
      }
    }

    return cleanedCount;
  }

  /**
   * 启动定时清理任务
   */
  private startCleanup(): void {
    if (this.cleanupTimer) {
      return;
    }

    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.cleanupInterval);
  }

  /**
   * 停止定时清理任务
   */
  stopCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
  }

  /**
   * 销毁缓存实例，停止清理任务
   */
  destroy(): void {
    this.stopCleanup();
    this.clear();
  }

  /**
   * 获取缓存统计信息
   * @returns 统计信息对象
   */
  getStats(): {
    size: number;
    expired: number;
    keys: string[];
  } {
    const now = Date.now();
    let expiredCount = 0;
    const validKeys: string[] = [];

    for (const [key, item] of this.cache.entries()) {
      if (now > item.expiresAt) {
        expiredCount++;
      } else {
        validKeys.push(key);
      }
    }

    return {
      size: this.cache.size,
      expired: expiredCount,
      keys: validKeys
    };
  }
}

// 创建默认实例，TTL 5秒
export const defaultCache = new MemoryCache(5000);
