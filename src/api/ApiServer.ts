/**
 * ApiServer - API 服务器
 * 
 * 功能：
 * - RESTful API 路由
 * - 请求验证和错误处理
 * - 分页和过滤支持
 * - 限流和防抖
 * 
 * @author Backend Developer - 核芯
 */

import { IncomingMessage, ServerResponse, createServer } from 'http';
import { parse } from 'url';
import { IDataSource } from '../data/DataSource';
import { SessionAnalytics } from '../data/SessionAnalytics';
import { AlertEngine } from '../alerts/AlertEngine';
import { RealtimeServer } from '../real-time/RealtimeServer';
import {
  ApiResponse,
  Session,
  Message,
  BotConfig,
  Skill,
  AlertRule,
  AlertHistory,
  GatewayStatus,
  SessionFilter,
  SkillFilter,
  PaginationParams
} from '../types';

export interface ApiServerOptions {
  port?: number;
  prefix?: string;
  corsOrigins?: string[];
  rateLimit?: number; // 每分钟请求数
}

interface RouteHandler {
  method: string;
  path: RegExp;
  handler: (req: IncomingMessage, res: ServerResponse, params: any) => Promise<void>;
}

export class ApiServer {
  private port: number;
  private prefix: string;
  private corsOrigins: string[];
  private rateLimit: number;
  private dataSource: IDataSource;
  private analytics: SessionAnalytics;
  private alertEngine: AlertEngine;
  private realtimeServer: RealtimeServer;
  private routes: RouteHandler[] = [];
  private server?: any;
  private requestCounts: Map<string, number> = new Map();

  constructor(
    dataSource: IDataSource,
    analytics: SessionAnalytics,
    alertEngine: AlertEngine,
    realtimeServer: RealtimeServer,
    options: ApiServerOptions = {}
  ) {
    this.dataSource = dataSource;
    this.analytics = analytics;
    this.alertEngine = alertEngine;
    this.realtimeServer = realtimeServer;

    this.port = options.port || 3000;
    this.prefix = options.prefix || '/api';
    this.corsOrigins = options.corsOrigins || ['*'];
    this.rateLimit = options.rateLimit || 100;

    this.setupRoutes();
  }

