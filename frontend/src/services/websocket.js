class WebSocketService {
  constructor(url) {
    this.url = url;
    this.ws = null;
    this.listeners = new Map();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.reconnectDelay = 1000;
    this.isManualClose = false;

    this.messageBuffer = new Map();
    this.pendingSignals = [];
    this.rafId = null;
    this.isFlushing = false;

    this.perfStats = {
      totalMessages: 0,
      droppedMessages: 0,
      lastFlushTime: 0,
      flushCount: 0
    };
  }

  connect() {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.url);
        
        this.ws.onopen = () => {
          console.log('[WebSocket] 连接成功');
          this.reconnectAttempts = 0;
          this.emit('connected');
          resolve();
        };

        this.ws.onmessage = (event) => {
          this.queueMessage(event.data);
        };

        this.ws.onerror = (error) => {
          console.error('[WebSocket] 连接错误:', error);
          reject(error);
        };

        this.ws.onclose = () => {
          console.log('[WebSocket] 连接已关闭');
          this.cancelFlush();
          this.emit('disconnected');
          
          if (!this.isManualClose && this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnect();
          }
        };
      } catch (e) {
        reject(e);
      }
    });
  }

  queueMessage(rawData) {
    this.perfStats.totalMessages++;
    
    try {
      const message = JSON.parse(rawData);
      
      switch (message.type) {
        case 'tick': {
          const tick = message.data;
          const existing = this.messageBuffer.get(tick.symbol);
          
          if (existing) {
            this.perfStats.droppedMessages++;
          }
          
          this.messageBuffer.set(tick.symbol, {
            type: 'tick',
            data: tick,
            timestamp: message.timestamp
          });
          break;
        }
        case 'signal': {
          this.pendingSignals.push(message.data);
          break;
        }
        case 'fundflow': {
          this.emit('fundflow', message.data);
          return;
        }
        case 'initial': {
          this.emit('initial', message.data, message.fundFlow);
          return;
        }
        case 'history':
        case 'pong': {
          this.emit(message.type, message.data);
          return;
        }
        default:
          this.emit(message.type, message.data);
          return;
      }
      
      this.scheduleFlush();
    } catch (e) {
      console.error('[WebSocket] 消息解析失败:', e);
    }
  }

  scheduleFlush() {
    if (this.rafId !== null) return;
    
    this.rafId = requestAnimationFrame(() => {
      this.rafId = null;
      this.flushBuffer();
    });
  }

  cancelFlush() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  flushBuffer() {
    const now = performance.now();
    
    if (this.messageBuffer.size > 0) {
      const ticks = [];
      for (const [, msg] of this.messageBuffer) {
        ticks.push(msg.data);
      }
      
      if (ticks.length > 0) {
        this.emit('ticks_batch', ticks);
      }
      
      this.messageBuffer.clear();
    }
    
    if (this.pendingSignals.length > 0) {
      const signals = this.pendingSignals.slice();
      this.pendingSignals = [];
      this.emit('signals_batch', signals);
    }
    
    this.perfStats.flushCount++;
    this.perfStats.lastFlushTime = now;
  }

  reconnect() {
    this.reconnectAttempts++;
    const delay = this.reconnectDelay * Math.min(this.reconnectAttempts, 5);
    
    console.log(`[WebSocket] 尝试重连 (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
    
    setTimeout(() => {
      this.connect().catch(() => {
        console.error('[WebSocket] 重连失败');
      });
    }, delay);
  }

  send(message) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event).add(callback);
    
    return () => {
      this.listeners.get(event).delete(callback);
    };
  }

  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (e) {
          console.error(`[WebSocket] 事件回调错误 [${event}]:`, e);
        }
      });
    }
  }

  getStats() {
    return {
      ...this.perfStats,
      bufferSize: this.messageBuffer.size,
      pendingSignals: this.pendingSignals.length
    };
  }

  close() {
    this.isManualClose = true;
    this.cancelFlush();
    this.messageBuffer.clear();
    this.pendingSignals = [];
    if (this.ws) {
      this.ws.close();
    }
  }
}

const wsService = new WebSocketService('ws://localhost:8080');

export default wsService;
