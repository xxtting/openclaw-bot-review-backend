/**
 * RealtimeServer - 实时通信服务
 * 
 * 功能：
 * - WebSocket 服务器
 * - SSE (Server-Sent Events) 支持
 * - 连接管理和心跳
 * - 消息广播和定向推送
 * 
 * @author Backend Developer - 核芯
 */

import { EventEmitter } from 'events';
import { WebSocket, WebSocketServer } from 'ws';
import { IncomingMessage, ServerResponse } from 'http';
import { RealtimeEvent, RealtimeEventType } from '../types';
import { EventBus, globalEventBus } from './EventBus';

export interface RealtimeServerOptions {
  port?: number;
  path?: string;
  heartbeatInterval?: number;
  maxClients?: number;
}

export interface ClientConnection {
  id: string;
  ws?: WebSocket;
  sse?: ServerResponse;
  subscriptions: Set<RealtimeEventType>;
  lastPing: number;
  metadata?: Record<string, any>;
}

export class RealtimeServer extends EventEmitter {
  private wss?: WebSocketServer;
  private clients: Map<string, ClientConnection> = new Map();
  private options: Required<RealtimeServerOptions>;
  private eventBus: EventBus;
  private heartbeatTimer?: NodeJS.Timeout;
  private isRunning: boolean = false;

  constructor(options: RealtimeServerOptions = {}, eventBus?: EventBus) {
    super();
    this.options = {
      port: options.port || 8080,
      path: options.path || '/ws',
      heartbeatInterval: options.heartbeatInterval || 30000,
      maxClients: options.maxClients || 1000
    };
    this.eventBus = eventBus || globalEventBus;
  }

