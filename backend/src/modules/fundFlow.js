const EventEmitter = require('events');
const { ETF_LIST, INSTITUTIONS, DATA_CONFIG } = require('../config/etfConfig');

class FundFlowModule extends EventEmitter {
  constructor() {
    super();
    this.fundData = new Map();
    this.intervalId = null;
    this.initFundData();
  }

  initFundData() {
    ETF_LIST.forEach(etf => {
      const allocations = this.generateAllocations();
      const totalFlow = this.generateBaseFlow(etf.symbol);
      
      this.fundData.set(etf.symbol, {
        symbol: etf.symbol,
        name: etf.name,
        totalFlow,
        allocations,
        timestamp: Date.now()
      });
    });
  }

  generateAllocations() {
    const rawValues = INSTITUTIONS.map(inst => {
      const variation = (Math.random() - 0.5) * 2 * inst.volatility;
      return Math.max(0.01, inst.baseRatio + variation);
    });
    
    const total = rawValues.reduce((sum, v) => sum + v, 0);
    
    return INSTITUTIONS.map((inst, index) => ({
      id: inst.id,
      name: inst.name,
      ratio: +(rawValues[index] / total).toFixed(4),
      flow: 0,
      change: 0
    }));
  }

  generateBaseFlow(symbol) {
    const bases = {
      '510050': 15000000,
      '510300': 22000000,
      '510500': 8000000,
      '159915': 12000000,
      '588000': 6000000
    };
    const base = bases[symbol] || 10000000;
    return Math.floor(base * (0.8 + Math.random() * 0.4));
  }

  updateFundData() {
    ETF_LIST.forEach(etf => {
      const current = this.fundData.get(etf.symbol);
      if (!current) return;

      const flowChange = (Math.random() - 0.48) * current.totalFlow * 0.15;
      const newTotalFlow = Math.floor(current.totalFlow + flowChange);

      const allocations = current.allocations.map(inst => {
        const instChange = (Math.random() - 0.5) * 0.06;
        const newRatio = Math.max(0.02, Math.min(0.45, inst.ratio + instChange));
        const instFlow = Math.floor(newTotalFlow * newRatio);
        
        return {
          ...inst,
          ratio: +newRatio.toFixed(4),
          flow: instFlow,
          change: +((instChange / inst.ratio) * 100).toFixed(2)
        };
      });

      const ratioTotal = allocations.reduce((sum, a) => sum + a.ratio, 0);
      allocations.forEach(a => {
        a.ratio = +(a.ratio / ratioTotal).toFixed(4);
      });

      const updated = {
        symbol: etf.symbol,
        name: etf.name,
        totalFlow: newTotalFlow,
        netFlow: +flowChange.toFixed(0),
        allocations,
        timestamp: Date.now()
      };

      this.fundData.set(etf.symbol, updated);
      this.emit('fundflow', updated);
    });
  }

  start() {
    this.intervalId = setInterval(() => {
      this.updateFundData();
    }, DATA_CONFIG.fundFlowUpdateInterval);
    console.log('[FundFlow] 机构资金异动模块已启动');
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    console.log('[FundFlow] 机构资金异动模块已停止');
  }

  getFundData(symbol) {
    return this.fundData.get(symbol);
  }

  getAllFundData() {
    const result = [];
    for (const [, data] of this.fundData) {
      result.push(data);
    }
    return result;
  }
}

module.exports = FundFlowModule;
