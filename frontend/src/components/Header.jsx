import { useState, useEffect, memo } from 'react';
import './Header.css';

function Header({ isConnected }) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatDate = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatTime = (date) => {
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
  };

  return (
    <header className="dashboard-header">
      <div className="header-left">
        <div className="header-decor left"></div>
        <div className="header-status">
          <span className="status-indicator" style={{ opacity: isConnected ? 1 : 0.3 }}>
            <span className="status-dot" style={{ background: isConnected ? '#00ff88' : '#ff4757' }}></span>
            <span className="status-text">{isConnected ? '实时连接' : '连接断开'}</span>
          </span>
        </div>
      </div>
      
      <div className="header-center">
        <h1 className="header-title">
          <span className="title-icon">📊</span>
          金融ETF实时行情监控大屏
          <span className="title-icon">📈</span>
        </h1>
        <div className="header-subtitle">
          <span>买卖价差分析 · 智能信号提示 · 毫秒级数据刷新</span>
        </div>
      </div>
      
      <div className="header-right">
        <div className="header-time">
          <div className="time-date">{formatDate(currentTime)}</div>
          <div className="time-time">{formatTime(currentTime)}</div>
        </div>
        <div className="header-decor right"></div>
      </div>
    </header>
  );
}

export default memo(Header, (prev, next) => prev.isConnected === next.isConnected);
