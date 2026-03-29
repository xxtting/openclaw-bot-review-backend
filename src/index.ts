/**
 * Application - 应用主程序
 * 
 * 功能：
 * - 初始化所有服务
 * - 协调各模块工作
 * - 提供统一生命周期管理
 * 
 * @author Backend Developer - 核芯
 */

import { ConfigManager, createConfigManager } from './data/ConfigManager';
import { FileDataSource } from './data/DataSource';
import { SessionAnalytics } from './data/SessionAnalytics';
import { AlertEngine, MemoryAlertStorage } from './alerts/AlertEngine';
import { EventBus, globalEventBus } from './real-time/EventBus';
import { RealtimeServer, globalRealtimeServer } from './real-time/RealtimeServer';
import { ApiServer } from './api/ApiServer';

export interface ApplicationOptions {
  configDir?: string;
  dataDir?: string;
  apiPort?: number;
  wsPort?: number;
}

export class Application {
  private configManager?: ConfigManager;
  private dataSource?: FileDataSource;
  private analytics?: SessionAnalytics;
  private alertEngine?: AlertEngine;
  private eventBus: EventBus;
  private realtimeServer: RealtimeServer;
  private apiServer?: ApiServer;

  private isRunning = false;

  constructor(options: ApplicationOptions = {}) {
    this.eventBus = globalEventBus;
    this.realtimeServer = globalRealtimeServer;
  }

  /**
   * 初始化应用
   */
  async initialize(options: ApplicationOptions = {}): Promise<void> {
    console.log('[Application] Initializing...');

    try {
      // 1. 初始化配置管理器
      console.log('[Application] Initializing ConfigManager...');
      this.configManager = await createConfigManager(options.configDir || '~/.openclaw/config');

      // 2. 初始化数据源
      console.log('[Application] Initializing DataSource...');
      this.dataSource = new FileDataSource(options.dataDir || './data');
      await this.dataSource.initialize();

      // 3. 初始化会话分析
      console.log('[Application] Initializing SessionAnalytics...');
      this.analytics = new SessionAnalytics();

      // 4. 初始化告警引擎
      console.log('[Application] Initializing AlertEngine...');
      const alertStorage = new MemoryAlertStorage();
      this.alertEngine = new AlertEngine({
        storage: alertStorage,
        checkInterval: 5000
      }, this.eventBus);
      await this.alertEngine.initialize();

      // 5. 初始化实时服务器
      console.log('[Application] Initializing RealtimeServer...');
      await this.realtimeServer.start(options.wsPort || 8080);

      // 6. 初始化 API 服务器
      console.log('[Application] Initializing ApiServer...');
      this.apiServer = new ApiServer(
        this.dataSource,
        this.analytics,
        this.alertEngine,
        this.realtimeServer,
        { port: options.apiPort || 3000 }
      );

      // 7. 设置事件监听
      this.setupEventListeners();

      console.log('[Application] Initialization complete');
    } catch (error) {
      console.error('[Application] Initialization failed:', error);
      throw error;
    }
  }

  /**
   * 启动应用
   */
  async start(): Promise<void> {
    if (this.isRunning) {
      console.log('[Application] Already running');
      return;
    }

    console.log('[Application] Starting...');

    try {
      // 启动 API 服务器
      if (this.apiServer) {
        await this.apiServer.start();
      }

      this.isRunning = true;
      console.log('[Application] Started successfully');

      // 处理进程退出
      process.on('SIGINT', () => this.stop());
      process.on('SIGTERM', () => this.stop());
    } catch (error) {
      console.error('[Application] Start failed:', error);
      throw error;
    }
  }

  /**
   * 停止应用
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      console.log('[Application] Not running');
      return;
    }

    console.log('[Application] Stopping...');

    try {
      // 停止 API 服务器
      if (this.apiServer) {
        await this.apiServer.stop();
      }

      // 停止实时服务器
      await this.realtimeServer.stop();

      // 停止告警引擎
      if (this.alertEngine) {
        this.alertEngine.stop();
      }

      // 停止配置管理器
      if (this.configManager) {
        this.configManager.destroy();
      }

      // 关闭数据源
      if (this.dataSource) {
        await this.dataSource.close();
      }

      // 销毁事件总线
      this.eventBus.destroy();

      this.isRunning = false;
      console.log('[Application] Stopped successfully');
    } catch (error) {
      console.error('[Application] Stop failed:', error);
      throw error;
    }
  }

  /**
   * 获取应用状态
   */
  getStatus(): {
    isRunning: boolean;
    uptime: number;
    modules: Record<string, any>;
  } {
    return {
      isRunning: this.isRunning,
      uptime: this.isRunning ? Date.now() : 0,
      modules: {
        configManager: this.configManager ? this.configManager.getConfigStats() : null,
        dataSource: this.dataSource?.healthCheck() || false,
        analytics: !!this.analytics,
        alertEngine: !!this.alertEngine,
        realtimeServer: this.realtimeServer.getConnectionStats(),
        apiServer: !!this.apiServer
      }
    };
  }

  /**
   * 设置事件监听
   */
  private setupEventListeners(): void {
    // Gateway 状态变化
    this.eventBus.on('gateway_status', async (event) => {
      // 更新数据源
      if (this.dataSource) {
        await this.dataSource.updateGatewayStatus(event.data);
      }

      // 更新告警引擎上下文
      if (this.alertEngine) {
        this.alertEngine.updateContext({ gatewayStatus: event.data });
      }
    });

    // 会话创建
    this.eventBus.on('session_created', async (event) => {
      if (this.analytics) {
        this.analytics.addSession(event.data);
      }
    });

    // 消息发送
    this.eventBus.on('message_sent', async (event) => {
      if (this.analytics) {
        this.analytics.addMessage(event.data);
      }
    });

    // 配置变更
    this.eventBus.on('config_changed', async (event) => {
      console.log('[Application] Config changed:', event.data);
    });

    // 告警触发
    this.eventBus.on('alert_triggered', (event) => {
      console.log('[Application] Alert triggered:', event.data);
    });
  }
}

/**
 * 创建应用实例
 */
export async function createApplication(options?: ApplicationOptions): Promise<Application> {
  const app = new Application(options);
  await app.initialize(options);
  return app;
}

// 主程序入口
async function main() {
  const app = await createApplication({
    configDir: process.env.CONFIG_DIR || '~/.openclaw/config',
    dataDir: process.env.DATA_DIR || './data',
    apiPort: parseInt(process.env.API_PORT || '3000'),
    wsPort: parseInt(process.env.WS_PORT || '8080')
  });

  await app.start();

  console.log('[Application] Running. Press Ctrl+C to stop.');
}

main().catch(error => {
  console.error('[Application] Fatal error:', error);
  process.exit(1);
});

export default Application;
