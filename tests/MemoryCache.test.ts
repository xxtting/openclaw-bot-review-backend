/**
 * MemoryCache 单元测试
 * 
 * @author Backend Developer - 核芯
 */

import { MemoryCache } from '../src/cache/MemoryCache';

describe('MemoryCache', () => {
  let cache: MemoryCache<string>;

  beforeEach(() => {
    cache = new MemoryCache<string>(1000, 100); // 1秒TTL，100ms清理间隔
  });

  afterEach(() => {
    cache.destroy();
  });

  describe('set and get', () => {
    it('should set and get a value', () => {
      cache.set('key1', 'value1');
      expect(cache.get('key1')).toBe('value1');
    });

    it('should return undefined for non-existent key', () => {
      expect(cache.get('nonexistent')).toBeUndefined();
    });

    it('should return undefined for expired key', async () => {
      const shortCache = new MemoryCache<string>(100); // 100ms TTL
      shortCache.set('key1', 'value1');
      
      await new Promise(resolve => setTimeout(resolve, 150));
      
      expect(shortCache.get('key1')).toBeUndefined();
      shortCache.destroy();
    });
  });

  describe('has', () => {
    it('should return true for existing key', () => {
      cache.set('key1', 'value1');
      expect(cache.has('key1')).toBe(true);
    });

    it('should return false for non-existent key', () => {
      expect(cache.has('nonexistent')).toBe(false);
    });
  });

  describe('delete', () => {
    it('should delete a key', () => {
      cache.set('key1', 'value1');
      expect(cache.delete('key1')).toBe(true);
      expect(cache.get('key1')).toBeUndefined();
    });

    it('should return false for non-existent key', () => {
      expect(cache.delete('nonexistent')).toBe(false);
    });
  });

  describe('clear', () => {
    it('should clear all keys', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      cache.clear();
      expect(cache.size()).toBe(0);
    });
  });

  describe('size', () => {
    it('should return correct size', () => {
      expect(cache.size()).toBe(0);
      cache.set('key1', 'value1');
      expect(cache.size()).toBe(1);
      cache.set('key2', 'value2');
      expect(cache.size()).toBe(2);
    });
  });

  describe('keys', () => {
    it('should return all keys', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      const keys = cache.keys();
      expect(keys).toContain('key1');
      expect(keys).toContain('key2');
    });
  });

  describe('values', () => {
    it('should return all values', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      const values = cache.values();
      expect(values).toContain('value1');
      expect(values).toContain('value2');
    });
  });

  describe('cleanup', () => {
    it('should remove expired items', async () => {
      const shortCache = new MemoryCache<string>(50);
      shortCache.set('key1', 'value1');
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const cleaned = shortCache.cleanup();
      expect(cleaned).toBe(1);
      expect(shortCache.get('key1')).toBeUndefined();
      shortCache.destroy();
    });
  });

  describe('getStats', () => {
    it('should return correct stats', () => {
      cache.set('key1', 'value1');
      cache.set('key2', 'value2');
      
      const stats = cache.getStats();
      expect(stats.size).toBe(2);
      expect(stats.expired).toBe(0);
      expect(stats.keys).toContain('key1');
      expect(stats.keys).toContain('key2');
    });
  });

  describe('TTL override', () => {
    it('should use custom TTL for specific keys', async () => {
      const shortCache = new MemoryCache<string>(5000); // 默认5秒
      shortCache.set('key1', 'value1', 100); // 但这个键1秒过期
      
      await new Promise(resolve => setTimeout(resolve, 150));
      
      expect(shortCache.get('key1')).toBeUndefined();
      shortCache.destroy();
    });
  });
});
