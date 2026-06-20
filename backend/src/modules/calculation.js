const EventEmitter = require('events');
const { ETF_LIST, DATA_CONFIG } = require('../config/etfConfig');

class CalculationModule extends EventEmitter {
  constructor() {
    super();
    this.priceHistory = new Map();
    this.spreadHistory = new Map();
    this.signals = new Map();
    this.maValues = new Map();
    this.initHistory();
  }

  initHistory() {
    ETF_LIST.forEach(etf => {
      this.priceHistory.set(etf.symbol, []);
      this.spreadHistory.set(etf.symbol, []);
      this.signals.set(etf.symbol, []);
      this.maValues.set(etf.symbol, { ma5: 0, ma10: 0, ma20: 0, ma60: 0 });
    });
  }

  calculateSpread(data) {
    const spread = +(data.askPrice - data.bidPrice).toFixed(4);
    const spreadPercent = +((spread / data.lastPrice) * 100).toFixed(4);
    return {
      spread,
      spreadPercent,
      midPrice: +((data.bidPrice + data.askPrice) / 2).toFixed(3)
    };
  }

  calculateMA(symbol, period) {
    const history = this.priceHistory.get(symbol);
    if (!history || history.length < period) return null;
    
    const recent = history.slice(-period);
    const sum = recent.reduce((acc, item) => acc + item.price, 0);
    return +(sum / period).toFixed(3);
  }

  calculateRSI(symbol, period = 14) {
    const history = this.priceHistory.get(symbol);
    if (!history || history.length < period + 1) return 50;

    const prices = history.slice(-period - 1).map(h => h.price);
    let gains = 0;
    let losses = 0;

    for (let i = 1; i < prices.length; i++) {
      const change = prices[i] - prices[i - 1];
      if (change >= 0) {
        gains += change;
      } else {
        losses += Math.abs(change);
      }
    }

    const avgGain = gains / period;
    const avgLoss = losses / period;

    if (avgLoss === 0) return 100;

    const rs = avgGain / avgLoss;
    const rsi = 100 - (100 / (1 + rs));
    return +rsi.toFixed(2);
  }

  calculateVolumeImbalance(orderBook) {
    const { bids, asks } = orderBook;
    const bidVolume = bids.slice(0, 5).reduce((sum, b) => sum + b.volume, 0);
    const askVolume = asks.slice(0, 5).reduce((sum, a) => sum + a.volume, 0);
    const total = bidVolume + askVolume;
    if (total === 0) return 0;
    return +((bidVolume - askVolume) / total).toFixed(4);
  }

  generateSignal(symbol, data, spreadData) {
    const signals = this.signals.get(symbol) || [];
    const lastSignal = signals.length > 0 ? signals[signals.length - 1] : null;
    
    const rsi = this.calculateRSI(symbol, 14);
    const ma5 = this.calculateMA(symbol, 5);
    const ma20 = this.calculateMA(symbol, 20);
    const volumeImbalance = this.calculateVolumeImbalance(data.orderBook);

    let signalType = null;
    let signalStrength = 0;
    let reasons = [];

    if (ma5 && ma20) {
      if (ma5 > ma20 && data.lastPrice > ma5) {
        signalStrength += 20;
        reasons.push('短期均线上穿长期均线');
      } else if (ma5 < ma20 && data.lastPrice < ma5) {
        signalStrength -= 20;
        reasons.push('短期均线下穿长期均线');
      }
    }

    if (rsi < 30) {
      signalStrength += 30;
      reasons.push('RSI超卖');
    } else if (rsi > 70) {
      signalStrength -= 30;
      reasons.push('RSI超买');
    }

    if (volumeImbalance > 0.3) {
      signalStrength += 25;
      reasons.push('买盘力量显著强于卖盘');
    } else if (volumeImbalance < -0.3) {
      signalStrength -= 25;
      reasons.push('卖盘力量显著强于买盘');
    }

    if (spreadData.spreadPercent > 0.1) {
      signalStrength -= 10;
      reasons.push('买卖价差过大');
    }

    const minInterval = 3000;
    if (lastSignal && Date.now() - lastSignal.timestamp < minInterval) {
      return null;
    }

    if (signalStrength >= 50) {
      signalType = 'buy';
    } else if (signalStrength <= -50) {
      signalType = 'sell';
    }

    if (signalType) {
      const signal = {
        id: Date.now() + Math.random(),
        symbol,
        type: signalType,
        strength: Math.abs(signalStrength),
        price: data.lastPrice,
        reasons,
        timestamp: Date.now()
      };
      
      signals.push(signal);
      if (signals.length > 50) {
        signals.shift();
      }
      this.signals.set(symbol, signals);
      
      this.emit('signal', signal);
      return signal;
    }

    return null;
  }

  processTick(data) {
    const symbol = data.symbol;
    
    const spreadData = this.calculateSpread(data);
    
    const priceHistory = this.priceHistory.get(symbol);
    priceHistory.push({
      price: data.lastPrice,
      timestamp: data.timestamp,
      volume: data.volume
    });
    if (priceHistory.length > DATA_CONFIG.historySize) {
      priceHistory.shift();
    }

    const spreadHistory = this.spreadHistory.get(symbol);
    spreadHistory.push({
      ...spreadData,
      timestamp: data.timestamp
    });
    if (spreadHistory.length > DATA_CONFIG.historySize) {
      spreadHistory.shift();
    }

    const ma5 = this.calculateMA(symbol, 5);
    const ma10 = this.calculateMA(symbol, 10);
    const ma20 = this.calculateMA(symbol, 20);
    const ma60 = this.calculateMA(symbol, 60);
    this.maValues.set(symbol, { ma5, ma10, ma20, ma60 });

    const signal = this.generateSignal(symbol, data, spreadData);

    const result = {
      ...data,
      ...spreadData,
      ma: { ma5, ma10, ma20, ma60 },
      rsi: this.calculateRSI(symbol, 14),
      volumeImbalance: this.calculateVolumeImbalance(data.orderBook),
      latestSignal: signal || null,
      signalHistory: this.signals.get(symbol) || []
    };

    this.emit('calculated', result);
    return result;
  }

  getSpreadHistory(symbol) {
    return this.spreadHistory.get(symbol) || [];
  }

  getPriceHistory(symbol) {
    return this.priceHistory.get(symbol) || [];
  }

  getSignals(symbol) {
    return this.signals.get(symbol) || [];
  }

  getAllLatestData() {
    const result = [];
    ETF_LIST.forEach(etf => {
      const spreadHistory = this.spreadHistory.get(etf.symbol) || [];
      const priceHistory = this.priceHistory.get(etf.symbol) || [];
      const signals = this.signals.get(etf.symbol) || [];
      
      if (spreadHistory.length > 0) {
        result.push({
          symbol: etf.symbol,
          name: etf.name,
          latest: spreadHistory[spreadHistory.length - 1],
          spreadHistory: spreadHistory.slice(-100),
          priceHistory: priceHistory.slice(-100),
          ma: this.maValues.get(etf.symbol),
          rsi: this.calculateRSI(etf.symbol, 14),
          signals: signals.slice(-10)
        });
      }
    });
    return result;
  }
}

module.exports = CalculationModule;
