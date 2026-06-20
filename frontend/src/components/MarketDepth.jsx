import { memo } from 'react';
import { formatPrice, formatVolume } from '../utils/format';
import './MarketDepth.css';

function MarketDepth({ etfData, symbol }) {
  const orderBook = etfData?.orderBook;
  const bids = orderBook?.bids || [];
  const asks = orderBook?.asks || [];

  let maxVolume = 1;
  for (let i = 0; i < Math.min(bids.length, 5); i++) {
    if (bids[i].volume > maxVolume) maxVolume = bids[i].volume;
  }
  for (let i = 0; i < Math.min(asks.length, 5); i++) {
    if (asks[i].volume > maxVolume) maxVolume = asks[i].volume;
  }

  const change = etfData?.lastPrice && etfData?.prevClose
    ? ((etfData.lastPrice - etfData.prevClose) / etfData.prevClose * 100).toFixed(2) + '%'
    : '--';

  return (
    <div className="market-depth panel">
      <div className="panel-header">
        <div className="panel-title">
          <span className="title-bar"></span>
          买卖盘口
        </div>
        <div className="depth-symbol">{symbol}</div>
      </div>
      
      <div className="depth-content">
        <div className="depth-header-row">
          <span>价格</span>
          <span>挂单量</span>
        </div>
        
        <div className="depth-asks">
          {[...asks].reverse().slice(0, 5).map((ask, index) => (
            <div key={`ask-${index}`} className="depth-row ask">
              <div 
                className="depth-bar"
                style={{ width: `${(ask.volume / maxVolume) * 100}%` }}
              ></div>
              <span className="depth-price">{formatPrice(ask.price)}</span>
              <span className="depth-volume">{formatVolume(ask.volume)}</span>
            </div>
          ))}
        </div>
        
        <div className="depth-spread">
          <span className="spread-label">卖一</span>
          <span className="spread-price ask">{formatPrice(etfData?.askPrice)}</span>
        </div>
        
        <div className="depth-current">
          <span className="current-price">{formatPrice(etfData?.lastPrice)}</span>
          <span className="current-change">{change}</span>
        </div>
        
        <div className="depth-spread">
          <span className="spread-label">买一</span>
          <span className="spread-price bid">{formatPrice(etfData?.bidPrice)}</span>
        </div>
        
        <div className="depth-bids">
          {bids.slice(0, 5).map((bid, index) => (
            <div key={`bid-${index}`} className="depth-row bid">
              <div 
                className="depth-bar"
                style={{ width: `${(bid.volume / maxVolume) * 100}%` }}
              ></div>
              <span className="depth-price">{formatPrice(bid.price)}</span>
              <span className="depth-volume">{formatVolume(bid.volume)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default memo(MarketDepth, (prev, next) => {
  if (prev.symbol !== next.symbol) return false;
  
  const pd = prev.etfData;
  const nd = next.etfData;
  
  return (
    pd?.lastPrice === nd?.lastPrice &&
    pd?.bidPrice === nd?.bidPrice &&
    pd?.askPrice === nd?.askPrice &&
    pd?.prevClose === nd?.prevClose &&
    pd?.orderBook === nd?.orderBook
  );
});
