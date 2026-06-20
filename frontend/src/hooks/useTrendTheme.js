import { useMemo } from 'react';
import { ETF_COLORS } from '../utils/format';

const UP_THEME = {
  primary: '#00ff88',
  primaryDim: 'rgba(0, 255, 136, 0.15)',
  primaryGlow: 'rgba(0, 255, 136, 0.3)',
  secondary: '#00cc6a',
  lineColor: '#00ff88',
  areaTop: '#00ff8840',
  areaBottom: '#00ff8800',
  label: '上涨趋势',
  icon: '▲'
};

const DOWN_THEME = {
  primary: '#ff4757',
  primaryDim: 'rgba(255, 71, 87, 0.15)',
  primaryGlow: 'rgba(255, 71, 87, 0.3)',
  secondary: '#ff2244',
  lineColor: '#ff4757',
  areaTop: '#ff475740',
  areaBottom: '#ff475700',
  label: '下跌趋势',
  icon: '▼'
};

const NEUTRAL_THEME = {
  primary: '#00d4ff',
  primaryDim: 'rgba(0, 212, 255, 0.15)',
  primaryGlow: 'rgba(0, 212, 255, 0.3)',
  secondary: '#0099cc',
  lineColor: '#00d4ff',
  areaTop: '#00d4ff40',
  areaBottom: '#00d4ff00',
  label: '震荡',
  icon: '◆'
};

export function useTrendTheme(etfData, selectedSymbol) {
  return useMemo(() => {
    const data = etfData[selectedSymbol];
    if (!data || !data.lastPrice || !data.prevClose) return NEUTRAL_THEME;
    
    const change = ((data.lastPrice - data.prevClose) / data.prevClose) * 100;
    
    if (change > 0.1) return UP_THEME;
    if (change < -0.1) return DOWN_THEME;
    return NEUTRAL_THEME;
  }, [etfData, selectedSymbol]);
}

export function getChartThemeColors(isUp) {
  return isUp ? UP_THEME : DOWN_THEME;
}

export { UP_THEME, DOWN_THEME, NEUTRAL_THEME };
