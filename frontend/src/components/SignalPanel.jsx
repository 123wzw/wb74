import { memo, useMemo } from 'react';
import { ETF_COLORS, formatPrice, formatTime, formatVolume } from '../utils/format';
import './SignalPanel.css';

function getSignalLabel(type) {
  return type === 'buy' ? '买入信号' : '卖出信号';
}

function getSignalIcon(type) {
  return type === 'buy' ? '📈' : '📉';
}

function getStrengthLevel(strength) {
  if (strength >= 80) return '极强';
  if (strength >= 60) return '强';
  if (strength >= 40) return '中等';
  return '弱';
}

function SignalItem({ signal, isNew }) {
  const color = ETF_COLORS[signal.symbol] || '#00d4ff';
  
  return (
    <div 
      className={`signal-item ${signal.type} ${isNew ? 'new' : ''}`}
      style={{ '--signal-color': signal.type === 'buy' ? 'var(--accent-green)' : 'var(--accent-red)' }}
    >
      {isNew && <div className="signal-new-badge">NEW</div>}
      
      <div className="signal-header">
        <div className="signal-type" style={{ color: signal.type === 'buy' ? 'var(--accent-green)' : 'var(--accent-red)' }}>
          <span className="signal-icon">{getSignalIcon(signal.type)}</span>
          {getSignalLabel(signal.type)}
        </div>
        <div className="signal-time">{formatTime(signal.timestamp)}</div>
      </div>
      
      <div className="signal-body">
        <div className="signal-etf">
          <span className="etf-dot" style={{ background: color }}></span>
          <span className="etf-symbol">{signal.symbol}</span>
        </div>
        <div className="signal-price">
          <span className="price-label">信号价</span>
          <span className="price-value">{formatPrice(signal.price)}</span>
        </div>
      </div>
      
      <div className="signal-strength">
        <span className="strength-label">信号强度</span>
        <div className="strength-bar-wrapper">
          <div 
            className="strength-bar"
            style={{ 
              width: `${signal.strength}%`,
              background: `linear-gradient(90deg, var(--signal-color), ${color})`
            }}
          ></div>
        </div>
        <span className="strength-value">
          {signal.strength}% ({getStrengthLevel(signal.strength)})
        </span>
      </div>
      
      <div className="signal-reasons">
        {signal.reasons?.map((reason, idx) => (
          <span key={idx} className="reason-tag">
            {reason}
          </span>
        ))}
      </div>
    </div>
  );
}

const MemoizedSignalItem = memo(SignalItem);

function SignalPanel({ signals, etfData }) {
  const { buyCount, sellCount } = useMemo(() => {
    let buy = 0;
    let sell = 0;
    signals.forEach(s => {
      if (s.type === 'buy') buy++;
      else sell++;
    });
    return { buyCount: buy, sellCount: sell };
  }, [signals]);

  return (
    <div className="signal-panel panel">
      <div className="panel-header">
        <div className="panel-title">
          <span className="title-bar"></span>
          智能交易信号
        </div>
        <div className="signal-count">
          共 {signals.length} 条信号
        </div>
      </div>
      
      <div className="signal-list">
        {signals.length === 0 ? (
          <div className="signal-empty">
            <div className="empty-icon">🔍</div>
            <div className="empty-text">暂无信号</div>
            <div className="empty-hint">系统正在监控行情...</div>
          </div>
        ) : (
          signals.map((signal, index) => (
            <MemoizedSignalItem
              key={signal.id}
              signal={signal}
              isNew={index === 0}
            />
          ))
        )}
      </div>
      
      <div className="signal-stats">
        <div className="stats-row">
          <div className="stats-item">
            <span className="stats-label">买入信号</span>
            <span className="stats-value buy">{buyCount}</span>
          </div>
          <div className="stats-item">
            <span className="stats-label">卖出信号</span>
            <span className="stats-value sell">{sellCount}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(SignalPanel, (prev, next) => {
  if (prev.signals.length !== next.signals.length) return false;
  for (let i = 0; i < prev.signals.length; i++) {
    if (prev.signals[i].id !== next.signals[i].id) return false;
  }
  return true;
});
