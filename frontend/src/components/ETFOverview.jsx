import { memo } from 'react';
import { ETF_LIST, ETF_COLORS, formatPrice, formatPercent, formatSpread } from '../utils/format';
import './ETFOverview.css';

function calculateChange(data) {
  if (!data || !data.lastPrice || !data.prevClose) return 0;
  return ((data.lastPrice - data.prevClose) / data.prevClose) * 100;
}

function ETFItem({ etf, data, isSelected, onSelect }) {
  const change = calculateChange(data);
  const isUp = change >= 0;
  const color = ETF_COLORS[etf.symbol];
  
  return (
    <div 
      className={`etf-item ${isSelected ? 'selected' : ''}`}
      style={{ '--etf-color': color }}
      onClick={() => onSelect(etf.symbol)}
    >
      <div className="etf-header">
        <div className="etf-symbol" style={{ color }}>{etf.symbol}</div>
        <div className="etf-name">{etf.name}</div>
      </div>
      
      <div className="etf-prices">
        <div className="price-main" style={{ color: isUp ? 'var(--accent-red)' : 'var(--accent-green)' }}>
          {formatPrice(data?.lastPrice)}
        </div>
        <div className={`price-change ${isUp ? 'up' : 'down'}`}>
          {formatPercent(change)}
        </div>
      </div>
      
      <div className="etf-spread">
        <div className="spread-row">
          <span className="spread-label">买价</span>
          <span className="spread-bid">{formatPrice(data?.bidPrice)}</span>
        </div>
        <div className="spread-row">
          <span className="spread-label">卖价</span>
          <span className="spread-ask">{formatPrice(data?.askPrice)}</span>
        </div>
        <div className="spread-row">
          <span className="spread-label">价差</span>
          <span className="spread-value">{formatSpread(data?.spread)}</span>
        </div>
      </div>
      
      <div className="etf-indicator">
        <div 
          className="indicator-bar" 
          style={{ 
            width: `${Math.min(Math.abs(change) * 100, 100)}%`,
            background: isUp 
              ? 'linear-gradient(90deg, transparent, var(--accent-red))'
              : 'linear-gradient(90deg, transparent, var(--accent-green))'
          }}
        ></div>
      </div>
    </div>
  );
}

const MemoizedETFItem = memo(ETFItem, (prev, next) => {
  const pd = prev.data;
  const nd = next.data;
  return (
    prev.isSelected === next.isSelected &&
    pd?.lastPrice === nd?.lastPrice &&
    pd?.bidPrice === nd?.bidPrice &&
    pd?.askPrice === nd?.askPrice &&
    pd?.spread === nd?.spread &&
    pd?.prevClose === nd?.prevClose
  );
});

function ETFOverview({ etfData, selectedSymbol, onSelect }) {
  return (
    <div className="etf-overview panel">
      <div className="panel-header">
        <div className="panel-title">
          <span className="title-bar"></span>
          ETF 行情概览
        </div>
        <div className="panel-subtitle">实时价格 · 买卖价差</div>
      </div>
      
      <div className="etf-list">
        {ETF_LIST.map(etf => (
          <MemoizedETFItem
            key={etf.symbol}
            etf={etf}
            data={etfData[etf.symbol]}
            isSelected={selectedSymbol === etf.symbol}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
}

export default memo(ETFOverview, (prev, next) => {
  if (prev.selectedSymbol !== next.selectedSymbol) return false;
  
  for (const symbol of ETF_LIST.map(e => e.symbol)) {
    const pd = prev.etfData[symbol];
    const nd = next.etfData[symbol];
    if (
      pd?.lastPrice !== nd?.lastPrice ||
      pd?.bidPrice !== nd?.bidPrice ||
      pd?.askPrice !== nd?.askPrice ||
      pd?.spread !== nd?.spread ||
      pd?.prevClose !== nd?.prevClose
    ) {
      return false;
    }
  }
  return true;
});