  /**
   * 设置路由
   */
  private setupRoutes(): void {
    // ==================== 健康检查 ====================
    this.get('/health', async (req, res) => {
      const healthy = await this.dataSource.healthCheck();
      this.json(res, {
        success: true,
        data: {
          status: healthy ? 'healthy' : 'unhealthy',
          timestamp: Date.now()
        },
        timestamp: Date.now()
      });
    });

    this.get('/status', async (req, res) => {
      const gatewayStatus = await this.dataSource.getGatewayStatus();
      const botStatuses = await this.dataSource.getAllBotStatuses();
      const sessionStats = this.analytics.getSessionStats();

      this.json(res, {
        success: true,
        data: {
          gateway: gatewayStatus,
          bots: botStatuses,
          sessions: sessionStats,
          timestamp: Date.now()
        },
        timestamp: Date.now()
      });
    });

    // ==================== 机器人相关 ====================
    this.get('/bots', async (req, res) => {
      const bots = await this.dataSource.getAllBots();
      this.json(res, {
        success: true,
        data: { bots },
        timestamp: Date.now()
      });
    });

    this.get('/bots/:id', async (req, res, params) => {
      const bot = await this.dataSource.getBotById(params.id);
      if (!bot) {
        return this.error(res, 'BOT_NOT_FOUND', 'Bot not found', 404);
      }
      this.json(res, {
        success: true,
        data: { bot },
        timestamp: Date.now()
      });
    });

    this.get('/bots/:id/status', async (req, res, params) => {
      const status = await this.dataSource.getBotStatus(params.id);
      if (!status) {
        return this.error(res, 'STATUS_NOT_FOUND', 'Bot status not found', 404);
      }
      this.json(res, {
        success: true,
        data: { status },
        timestamp: Date.now()
      });
    });

    // ==================== 模型相关 ====================
    this.get('/models', async (req, res) => {
      // TODO: 实现模型列表
      this.json(res, {
        success: true,
        data: { models: [] },
        timestamp: Date.now()
      });
    });

    this.get('/models/:id', async (req, res, params) => {
      // TODO: 实现模型详情
      this.json(res, {
        success: true,
        data: { model: null },
        timestamp: Date.now()
      });
    });

    // ==================== 会话相关 ====================
    this.get('/sessions', async (req, res) => {
      const { page = 1, pageSize = 20, ...filterParams } = this.parseQuery(req);

      const filter: SessionFilter = {};
      if (filterParams.botId) filter.botId = filterParams.botId;
      if (filterParams.channel) filter.channel = filterParams.channel;
      if (filterParams.status) filter.status = filterParams.status as any;
      if (filterParams.startTime) filter.startTime = parseInt(filterParams.startTime);
      if (filterParams.endTime) filter.endTime = parseInt(filterParams.endTime);
      if (filterParams.userId) filter.userId = filterParams.userId;
      if (filterParams.keyword) filter.keyword = filterParams.keyword;

      const pagination: PaginationParams = {
        page: parseInt(page),
        pageSize: parseInt(pageSize)
      };

      const result = await this.dataSource.getSessions(filter, pagination);
      this.json(res, {
        success: true,
        data: result,
        timestamp: Date.now()
      });
    });

    this.get('/sessions/:id', async (req, res, params) => {
      const session = await this.dataSource.getSessionById(params.id);
      if (!session) {
        return this.error(res, 'SESSION_NOT_FOUND', 'Session not found', 404);
      }
      this.json(res, {
        success: true,
        data: { session },
        timestamp: Date.now()
      });
    });

    this.get('/sessions/:id/messages', async (req, res, params) => {
      const { page = 1, pageSize = 50 } = this.parseQuery(req);
      const pagination: PaginationParams = {
        page: parseInt(page),
        pageSize: parseInt(pageSize)
      };

      const result = await this.dataSource.getMessages(params.id, pagination);
      this.json(res, {
        success: true,
        data: result,
        timestamp: Date.now()
      });
    });

    this.get('/sessions/stats', async (req, res) => {
      const filter = this.parseSessionFilter(req);
      const stats = this.analytics.getSessionStats(filter);
      this.json(res, {
        success: true,
        data: { stats },
        timestamp: Date.now()
      });
    });

    // ==================== 消息统计 ====================
    this.get('/messages/stats', async (req, res) => {
      const { startTime, endTime } = this.parseQuery(req);
      const stats = this.analytics.getMessageStats(
        startTime ? parseInt(startTime) : undefined,
        endTime ? parseInt(endTime) : undefined
      );
      this.json(res, {
        success: true,
        data: { stats },
        timestamp: Date.now()
      });
    });

    this.get('/messages/tokens', async (req, res) => {
      const { startTime, endTime } = this.parseQuery(req);
      const tokenUsage = this.analytics.getTokenUsage(
        startTime ? parseInt(startTime) : undefined,
        endTime ? parseInt(endTime) : undefined
      );
      this.json(res, {
        success: true,
        data: { tokenUsage },
        timestamp: Date.now()
      });
    });

    // ==================== 技能相关 ====================
    this.get('/skills', async (req, res) => {
      const { category, enabled, keyword } = this.parseQuery(req);

      const filter: SkillFilter = {};
      if (category) filter.category = category;
      if (enabled !== undefined) filter.enabled = enabled === 'true';
      if (keyword) filter.keyword = keyword;

      const skills = await this.dataSource.getAllSkills(filter);
      this.json(res, {
        success: true,
        data: { skills },
        timestamp: Date.now()
      });
    });

    this.get('/skills/:id', async (req, res, params) => {
      const skill = await this.dataSource.getSkillById(params.id);
      if (!skill) {
        return this.error(res, 'SKILL_NOT_FOUND', 'Skill not found', 404);
      }
      this.json(res, {
        success: true,
        data: { skill },
        timestamp: Date.now()
      });
    });

    // ==================== 告警相关 ====================
    this.get('/alerts/rules', async (req, res) => {
      const rules = this.alertEngine.getAllRules();
      this.json(res, {
        success: true,
        data: { rules },
        timestamp: Date.now()
      });
    });

    this.get('/alerts/rules/:id', async (req, res, params) => {
      const rule = this.alertEngine.getRule(params.id);
      if (!rule) {
        return this.error(res, 'RULE_NOT_FOUND', 'Alert rule not found', 404);
      }
      this.json(res, {
        success: true,
        data: { rule },
        timestamp: Date.now()
      });
    });

    this.post('/alerts/rules', async (req, res) => {
      const body = await this.parseBody(req);
      const rule = AlertEngine.parseRule(body);
      await this.alertEngine.addRule(rule);
      this.json(res, {
        success: true,
        data: { rule },
        timestamp: Date.now()
      }, 201);
    });

    this.put('/alerts/rules/:id', async (req, res, params) => {
      const body = await this.parseBody(req);
      await this.alertEngine.updateRule(params.id, body);
      const rule = this.alertEngine.getRule(params.id);
      this.json(res, {
        success: true,
        data: { rule },
        timestamp: Date.now()
      });
    });

    this.delete('/alerts/rules/:id', async (req, res, params) => {
      await this.alertEngine.deleteRule(params.id);
      this.json(res, {
        success: true,
        data: null,
        timestamp: Date.now()
      });
    });

    this.get('/alerts/history', async (req, res) => {
      const { limit = 50 } = this.parseQuery(req);
      const history = this.alertEngine.getHistory(parseInt(limit));
      this.json(res, {
        success: true,
        data: { history },
        timestamp: Date.now()
      });
    });

    // ==================== Gateway 相关 ====================
    this.get('/gateway/status', async (req, res) => {
      const status = await this.dataSource.getGatewayStatus();
      this.json(res, {
        success: true,
        data: { status },
        timestamp: Date.now()
      });
    });

    // ==================== 实时更新 ====================
    this.get('/ws', async (req, res) => {
      // WebSocket 升级由 RealtimeServer 处理
      this.realtimeServer.handleSSE(req, res);
    });
  }

