/**
 * FileWatcher - 文件监听器
 * 
 * 功能：
 * - 使用chokidar监听文件和目录变化
 * - 支持添加、修改、删除事件
 * - 提供防抖机制避免频繁触发
 * 
 * @author Backend Developer - 核芯
 */

import chokidar from 'chokidar';

export type FileEventType = 'add' | 'change' | 'unlink' | 'addDir' | 'unlinkDir';

export interface FileWatcherOptions {
  // 监听路径
  path: string | string[];
  // 是否监听子目录
  recursive?: boolean;
  // 忽略模式
  ignored?: RegExp | ((path: string) => boolean) | string | string[];
  // 防抖延迟（毫秒）
  debounceDelay?: number;
  // 是否在启动时触发add事件
  ignoreInitial?: boolean;
  // 监听轮询间隔（毫秒），用于网络文件系统
  usePolling?: boolean;
  // 轮询间隔
  interval?: number;
}

export interface FileEvent {
  type: FileEventType;
  path: string;
  stats?: import('fs').Stats;
  timestamp: number;
}

export type FileEventHandler = (event: FileEvent) => void | Promise<void>;

export class FileWatcher {
  private watcher: chokidar.FSWatcher | null = null;
  private handlers: Map<FileEventType, FileEventHandler[]> = new Map();
  private debounceTimers: Map<string, NodeJS.Timeout> = new Map();
  private options: Required<FileWatcherOptions>;
  private isWatching: boolean = false;

  constructor(options: FileWatcherOptions) {
    this.options = {
      path: options.path,
      recursive: options.recursive ?? true,
      ignored: options.ignored,
      debounceDelay: options.debounceDelay ?? 100,
      ignoreInitial: options.ignoreInitial ?? false,
      usePolling: options.usePolling ?? false,
      interval: options.interval ?? 100
    };

    // 初始化事件处理器映射
    const eventTypes: FileEventType[] = ['add', 'change', 'unlink', 'addDir', 'unlinkDir'];
    eventTypes.forEach(type => {
      this.handlers.set(type, []);
    });
  }

  /**
   * 开始监听
   */
  start(): void {
    if (this.isWatching) {
      return;
    }

    const watchOptions: chokidar.WatchOptions = {
      persistent: true,
      ignoreInitial: this.options.ignoreInitial,
      ignored: this.options.ignored,
      usePolling: this.options.usePolling,
      interval: this.options.interval
    };

    this.watcher = chokidar.watch(this.options.path, watchOptions);

    // 绑定事件
    this.watcher
      .on('add', (path, stats) => this.handleEvent('add', path, stats))
      .on('change', (path, stats) => this.handleEvent('change', path, stats))
      .on('unlink', (path) => this.handleEvent('unlink', path))
      .on('addDir', (path, stats) => this.handleEvent('addDir', path, stats))
      .on('unlinkDir', (path) => this.handleEvent('unlinkDir', path))
      .on('error', (error) => {
        console.error('[FileWatcher] Error:', error);
      })
      .on('ready', () => {
        this.isWatching = true;
        console.log('[FileWatcher] Ready, watching:', this.options.path);
      });
  }

  /**
   * 停止监听
   */
  stop(): void {
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
      this.isWatching = false;
    }

