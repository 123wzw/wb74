export const ETF_COLORS = {
  '510050': '#00d4ff',
  '510300': '#00ff88',
  '510500': '#ffd700',
  '159915': '#ff6b6b',
  '588000': '#a855f7'
};

export const ETF_LIST = [
  { symbol: '510050', name: '上证50ETF' },
  { symbol: '510300', name: '沪深300ETF' },
  { symbol: '510500', name: '中证500ETF' },
  { symbol: '159915', name: '创业板ETF' },
  { symbol: '588000', name: '科创50ETF' }
];

export const formatPrice = (price) => {
  if (price === null || price === undefined) return '--';
  return Number(price).toFixed(3);
};

export const formatPercent = (value) => {
  if (value === null || value === undefined) return '--';
  const sign = value >= 0 ? '+' : '';
  return `${sign}${Number(value).toFixed(2)}%`;
};

export const formatSpread = (spread) => {
  if (spread === null || spread === undefined) return '--';
  return Number(spread).toFixed(4);
};

export const formatVolume = (volume) => {
  if (volume === null || volume === undefined) return '--';
  if (volume >= 100000000) {
    return (volume / 100000000).toFixed(2) + '亿';
  }
  if (volume >= 10000) {
    return (volume / 10000).toFixed(2) + '万';
  }
  return Number(volume).toLocaleString();
};

export const formatTime = (timestamp) => {
  if (!timestamp) return '--';
  const date = new Date(timestamp);
  return date.toLocaleTimeString('zh-CN', { 
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
};

export const getChangeColor = (value) => {
  if (value > 0) return 'var(--accent-red)';
  if (value < 0) return 'var(--accent-green)';
  return 'var(--text-secondary)';
};
