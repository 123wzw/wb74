const EventEmitter = require('events');
const { ETF_LIST, EXCHANGES, DATA_CONFIG } = require('../config/etfConfig');

class DataSourceModule extends EventEmitter {
  constructor() {
    super();
    this.etfData = new Map();
    this.orderBooks = new Map();
    this.intervalIds = [];
    this.initETFData();
  }

  initETFData() {
    ETF_LIST.forEach(etf => {
      const initialData = {
        symbol: etf.symbol,
        name: etf.name,
        exchange: etf.exchange,
        lastPrice: etf.basePrice,
        prevClose: etf.basePrice,
        open: etf.basePrice,
        high: etf.basePrice,
        low: etf.basePrice,
        volume: 0,
        amount: 0,
        bidPrice: etf.basePrice - 0.001,
        askPrice: etf.basePrice + 0.001,
        bidVolume: Math.floor(Math.random() * 10000) + 1000,
        askVolume: Math.floor(Math.random() * 10000) + 1000,
        timestamp: Date.now()
      };
      this.etfData.set(etf.symbol, initialData);
      this.initOrderBook(etf.symbol, etf.basePrice);
    });
  }

  initOrderBook(symbol, basePrice) {
    const bids = [];
    const asks = [];
    for (let i = 0; i < 10; i++) {
      bids.push({
        price: +(basePrice - (i + 1) * 0.001).toFixed(3),
        volume: Math.floor(Math.random() * 50000) + 5000
      });
      asks.push({
        price: +(basePrice + (i + 1) * 0.001).toFixed(3),
        volume: Math.floor(Math.random() * 50000) + 5000
      });
    }
    this.orderBooks.set(symbol, { bids, asks });
  }

  generatePriceChange(currentPrice, volatility) {
    const change = (Math.random() - 0.5) * 2 * volatility * currentPrice;
    return +(currentPrice + change).toFixed(3);
  }

  updateETFData(symbol) {
    const etf = this.etfData.get(symbol);
    if (!etf) return null;

    const newPrice = this.generatePriceChange(etf.lastPrice, DATA_CONFIG.priceVolatility);
    const spread = +(DATA_CONFIG.spreadBase * etf.lastPrice * (0.5 + Math.random())).toFixed(3);
    
    const bidPrice = +(newPrice - spread / 2).toFixed(3);
    const askPrice = +(newPrice + spread / 2).toFixed(3);
    
    etf.lastPrice = newPrice;
    etf.high = Math.max(etf.high, newPrice);
    etf.low = Math.min(etf.low, newPrice);
    etf.bidPrice = bidPrice;
    etf.askPrice = askPrice;
    etf.bidVolume = Math.floor(Math.random() * 10000) + 1000;
    etf.askVolume = Math.floor(Math.random() * 10000) + 1000;
    etf.volume += Math.floor(Math.random() * 1000);
    etf.amount += Math.floor(Math.random() * 10000);
    etf.timestamp = Date.now();

    this.updateOrderBook(symbol, newPrice);
    
    return { ...etf, orderBook: this.orderBooks.get(symbol) };
  }

  updateOrderBook(symbol, currentPrice) {
    const orderBook = this.orderBooks.get(symbol);
    if (!orderBook) return;

    orderBook.bids = orderBook.bids.map(bid => {
      const priceChange = (Math.random() - 0.5) * 0.0005 * currentPrice;
      return {
        price: +(currentPrice - Math.abs(Math.random() * 0.01)).toFixed(3),
        volume: Math.floor(Math.random() * 50000) + 5000
      };
    }).sort((a, b) => b.price - a.price);

    orderBook.asks = orderBook.asks.map(ask => {
      return {
        price: +(currentPrice + Math.abs(Math.random() * 0.01)).toFixed(3),
        volume: Math.floor(Math.random() * 50000) + 5000
      };
    }).sort((a, b) => a.price - b.price);
  }

  getAllETFData() {
    const result = [];
    for (const [symbol, data] of this.etfData) {
      result.push({
        ...data,
        orderBook: this.orderBooks.get(symbol)
      });
    }
    return result;
  }

  getETFData(symbol) {
    const data = this.etfData.get(symbol);
    if (!data) return null;
    return {
      ...data,
      orderBook: this.orderBooks.get(symbol)
    };
  }

  start() {
    ETF_LIST.forEach((etf, index) => {
      const interval = setInterval(() => {
        const updatedData = this.updateETFData(etf.symbol);
        if (updatedData) {
          this.emit('tick', updatedData);
        }
      }, DATA_CONFIG.updateInterval + Math.floor(Math.random() * 20));
      this.intervalIds.push(interval);
    });

    console.log('[DataSource] 数据源模块已启动，模拟多交易所行情数据');
  }

  stop() {
    this.intervalIds.forEach(id => clearInterval(id));
    this.intervalIds = [];
    console.log('[DataSource] 数据源模块已停止');
  }
}

module.exports = DataSourceModule;