    // 清理所有防抖定时器
    this.debounceTimers.forEach(timer => clearTimeout(timer));
    this.debounceTimers.clear();
  }

  /**
   * 添加事件处理器
   * @param eventType 事件类型
   * @param handler 处理函数
   */
  on(eventType: FileEventType, handler: FileEventHandler): this {
    const handlers = this.handlers.get(eventType) || [];
    handlers.push(handler);
    this.handlers.set(eventType, handlers);
    return this;
  }

  /**
   * 移除事件处理器
   * @param eventType 事件类型
   * @param handler 处理函数
   */
  off(eventType: FileEventType, handler: FileEventHandler): this {
    const handlers = this.handlers.get(eventType) || [];
    const index = handlers.indexOf(handler);
    if (index > -1) {
      handlers.splice(index, 1);
    }
    return this;
  }

  /**
   * 处理文件事件
   * @param eventType 事件类型
   * @param path 文件路径
   * @param stats 文件统计信息
   */
  private handleEvent(
    eventType: FileEventType,
    path: string,
    stats?: import('fs').Stats
  ): void {
    // 对于change事件，使用防抖
    if (eventType === 'change') {
      this.debounce('change', path, () => {
        this.emit(eventType, { type: eventType, path, stats, timestamp: Date.now() });
      });
    } else {
      this.emit(eventType, { type: eventType, path, stats, timestamp: Date.now() });
    }
  }

  /**
   * 防抖处理
   * @param key 防抖键
   * @param path 文件路径
   * @param callback 回调函数
   */
  private debounce(key: string, path: string, callback: () => void): void {
    const debounceKey = `${key}:${path}`;
    
    // 清除之前的定时器
    if (this.debounceTimers.has(debounceKey)) {
      clearTimeout(this.debounceTimers.get(debounceKey)!);
    }

    // 设置新的定时器
    const timer = setTimeout(() => {
      callback();
      this.debounceTimers.delete(debounceKey);
    }, this.options.debounceDelay);

    this.debounceTimers.set(debounceKey, timer);
  }

  /**
   * 触发事件
   * @param eventType 事件类型
   * @param event 事件对象
   */
  private async emit(eventType: FileEventType, event: FileEvent): Promise<void> {
    const handlers = this.handlers.get(eventType) || [];
    
    for (const handler of handlers) {
      try {
        await handler(event);
      } catch (error) {
        console.error(`[FileWatcher] Handler error for ${eventType}:`, error);
      }
    }
  }

  /**
   * 获取监听的路径
   */
  getWatchedPaths(): string[] {
    if (!this.watcher) {
      return [];
    }
    return Object.keys(this.watcher.getWatched());
  }

  /**
   * 添加监听路径
   * @param path 路径
   */
  addPath(path: string): void {
    if (this.watcher) {
      this.watcher.add(path);
    }
  }

  /**
   * 移除监听路径
   * @param path 路径
   */
  unwatch(path: string): void {
    if (this.watcher) {
      this.watcher.unwatch(path);
    }
  }

  /**
   * 检查是否正在监听
   */
  isActive(): boolean {
    return this.isWatching;
  }
}

/**
 * 创建配置文件监听器（工厂方法）
 * 
 * @param configPath 配置文件路径
 * @param onChange 配置变化回调
 * @returns FileWatcher实例
 */
export function createConfigWatcher(
  configPath: string,
  onChange: (config: any) => void | Promise<void>
): FileWatcher {
  const watcher = new FileWatcher({
    path: configPath,
    debounceDelay: 200,
    ignoreInitial: true
  });

  watcher.on('change', async (event) => {
    try {
      // 动态导入配置（假设是JSON或JS模块）
      const config = await importConfig(event.path);
      await onChange(config);
    } catch (error) {
      console.error('[ConfigWatcher] Failed to load config:', error);
    }
  });

  return watcher;
}

/**
 * 动态导入配置文件
 * @param path 配置文件路径
 * @returns 配置对象
 */
async function importConfig(path: string): Promise<any> {
  const fs = await import('fs/promises');
  const content = await fs.readFile(path, 'utf-8');
  
  if (path.endsWith('.json')) {
    return JSON.parse(content);
  } else if (path.endsWith('.js') || path.endsWith('.ts')) {
    // 注意：生产环境中应谨慎使用动态导入
    // 这里仅为示例，实际使用时需要考虑安全性和模块缓存
    const module = await import(path);
    return module.default || module;
  } else {
    throw new Error(`Unsupported config file type: ${path}`);
  }
}

/**
 * 替代轮询机制的文件监听器
 * 
 * 使用示例：
 * ```typescript
 * const watcher = createConfigWatcher('./config.json', async (config) => {
 *   console.log('Config updated:', config);
 *   // 更新应用配置
 * });
 * 
 * watcher.start();
 * ```
 */
export default FileWatcher;
