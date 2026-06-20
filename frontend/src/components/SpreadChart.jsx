import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as echarts from 'echarts';
import { ETF_LIST, ETF_COLORS, formatPrice, formatSpread } from '../utils/format';
import { useTrendTheme } from '../hooks/useTrendTheme';
import './SpreadChart.css';

const MAX_DISPLAY_POINTS = 200;

function formatTimeLabel(timestamp) {
  const date = new Date(timestamp);
  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`;
}

function buildBaseOption(activeETFs) {
  const series = activeETFs.map(symbol => {
    const etf = ETF_LIST.find(e => e.symbol === symbol);
    const color = ETF_COLORS[symbol];
    return {
      name: etf?.name || symbol,
      type: 'line',
      smooth: true,
      symbol: 'none',
      sampling: 'lttb',
      data: [],
      lineStyle: {
        width: 2,
        color: color,
        shadowColor: color,
        shadowBlur: 10
      },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: color + '40' },
            { offset: 1, color: color + '00' }
          ]
        }
      },
      emphasis: {
        focus: 'series'
      },
      animation: false
    };
  });

  return {
    backgroundColor: 'transparent',
    animation: false,
    legend: {
      data: activeETFs.map(s => ETF_LIST.find(e => e.symbol === s)?.name || s),
      top: 10,
      right: 20,
      textStyle: {
        color: '#8a93c7',
        fontSize: 12
      },
      itemGap: 20
    },
    grid: {
      left: 60,
      right: 30,
      top: 60,
      bottom: 40,
      containLabel: false
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(20, 26, 58, 0.95)',
      borderColor: '#2a3470',
      borderWidth: 1,
      textStyle: {
        color: '#fff',
        fontSize: 12
      },
      axisPointer: {
        type: 'cross',
        lineStyle: {
          color: '#00d4ff',
          type: 'dashed'
        },
        crossStyle: {
          color: '#00d4ff'
        }
      },
      formatter: function(params) {
        if (!params || params.length === 0) return '';
        let html = `<div style="font-weight:bold;margin-bottom:8px;color:#00d4ff">${params[0].axisValue}</div>`;
        params.forEach(param => {
          html += `<div style="display:flex;align-items:center;gap:8px;margin:4px 0;">
            <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${param.color}"></span>
            <span>${param.seriesName}</span>
            <span style="margin-left:auto;font-weight:bold;color:${param.color}">${Number(param.value).toFixed(4)}%</span>
          </div>`;
        });
        return html;
      }
    },
    xAxis: {
      type: 'category',
      data: [],
      axisLine: {
        lineStyle: {
          color: '#2a3470'
        }
      },
      axisLabel: {
        color: '#8a93c7',
        fontSize: 11
      },
      splitLine: {
        show: true,
        lineStyle: {
          color: 'rgba(42, 52, 112, 0.3)',
          type: 'dashed'
        }
      }
    },
    yAxis: {
      type: 'value',
      name: '价差率 (%)',
      nameTextStyle: {
        color: '#8a93c7',
        fontSize: 12
      },
      axisLine: {
        show: false
      },
      axisLabel: {
        color: '#8a93c7',
        fontSize: 11,
        formatter: '{value}%'
      },
      splitLine: {
        lineStyle: {
          color: 'rgba(42, 52, 112, 0.3)',
          type: 'dashed'
        }
      }
    },
    dataZoom: [
      {
        type: 'inside',
        start: 0,
        end: 100
      },
      {
        type: 'slider',
        height: 20,
        bottom: 10,
        start: 0,
        end: 100,
        backgroundColor: 'rgba(20, 26, 58, 0.5)',
        borderColor: '#2a3470',
        fillerColor: 'rgba(0, 212, 255, 0.2)',
        handleStyle: {
          color: '#00d4ff'
        },
        textStyle: {
          color: '#8a93c7'
        }
      }
    ],
    series
  };
}

function SpreadChart({ spreadHistory, etfData, selectedSymbol }) {
  const chartContainerRef = useRef(null);
  const chartInstanceRef = useRef(null);
  const rafRef = useRef(null);
  const lastUpdateRef = useRef(0);
  const prevActiveETFsRef = useRef(null);
  
  const [activeETFs, setActiveETFs] = useState(['510050', '510300', '510500']);

  const toggleETF = useCallback((symbol) => {
    setActiveETFs(prev => {
      if (prev.includes(symbol)) {
        if (prev.length > 1) {
          return prev.filter(s => s !== symbol);
        }
        return prev;
      }
      return [...prev, symbol];
    });
  }, []);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    chartInstanceRef.current = echarts.init(chartContainerRef.current, null, {
      renderer: 'canvas'
    });

    const handleResize = () => {
      chartInstanceRef.current?.resize();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
      chartInstanceRef.current?.dispose();
      chartInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!chartInstanceRef.current) return;
    
    const changed = JSON.stringify(activeETFs) !== JSON.stringify(prevActiveETFsRef.current);
    if (!changed) return;
    
    prevActiveETFsRef.current = activeETFs;
    const option = buildBaseOption(activeETFs);
    chartInstanceRef.current.setOption(option, true);
  }, [activeETFs]);

  const updateChartData = useCallback(() => {
    rafRef.current = null;
    const chart = chartInstanceRef.current;
    if (!chart) return;

    const now = performance.now();
    if (now - lastUpdateRef.current < 32) return;
    lastUpdateRef.current = now;

    const primarySymbol = activeETFs[0];
    const primaryBuffer = spreadHistory[primarySymbol];
    if (!primaryBuffer) return;

    const allHistory = primaryBuffer.toArray();
    const displayData = allHistory.slice(-MAX_DISPLAY_POINTS);
    const xAxisData = displayData.map(h => formatTimeLabel(h.timestamp));

    const seriesData = activeETFs.map(symbol => {
      const buffer = spreadHistory[symbol];
      if (!buffer) return [];
      const arr = buffer.toArray().slice(-MAX_DISPLAY_POINTS);
      return arr.map(h => h.spreadPercent);
    });

    chart.setOption({
      xAxis: { data: xAxisData },
      series: seriesData.map(data => ({ data }))
    }, {
      notMerge: false,
      lazyUpdate: true,
      silent: true
    });
  }, [activeETFs, spreadHistory]);

  useEffect(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(updateChartData);
  }, [spreadHistory, updateChartData]);

  const selectedData = etfData[selectedSymbol];
  const selectedETF = useMemo(
    () => ETF_LIST.find(e => e.symbol === selectedSymbol),
    [selectedSymbol]
  );

  const trendTheme = useTrendTheme(etfData, selectedSymbol);

  const priceChange = useMemo(() => {
    if (!selectedData?.lastPrice || !selectedData?.prevClose) return 0;
    return ((selectedData.lastPrice - selectedData.prevClose) / selectedData.prevClose * 100);
  }, [selectedData?.lastPrice, selectedData?.prevClose]);

  return (
    <div className="spread-chart panel" style={{ '--trend-color': trendTheme.primary }}>
      <div className="panel-header">
        <div className="panel-title">
          <span className="title-bar" style={{ background: `linear-gradient(180deg, ${trendTheme.primary}, transparent)` }}></span>
          买卖价差曲线
        </div>
        <div className="chart-legend-toggle">
          {ETF_LIST.map(etf => (
            <div 
              key={etf.symbol}
              className={`legend-item ${activeETFs.includes(etf.symbol) ? 'active' : ''}`}
              style={{ '--etf-color': ETF_COLORS[etf.symbol] }}
              onClick={() => toggleETF(etf.symbol)}
            >
              <span className="legend-dot"></span>
              <span className="legend-name">{etf.name}</span>
            </div>
          ))}
        </div>
      </div>
      
      <div className="chart-stats" style={{ borderBottomColor: trendTheme.primaryDim }}>
        <div className="stat-item">
          <span className="stat-label">当前选中</span>
          <span className="stat-value" style={{ color: ETF_COLORS[selectedSymbol] }}>
            {selectedETF?.name} ({selectedSymbol})
          </span>
        </div>
        <div className="stat-item">
          <span className="stat-label">最新价</span>
          <span className="stat-value" style={{ color: trendTheme.primary }}>{formatPrice(selectedData?.lastPrice)}</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">涨跌幅</span>
          <span className="stat-value" style={{ color: trendTheme.primary }}>
            {priceChange >= 0 ? '+' : ''}{priceChange.toFixed(2)}%
          </span>
        </div>
        <div className="stat-item">
          <span className="stat-label">价差率</span>
          <span className="stat-value highlight">{selectedData?.spreadPercent?.toFixed(4)}%</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">趋势</span>
          <span className="stat-value" style={{ color: trendTheme.primary }}>
            {trendTheme.icon} {trendTheme.label}
          </span>
        </div>
      </div>
      
      <div className="trend-indicator" style={{ background: `linear-gradient(90deg, transparent, ${trendTheme.primaryDim}, transparent)` }}></div>
      
      <div 
        className="chart-container"
        ref={chartContainerRef}
      />
    </div>
  );
}

export default SpreadChart;
