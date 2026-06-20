const WebSocket = require('ws');
const http = require('http');
const express = require('express');
const cors = require('cors');

const DataSourceModule = require('./modules/dataSource');
const CalculationModule = require('./modules/calculation');
const FundFlowModule = require('./modules/fundFlow');

const PORT = process.env.PORT || 8080;

class WebSocketServer {
  constructor() {
    this.app = express();
    this.server = http.createServer(this.app);
    this.wss = new WebSocket.Server({ server: this.server });
    this.clients = new Set();
    
    this.dataSource = new DataSourceModule();
    this.calculation = new CalculationModule();
    this.fundFlow = new FundFlowModule();
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupWebSocket();
    this.setupDataFlow();
  }

  setupMiddleware() {
    this.app.use(cors());
    this.app.use(express.json());
  }

  setupRoutes() {
    this.app.get('/api/health', (req, res) => {
      res.json({
        status: 'ok',
        connectedClients: this.clients.size,
        timestamp: Date.now()
      });
    });

    this.app.get('/api/etfs', (req, res) => {
      const data = this.calculation.getAllLatestData();
      res.json({
        code: 0,
        data,
        timestamp: Date.now()
      });
    });

    this.app.get('/api/etf/:symbol', (req, res) => {
      const { symbol } = req.params;
      const spreadHistory = this.calculation.getSpreadHistory(symbol);
      const priceHistory = this.calculation.getPriceHistory(symbol);
      const signals = this.calculation.getSignals(symbol);
      
      res.json({
        code: 0,
        data: {
          symbol,
          spreadHistory,
          priceHistory,
          signals
        },
        timestamp: Date.now()
      });
    });

    this.app.get('/api/signals', (req, res) => {
      const allSignals = [];
      const { ETF_LIST } = require('./config/etfConfig');
      ETF_LIST.forEach(etf => {
        const signals = this.calculation.getSignals(etf.symbol);
        allSignals.push(...signals.slice(-5));
      });
      
      allSignals.sort((a, b) => b.timestamp - a.timestamp);
      
      res.json({
        code: 0,
        data: allSignals.slice(0, 20),
        timestamp: Date.now()
      });
    });

    this.app.get('/api/fundflow', (req, res) => {
      const data = this.fundFlow.getAllFundData();
      res.json({
        code: 0,
        data,
        timestamp: Date.now()
      });
    });

    this.app.get('/api/fundflow/:symbol', (req, res) => {
      const { symbol } = req.params;
      const data = this.fundFlow.getFundData(symbol);
      res.json({
        code: 0,
        data,
        timestamp: Date.now()
      });
    });
  }

  setupWebSocket() {
    this.wss.on('connection', (ws, req) => {
      const clientId = Date.now() + Math.random();
      this.clients.add(ws);
      
      console.log(`[WebSocket] 新客户端连接: ${clientId}, 当前连接数: ${this.clients.size}`);
      
      const initialData = this.calculation.getAllLatestData();
      const fundFlowData = this.fundFlow.getAllFundData();
      ws.send(JSON.stringify({
        type: 'initial',
        data: initialData,
        fundFlow: fundFlowData,
        timestamp: Date.now()
      }));

      ws.on('message', (message) => {
        try {
          const parsed = JSON.parse(message);
          this.handleClientMessage(ws, parsed);
        } catch (e) {
          console.error('[WebSocket] 消息解析失败:', e.message);
        }
      });

      ws.on('close', () => {
        this.clients.delete(ws);
        console.log(`[WebSocket] 客户端断开连接, 当前连接数: ${this.clients.size}`);
      });

      ws.on('error', (error) => {
        console.error('[WebSocket] 连接错误:', error.message);
      });
    });
  }

  handleClientMessage(ws, message) {
    switch (message.type) {
      case 'ping':
        ws.send(JSON.stringify({
          type: 'pong',
          timestamp: Date.now()
        }));
        break;
      case 'subscribe':
        console.log('[WebSocket] 客户端订阅:', message.symbols || 'all');
        break;
      case 'get_history':
        if (message.symbol) {
          const history = this.calculation.getSpreadHistory(message.symbol);
          ws.send(JSON.stringify({
            type: 'history',
            symbol: message.symbol,
            data: history,
            timestamp: Date.now()
          }));
        }
        break;
      default:
        console.log('[WebSocket] 未知消息类型:', message.type);
    }
  }

  setupDataFlow() {
    this.dataSource.on('tick', (data) => {
      const calculatedData = this.calculation.processTick(data);
      this.broadcastTick(calculatedData);
    });

    this.calculation.on('signal', (signal) => {
      this.broadcastSignal(signal);
    });

    this.fundFlow.on('fundflow', (data) => {
      this.broadcastFundFlow(data);
    });
  }

  broadcastTick(data) {
    const message = JSON.stringify({
      type: 'tick',
      data,
      timestamp: Date.now()
    });

    this.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  broadcastSignal(signal) {
    const message = JSON.stringify({
      type: 'signal',
      data: signal,
      timestamp: Date.now()
    });

    this.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  broadcastFundFlow(data) {
    const message = JSON.stringify({
      type: 'fundflow',
      data,
      timestamp: Date.now()
    });

    this.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }

  start() {
    this.dataSource.start();
    this.fundFlow.start();
    
    this.server.listen(PORT, () => {
      console.log(`========================================`);
      console.log(`  金融数据大屏后端服务已启动`);
      console.log(`  HTTP 服务: http://localhost:${PORT}`);
      console.log(`  WebSocket: ws://localhost:${PORT}`);
      console.log(`  数据刷新间隔: 约100ms`);
      console.log(`  机构资金刷新: 约2s`);
      console.log(`========================================`);
    });
  }

  stop() {
    this.dataSource.stop();
    this.fundFlow.stop();
    this.wss.close();
    this.server.close();
    console.log('[Server] 服务已停止');
  }
}

const server = new WebSocketServer();
server.start();

process.on('SIGINT', () => {
  console.log('\n收到停止信号...');
  server.stop();
  process.exit(0);
});