  /**
   * 启动服务器
   */
  async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      const server = createServer(async (req, res) => {
        try {
          await this.handleRequest(req, res);
        } catch (error) {
          console.error('[ApiServer] Request error:', error);
          this.error(res, 'INTERNAL_ERROR', 'Internal server error', 500);
        }
      });

      server.on('error', (error: any) => {
        console.error('[ApiServer] Server error:', error);
        reject(error);
      });

      server.on('listening', () => {
        console.log(`[ApiServer] Listening on port ${this.port}`);
        resolve();
      });

      server.listen(this.port);
      this.server = server;
    });
  }

  /**
   * 停止服务器
   */
  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => {
          console.log('[ApiServer] Server stopped');
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  /**
   * 处理请求
   */
  private async handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    // CORS
    this.setCorsHeaders(res);

    // 预检请求
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    // 限流检查
    if (!this.checkRateLimit(req)) {
      return this.error(res, 'RATE_LIMITED', 'Too many requests', 429);
    }

    // 解析 URL
    const parsedUrl = parse(req.url || '/', true);
    const pathname = parsedUrl.pathname || '/';

    // 移除前缀
    const path = pathname.startsWith(this.prefix)
      ? pathname.slice(this.prefix.length)
      : pathname;

    // 查找匹配的路由
    for (const route of this.routes) {
      const match = route.path.exec(path);
      if (match && req.method === route.method) {
        const params = match.groups || {};
        await route.handler(req, res, params);
        return;
      }
    }

    // 404
    this.error(res, 'NOT_FOUND', `Route not found: ${path}`, 404);
  }

  /**
   * 注册 GET 路由
   */
  private get(path: string, handler: RouteHandler['handler']): void {
    this.routes.push({
      method: 'GET',
      path: this.pathToRegex(path),
      handler
    });
  }

  /**
   * 注册 POST 路由
   */
  private post(path: string, handler: RouteHandler['handler']): void {
    this.routes.push({
      method: 'POST',
      path: this.pathToRegex(path),
      handler
    });
  }

  /**
   * 注册 PUT 路由
   */
  private put(path: string, handler: RouteHandler['handler']): void {
    this.routes.push({
      method: 'PUT',
      path: this.pathToRegex(path),
      handler
    });
  }

  /**
   * 注册 DELETE 路由
   */
  private delete(path: string, handler: RouteHandler['handler']): void {
    this.routes.push({
      method: 'DELETE',
      path: this.pathToRegex(path),
      handler
    });
  }

  /**
   * 路径转正则
   */
  private pathToRegex(path: string): RegExp {
    const pattern = path.replace(/:(\w+)/g, '(?<$1>[^/]+)');
    return new RegExp(`^${pattern}$`);
  }

  /**
   * 解析查询参数
   */
  private parseQuery(req: IncomingMessage): Record<string, string> {
    const parsedUrl = parse(req.url || '/', true);
    return parsedUrl.query as Record<string, string>;
  }

  /**
   * 解析请求体
   */
  private async parseBody(req: IncomingMessage): Promise<any> {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', chunk => {
        body += chunk.toString();
      });
      req.on('end', () => {
        try {
          resolve(body ? JSON.parse(body) : {});
        } catch (error) {
          reject(new Error('Invalid JSON'));
        }
      });
      req.on('error', reject);
    });
  }

  /**
   * 解析会话过滤器
   */
  private parseSessionFilter(req: IncomingMessage): SessionFilter {
    const query = this.parseQuery(req);
    const filter: SessionFilter = {};

    if (query.botId) filter.botId = query.botId;
    if (query.channel) filter.channel = query.channel;
    if (query.status) filter.status = query.status as any;
    if (query.startTime) filter.startTime = parseInt(query.startTime);
    if (query.endTime) filter.endTime = parseInt(query.endTime);
    if (query.userId) filter.userId = query.userId;
    if (query.keyword) filter.keyword = query.keyword;

    return filter;
  }

  /**
   * 检查限流
   */
  private checkRateLimit(req: IncomingMessage): boolean {
    const ip = req.socket.remoteAddress || 'unknown';
    const key = `${ip}:${Math.floor(Date.now() / 60000)}`; // 每分钟一个键

    const count = this.requestCounts.get(key) || 0;
    if (count >= this.rateLimit) {
      return false;
    }

    this.requestCounts.set(key, count + 1);

    // 清理旧键
    setTimeout(() => {
      this.requestCounts.delete(key);
    }, 60000);

    return true;
  }

  /**
   * 设置 CORS 头
   */
  private setCorsHeaders(res: ServerResponse): void {
    res.setHeader('Access-Control-Allow-Origin', this.corsOrigins.join(', '));
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  /**
   * 发送 JSON 响应
   */
  private json(res: ServerResponse, data: ApiResponse, statusCode: number = 200): void {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  }

  /**
   * 发送错误响应
   */
  private error(res: ServerResponse, code: string, message: string, statusCode: number = 400): void {
    this.json(res, {
      success: false,
      error: { code, message },
      timestamp: Date.now()
    }, statusCode);
  }
}
