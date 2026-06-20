const ETF_LIST = [
  { symbol: '510050', name: '上证50ETF', basePrice: 2.850, exchange: 'SSE' },
  { symbol: '510300', name: '沪深300ETF', basePrice: 4.120, exchange: 'SSE' },
  { symbol: '510500', name: '中证500ETF', basePrice: 6.350, exchange: 'SSE' },
  { symbol: '159915', name: '创业板ETF', basePrice: 2.180, exchange: 'SZSE' },
  { symbol: '588000', name: '科创50ETF', basePrice: 1.050, exchange: 'SSE' }
];

const EXCHANGES = [
  { id: 'SSE', name: '上交所', latency: 5 },
  { id: 'SZSE', name: '深交所', latency: 8 },
  { id: 'HKEX', name: '港交所', latency: 15 }
];

const INSTITUTIONS = [
  { id: 'north', name: '北向资金', baseRatio: 0.25, volatility: 0.05 },
  { id: 'fund', name: '公募基金', baseRatio: 0.22, volatility: 0.03 },
  { id: 'insurance', name: '保险资金', baseRatio: 0.18, volatility: 0.02 },
  { id: 'broker', name: '券商自营', baseRatio: 0.15, volatility: 0.04 },
  { id: 'private', name: '私募基金', baseRatio: 0.12, volatility: 0.06 },
  { id: 'qfii', name: 'QFII/RQFII', baseRatio: 0.08, volatility: 0.03 }
];

const DATA_CONFIG = {
  updateInterval: 100,
  priceVolatility: 0.002,
  spreadBase: 0.001,
  historySize: 500,
  signalThreshold: 0.003,
  fundFlowUpdateInterval: 2000
};

module.exports = {
  ETF_LIST,
  EXCHANGES,
  INSTITUTIONS,
  DATA_CONFIG
};
