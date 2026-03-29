/**
 * EventBus 单元测试
 * 
 * @author Backend Developer - 核芯
 */

import { EventBus } from '../src/real-time/EventBus';
import { RealtimeEventType } from '../src/types';

describe('EventBus', () => {
  let eventBus: EventBus;

  beforeEach(() => {
    eventBus = new EventBus({
      maxListeners: 100,
      asyncTimeout: 5000
    });
  });

  afterEach(() => {
    eventBus.destroy();
  });

  describe('Event Subscription', () => {
    it('should subscribe to events', (done) => {
      eventBus.on('test_event', (event) => {
        expect(event.type).toBe('test_event');
        done();
      });

      eventBus.emit('test_event', { data: 'test' });
    });

    it('should handle multiple subscribers', () => {
      let count = 0;

      eventBus.on('test_event', () => count++);
      eventBus.on('test_event', () => count++);
      eventBus.on('test_event', () => count++);

      eventBus.emit('test_event', {});

      expect(count).toBe(3);
    });

    it('should return unsubscribe function', () => {
      let count = 0;
      const handler = () => count++;

      const unsubscribe = eventBus.on('test_event', handler);
      unsubscribe();

      eventBus.emit('test_event', {});

      expect(count).toBe(0);
    });

    it('should subscribe once', () => {
      let count = 0;
      eventBus.once('test_event', () => count++);

      eventBus.emit('test_event', {});
      eventBus.emit('test_event', {});

      expect(count).toBe(1);
    });

    it('should subscribe to any event', () => {
      let receivedTypes: RealtimeEventType[] = [];

      eventBus.onAny((event) => {
        receivedTypes.push(event.type);
      });

      eventBus.emit('event_a', {});
      eventBus.emit('event_b', {});

      expect(receivedTypes).toContain('event_a');
      expect(receivedTypes).toContain('event_b');
    });
  });

  describe('Event Emission', () => {
    it('should include timestamp in events', async () => {
      const beforeTime = Date.now();
      let eventTime: number = 0;

      eventBus.on('test_event', (event) => {
        eventTime = event.timestamp;
      });

      await eventBus.emit('test_event', { data: 'test' });

      expect(eventTime).toBeGreaterThanOrEqual(beforeTime);
      expect(eventTime).toBeLessThanOrEqual(Date.now());
    });

    it('should handle async handlers', async () => {
      let completed = false;

      eventBus.on('test_event', async () => {
        await new Promise(resolve => setTimeout(resolve, 50));
        completed = true;
      });

      await eventBus.emit('test_event', {});

      expect(completed).toBe(true);
    });

    it('should emit without waiting', () => {
      let count = 0;
      eventBus.on('test_event', () => count++);

      eventBus.emitAsync('test_event', {});

      // 异步发射，不等待
      expect(count).toBe(0);
    });
  });

  describe('Error Handling', () => {
    it('should not throw when handler throws', async () => {
      eventBus.on('test_event', () => {
        throw new Error('Handler error');
      });

      // 不应该抛出
      await expect(eventBus.emit('test_event', {})).resolves.not.toThrow();
    });

    it('should continue processing after handler error', async () => {
      let count = 0;

      eventBus.on('test_event', () => {
        count++;
      });

      eventBus.on('test_event', () => {
        throw new Error('Error in second handler');
      });

      eventBus.on('test_event', () => {
        count++;
      });

      await eventBus.emit('test_event', {});

      // 前后的处理器应该正常执行
      expect(count).toBe(2);
    });
  });

  describe('Event History', () => {
    it('should record event history', async () => {
      eventBus.emit('event_1', { data: 1 });
      eventBus.emit('event_2', { data: 2 });

      const history = eventBus.getHistory();

      expect(history).toHaveLength(2);
      expect(history[0].type).toBe('event_1');
      expect(history[1].type).toBe('event_2');
    });

    it('should filter history by event type', async () => {
      eventBus.emit('event_a', {});
      eventBus.emit('event_b', {});
      eventBus.emit('event_a', {});

      const history = eventBus.getHistory('event_a');

      expect(history).toHaveLength(2);
      expect(history.every(e => e.type === 'event_a')).toBe(true);
    });

    it('should limit history size', async () => {
      const customBus = new EventBus({ maxListeners: 10 });
      customBus['maxHistorySize'] = 5;

      for (let i = 0; i < 10; i++) {
        await customBus.emit('test', { index: i });
      }

      const history = customBus.getHistory();
      expect(history.length).toBeLessThanOrEqual(5);

      customBus.destroy();
    });

    it('should clear history', async () => {
      eventBus.emit('event_1', {});
      eventBus.emit('event_2', {});

      eventBus.clearHistory();

      const history = eventBus.getHistory();
      expect(history).toHaveLength(0);
    });
  });

  describe('Listener Management', () => {
    it('should return listener count', () => {
      eventBus.on('test_event', () => {});
      eventBus.on('test_event', () => {});

      const count = eventBus.getListenerCount('test_event');

      expect(count).toBe(2);
    });

    it('should return all listener counts', () => {
      eventBus.on('event_a', () => {});
      eventBus.on('event_a', () => {});
      eventBus.on('event_b', () => {});

      const counts = eventBus.getAllListenerCounts();

      expect(counts.get('event_a')).toBe(2);
      expect(counts.get('event_b')).toBe(1);
    });

    it('should remove all listeners', () => {
      eventBus.on('event_a', () => {});
      eventBus.on('event_b', () => {});

      eventBus.removeAllListeners();

      expect(eventBus.getListenerCount('event_a')).toBe(0);
      expect(eventBus.getListenerCount('event_b')).toBe(0);
    });

    it('should remove listeners for specific event', () => {
      eventBus.on('event_a', () => {});
      eventBus.on('event_a', () => {});
      eventBus.on('event_b', () => {});

      eventBus.removeAllListeners('event_a');

      expect(eventBus.getListenerCount('event_a')).toBe(0);
      expect(eventBus.getListenerCount('event_b')).toBe(1);
    });
  });
});
