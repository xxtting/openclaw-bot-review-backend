/**
 * ConfigManager - 配置文件管理器
 * 
 * 功能：
 * - 读取和解析配置文件（支持JSON、YAML、JSONC）
 * - 配置缓存和自动刷新
 * - 监听配置文件变化
 * - 类型安全的配置访问
 * 
 * @author Backend Developer - 核芯
 */

import fs from 'fs/promises';
import path from 'path';
import { MemoryCache } from '../cache/MemoryCache';
import { FileWatcher, createConfigWatcher } from '../watcher/FileWatcher';

export interface ConfigManagerOptions {
  configDir: string;
  cacheTTL?: number;
  enableWatch?: boolean;
}

export interface BotConfigs {
  bots: Record<string, any>;
  plugins: Record<string, any>;
  skills: Record<string, any>;
}

export class ConfigManager {
  private configDir: string;
  private cache: MemoryCache<any>;
  private watcher?: FileWatcher;
  private configFiles: Map<string, number> = new Map(); // 文件路径 -> mtime
  private isWatching: boolean = false;

  constructor(options: ConfigManagerOptions) {
    this.configDir = options.configDir;
    this.cache = new MemoryCache(options.cacheTTL || 5000);

    if (options.enableWatch) {
      this.setupWatcher();
    }
  }

  /**
   * 初始化配置管理器
   */
  async initialize(): Promise<void> {
    // 确保配置目录存在
    try {
      await fs.access(this.configDir);
    } catch {
      await fs.mkdir(this.configDir, { recursive: true });
    }

    // 预加载所有配置文件
    await this.loadAllConfigs();

    console.log('[ConfigManager] Initialized with config dir:', this.configDir);
  }

  /**
   * 获取配置
   * @param key 配置键（支持点号分隔，如 'bots.mybot.enabled'）
   * @param defaultValue 默认值
   */
  async get<T = any>(key: string, defaultValue?: T): Promise<T> {
    const cacheKey = `config:${key}`;
    const cached = this.cache.get<T>(cacheKey);

    if (cached !== undefined) {
      return cached;
    }

    // 从文件系统加载
    const value = await this.loadFromPath(key);
    const result = value !== undefined ? value : defaultValue;

    // 缓存结果
    if (result !== undefined) {
      this.cache.set(cacheKey, result);
    }

    return result as T;
  }

  /**
   * 获取所有机器人配置
   */
  async getBots(): Promise<Record<string, any>> {
    return this.get('bots', {});
  }

  /**
   * 获取特定机器人的配置
   * @param botId 机器人ID
   */
  async getBotConfig(botId: string): Promise<any> {
    const bots = await this.getBots();
    return bots[botId];
  }

  /**
   * 获取所有插件配置
   */
  async getPlugins(): Promise<Record<string, any>> {
    return this.get('plugins', {});
  }

  /**
   * 获取所有技能配置
   */
  async getSkills(): Promise<Record<string, any>> {
    return this.get('skills', {});
  }

  /**
   * 重新加载配置
   * @param key 配置键
   */
  async reload(key: string): Promise<void> {
    // 清除缓存
    const cacheKey = `config:${key}`;
    this.cache.delete(cacheKey);

    // 重新加载
    await this.get(key);
  }

  /**
   * 重新加载所有配置
   */
  async reloadAll(): Promise<void> {
    this.cache.clear();
    await this.loadAllConfigs();
  }

  /**
   * 加载所有配置文件
   */
  private async loadAllConfigs(): Promise<void> {
    const files = await fs.readdir(this.configDir);
    
    for (const file of files) {
      if (this.isConfigFile(file)) {
        const filePath = path.join(this.configDir, file);
        await this.loadConfigFile(filePath);
      }
    }
  }

  /**
   * 加载单个配置文件
   */
  private async loadConfigFile(filePath: string): Promise<any> {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const ext = path.extname(filePath);

      let config: any;
      
      if (ext === '.json' || ext === '.jsonc') {
        // 去除JSONC注释
        const cleanContent = ext === '.jsonc' 
          ? content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*/g, '')
          : content;
        config = JSON.parse(cleanContent);
      } else if (ext === '.yaml' || ext === '.yml') {
        // 需要安装js-yaml: npm install js-yaml
        // const yaml = await import('js-yaml');
        // config = yaml.load(content);
        throw new Error('YAML support requires js-yaml package');
      } else {
        throw new Error(`Unsupported config file type: ${ext}`);
      }

      // 记录文件修改时间
      const stats = await fs.stat(filePath);
      this.configFiles.set(filePath, stats.mtimeMs);

      // 缓存配置
      const configName = path.basename(filePath, ext);
      this.cache.set(`config:${configName}`, config);

      return config;
    } catch (error) {
      console.error(`[ConfigManager] Failed to load config ${filePath}:`, error);
      throw error;
    }
  }

  /**
   * 从文件路径加载配置
   */
  private async loadFromPath(key: string): Promise<any> {
    // 尝试直接加载文件
    const filePath = path.join(this.configDir, `${key}.json`);
    
    try {
      return await this.loadConfigFile(filePath);
    } catch {
      // 如果文件不存在，尝试解析嵌套路径
      const parts = key.split('.');
      if (parts.length > 1) {
        const rootKey = parts[0];
        const root = await this.get(rootKey);
        
        let value = root;
        for (let i = 1; i < parts.length; i++) {
          if (value && typeof value === 'object') {
            value = value[parts[i]];
          } else {
            return undefined;
          }
        }
        return value;
      }
      return undefined;
    }
  }

  /**
   * 检查是否为配置文件
   */
  private isConfigFile(filename: string): boolean {
    const ext = path.extname(filename);
    return ['.json', '.jsonc', '.yaml', '.yml'].includes(ext);
  }

  /**
   * 设置文件监听器
   */
  private setupWatcher(): void {
    this.watcher = createConfigWatcher(this.configDir, async (config) => {
      console.log('[ConfigManager] Config changed, reloading...');
      await this.reloadAll();
    });

    this.watcher.start();
    this.isWatching = true;
  }

  /**
   * 停止监听
   */
  stopWatching(): void {
    if (this.watcher) {
      this.watcher.stop();
      this.isWatching = false;
    }
  }

  /**
   * 清理资源
   */
  destroy(): void {
    this.stopWatching();
    this.cache.destroy();
  }

  /**
   * 获取统计信息
   */
    getConfigStats(): {
      cacheSize: number;
      watchedFiles: number;
      isWatching: boolean;
    } {
    return {
      cacheSize: this.cache.size(),
      watchedFiles: this.configFiles.size,
      isWatching: this.isWatching
    };
  }
}

/**
 * 创建默认配置管理器
 */
export async function createConfigManager(
  configDir: string = '~/.openclaw/config'
): Promise<ConfigManager> {
  // 展开波浪号路径
  const expandedDir = configDir.replace(/^~/, process.env.HOME || '');
  
  const manager = new ConfigManager({
    configDir: expandedDir,
    cacheTTL: 10000, // 10秒缓存
    enableWatch: true
  });

  await manager.initialize();
  return manager;
}