  /**
   * 启动服务器
   */
  start(port?: number): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.isRunning) {
        return resolve();
      }

      const actualPort = port || this.options.port;

      try {
        this.wss = new WebSocketServer({
          port: actualPort,
          path: this.options.path
        });

        this.wss.on('connection', (ws, request) => {
          this.handleConnection(ws, request);
        });

        this.wss.on('error', (error) => {
          console.error('[RealtimeServer] WebSocket server error:', error);
          reject(error);
        });

        this.wss.on('listening', () => {
          this.isRunning = true;
          console.log(`[RealtimeServer] WebSocket server listening on port ${actualPort}`);
          
          // 启动心跳
          this.startHeartbeat();
          
          // 订阅全局事件总线
          this.subscribeToEventBus();
          
          resolve();
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * 停止服务器
   */
  stop(): Promise<void> {
    return new Promise((resolve) => {
      if (!this.wss || !this.isRunning) {
        return resolve();
      }

      // 停止心跳
      if (this.heartbeatTimer) {
        clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = undefined;
      }

      // 关闭所有连接
      this.clients.forEach((client) => {
        this.closeConnection(client.id);
      });

      // 关闭服务器
      this.wss.close(() => {
        this.isRunning = false;
        console.log('[RealtimeServer] Server stopped');
        resolve();
      });
    });
  }

  /**
   * 处理新连接
   */
  private handleConnection(ws: WebSocket, request: IncomingMessage): void {
    if (this.clients.size >= this.options.maxClients) {
      ws.close(1013, 'Server capacity reached');
      return;
    }

    const clientId = this.generateClientId();
    const connection: ClientConnection = {
      id: clientId,
      ws,
      subscriptions: new Set(),
      lastPing: Date.now()
    };

    this.clients.set(clientId, connection);

    // 发送欢迎消息
    this.sendToClient(clientId, {
      type: 'connected',
      data: { clientId, timestamp: Date.now() },
      timestamp: Date.now()
    });

    // 处理消息
    ws.on('message', (data) => {
      this.handleClientMessage(clientId, data);
    });

    // 处理关闭
    ws.on('close', () => {
      this.handleDisconnect(clientId);
    });

    // 处理错误
    ws.on('error', (error) => {
      console.error(`[RealtimeServer] Client ${clientId} error:`, error);
      this.handleDisconnect(clientId);
    });

    // 更新最后 ping 时间
    ws.on('pong', () => {
      connection.lastPing = Date.now();
    });

    console.log(`[RealtimeServer] Client connected: ${clientId}, total: ${this.clients.size}`);
  }

  /**
   * 处理客户端消息
   */
  private handleClientMessage(clientId: string, data: any): void {
    const connection = this.clients.get(clientId);
    if (!connection) return;

    try {
      const message = JSON.parse(data.toString());

      switch (message.action) {
        case 'subscribe':
          if (message.events && Array.isArray(message.events)) {
            message.events.forEach((eventType: string) => {
              connection.subscriptions.add(eventType as RealtimeEventType);
            });
          }
          break;

        case 'unsubscribe':
          if (message.events && Array.isArray(message.events)) {
            message.events.forEach((eventType: string) => {
              connection.subscriptions.delete(eventType as RealtimeEventType);
            });
          }
          break;

        case 'ping':
          this.sendToClient(clientId, {
            type: 'pong',
            data: { timestamp: Date.now() },
            timestamp: Date.now()
          });
          break;
      }
    } catch (error) {
      console.error(`[RealtimeServer] Invalid message from ${clientId}:`, error);
    }
  }

  /**
   * 处理断开连接
   */
  private handleDisconnect(clientId: string): void {
    this.clients.delete(clientId);
    console.log(`[RealtimeServer] Client disconnected: ${clientId}, total: ${this.clients.size}`);
  }

  /**
   * 关闭连接
   */
  private closeConnection(clientId: string): void {
    const connection = this.clients.get(clientId);
    if (connection?.ws) {
      connection.ws.close();
    }
    if (connection?.sse) {
      connection.sse.end();
    }
    this.clients.delete(clientId);
  }

  /**
   * 发送消息到客户端
   */
  private sendToClient(clientId: string, event: RealtimeEvent): boolean {
    const connection = this.clients.get(clientId);
    if (!connection) return false;

    const message = JSON.stringify(event);

    if (connection.ws && connection.ws.readyState === WebSocket.OPEN) {
      connection.ws.send(message);
      return true;
    }

    if (connection.sse && !connection.sse.writableEnded) {
      connection.sse.write(`data: ${message}\n\n`);
      return true;
    }

    return false;
  }

  /**
   * 广播消息到所有客户端
   */
  broadcast(event: RealtimeEvent, filter?: (client: ClientConnection) => boolean): number {
    const message = JSON.stringify(event);
    let sentCount = 0;

    this.clients.forEach((connection, clientId) => {
      // 检查订阅过滤
      if (connection.subscriptions.size > 0 && !connection.subscriptions.has(event.type)) {
        return;
      }

      // 应用自定义过滤
      if (filter && !filter(connection)) {
        return;
      }

      if (connection.ws && connection.ws.readyState === WebSocket.OPEN) {
        connection.ws.send(message);
        sentCount++;
      } else if (connection.sse && !connection.sse.writableEnded) {
        connection.sse.write(`data: ${message}\n\n`);
        sentCount++;
      }
    });

    return sentCount;
  }

  /**
   * 发送消息到特定客户端
   */
  sendTo(clientId: string, event: RealtimeEvent): boolean {
    return this.sendToClient(clientId, event);
  }

  /**
   * 创建 SSE 连接
   */
  handleSSE(request: IncomingMessage, response: ServerResponse): void {
    const clientId = this.generateClientId();

    // 设置 SSE 头
    response.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
      'X-Accel-Buffering': 'no'
    });

    const connection: ClientConnection = {
      id: clientId,
      sse: response,
      subscriptions: new Set(),
      lastPing: Date.now()
    };

    this.clients.set(clientId, connection);

    // 发送初始连接消息
    response.write(`data: ${JSON.stringify({
      type: 'connected',
      data: { clientId, timestamp: Date.now() },
      timestamp: Date.now()
    })}\n\n`);

    // 处理断开
    request.on('close', () => {
      this.handleDisconnect(clientId);
    });

    console.log(`[RealtimeServer] SSE client connected: ${clientId}`);
  }

  /**
   * 启动心跳
   */
  private startHeartbeat(): void {
    this.heartbeatTimer = setInterval(() => {
      const now = Date.now();

      this.clients.forEach((connection, clientId) => {
        // 检查是否超时
        if (now - connection.lastPing > this.options.heartbeatInterval * 2) {
          console.log(`[RealtimeServer] Client ${clientId} timeout, closing`);
          this.closeConnection(clientId);
          return;
        }

        // 发送 ping
        if (connection.ws && connection.ws.readyState === WebSocket.OPEN) {
          connection.ws.ping();
        }
      });
    }, this.options.heartbeatInterval);
  }

  /**
   * 订阅全局事件总线
   */
  private subscribeToEventBus(): void {
    // 订阅所有事件并广播
    this.eventBus.onAny(async (event) => {
      this.broadcast(event);
    });
  }

  /**
   * 生成客户端 ID
   */
  private generateClientId(): string {
    return `client-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 获取连接统计
   */
  getConnectionStats(): {
    total: number;
    bySubscription: Map<RealtimeEventType, number>;
  } {
    const bySubscription = new Map<RealtimeEventType, number>();

    this.clients.forEach((connection) => {
      connection.subscriptions.forEach((type) => {
        bySubscription.set(type, (bySubscription.get(type) || 0) + 1);
      });
    });

    return {
      total: this.clients.size,
      bySubscription
    };
  }

  /**
   * 获取所有客户端
   */
  getClients(): ClientConnection[] {
    return Array.from(this.clients.values());
  }
}

/**
 * 创建全局实时服务器实例
 */
export const globalRealtimeServer = new RealtimeServer({
  port: 8080,
  path: '/ws',
  heartbeatInterval: 30000,
  maxClients: 1000
});
