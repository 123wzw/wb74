import { useEffect, useRef, memo, useMemo } from 'react';
import * as echarts from 'echarts';
import { ETF_LIST, ETF_COLORS, formatVolume } from '../utils/format';
import './InstitutionalFlow.css';

const INST_COLORS = [
  '#00d4ff',
  '#00ff88',
  '#ffd700',
  '#ff6b6b',
  '#a855f7',
  '#ff9500'
];

function InstitutionalFlow({ fundFlowData, selectedSymbol, etfData }) {
  const chartRef = useRef(null);
  const chartInstanceRef = useRef(null);

  const currentFund = fundFlowData[selectedSymbol];

  const isUpTrend = useMemo(() => {
    const data = etfData[selectedSymbol];
    if (!data) return true;
    const change = data.lastPrice - data.prevClose;
    return change >= 0;
  }, [etfData, selectedSymbol]);

  const themeColor = isUpTrend ? '#00ff88' : '#ff4757';
  const themeGradient = isUpTrend
    ? ['#00ff88', '#00cc6a', '#00994d']
    : ['#ff4757', '#ff2244', '#cc1133'];

  useEffect(() => {
    if (!chartRef.current) return;

    chartInstanceRef.current = echarts.init(chartRef.current, null, {
      renderer: 'canvas'
    });

    const handleResize = () => {
      chartInstanceRef.current?.resize();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chartInstanceRef.current?.dispose();
      chartInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartInstanceRef.current;
    if (!chart || !currentFund) return;

    const allocations = currentFund.allocations || [];

    const option = {
      backgroundColor: 'transparent',
      animation: true,
      animationDuration: 600,
      animationEasing: 'cubicOut',
      tooltip: {
        trigger: 'item',
        backgroundColor: 'rgba(20, 26, 58, 0.95)',
        borderColor: '#2a3470',
        borderWidth: 1,
        textStyle: {
          color: '#fff',
          fontSize: 12
        },
        formatter: function(params) {
          const flow = formatVolume(params.data?.flow || 0);
          return `<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
            <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${params.color}"></span>
            <span style="font-weight:bold">${params.name}</span>
          </div>
          <div style="color:#8a93c7;margin-top:4px;">
            占比: <span style="color:#fff;font-weight:bold">${params.percent.toFixed(2)}%</span><br/>
            流入: <span style="color:${themeColor};font-weight:bold">${flow}</span>
          </div>`;
        }
      },
      legend: {
        orient: 'vertical',
        right: 10,
        top: 'center',
        itemGap: 8,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: {
          color: '#8a93c7',
          fontSize: 11
        },
        formatter: function(name) {
          const inst = allocations.find(a => a.name === name);
          if (inst) {
            return `${name} ${(inst.ratio * 100).toFixed(1)}%`;
          }
          return name;
        }
      },
      series: [
        {
          name: '机构资金',
          type: 'pie',
          radius: ['45%', '72%'],
          center: ['35%', '50%'],
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 4,
            borderColor: '#0a0e27',
            borderWidth: 2
          },
          label: {
            show: false
          },
          emphasis: {
            label: {
              show: true,
              fontSize: 14,
              fontWeight: 'bold',
              color: '#fff',
              formatter: '{b}\n{d}%'
            },
            itemStyle: {
              shadowBlur: 20,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            }
          },
          data: allocations.map((inst, index) => ({
            name: inst.name,
            value: +(inst.ratio * 100).toFixed(2),
            flow: inst.flow,
            change: inst.change,
            itemStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 1, 1, [
                { offset: 0, color: INST_COLORS[index % INST_COLORS.length] },
                { offset: 1, color: INST_COLORS[index % INST_COLORS.length] + '99' }
              ])
            }
          }))
        }
      ],
      graphic: [
        {
          type: 'group',
          left: '27%',
          top: 'center',
          style: {
            textAlign: 'center'
          },
          children: [
            {
              type: 'text',
              style: {
                text: currentFund.name || '',
                fill: '#8a93c7',
                fontSize: 11,
                textAlign: 'center',
                y: -18
              }
            },
            {
              type: 'text',
              style: {
                text: formatVolume(currentFund.totalFlow),
                fill: themeColor,
                fontSize: 16,
                fontWeight: 'bold',
                textAlign: 'center',
                fontFamily: 'Courier New',
                y: 6
              }
            },
            {
              type: 'text',
              style: {
                text: isUpTrend ? '净流入 ↑' : '净流出 ↓',
                fill: themeColor,
                fontSize: 11,
                textAlign: 'center',
                y: 26
              }
            }
          ]
        }
      ]
    };

    chart.setOption(option, true);
  }, [currentFund, isUpTrend, themeColor]);

  const etfFundList = useMemo(() => {
    return ETF_LIST.map(etf => {
      const fund = fundFlowData[etf.symbol];
      const data = etfData[etf.symbol];
      const change = data?.lastPrice && data?.prevClose
        ? ((data.lastPrice - data.prevClose) / data.prevClose * 100)
        : 0;
      return {
        symbol: etf.symbol,
        name: etf.name,
        totalFlow: fund?.totalFlow || 0,
        netFlow: fund?.netFlow || 0,
        isUp: change >= 0
      };
    });
  }, [fundFlowData, etfData]);

  return (
    <div className="institutional-flow panel">
      <div className="panel-header">
        <div className="panel-title">
          <span className="title-bar" style={{ background: `linear-gradient(180deg, ${themeColor}, transparent)` }}></span>
          机构资金异动
        </div>
        <div className={`trend-badge ${isUpTrend ? 'up' : 'down'}`}>
          <span className="trend-icon">{isUpTrend ? '▲' : '▼'}</span>
          <span>{isUpTrend ? '上涨趋势' : '下跌趋势'}</span>
        </div>
      </div>

      <div className="flow-chart-wrapper">
        <div className="flow-chart" ref={chartRef} />
        
        <div className="flow-etf-tabs">
          {etfFundList.map(etf => (
            <div
              key={etf.symbol}
              className={`flow-etf-tab ${selectedSymbol === etf.symbol ? 'active' : ''}`}
              style={{
                '--tab-color': ETF_COLORS[etf.symbol],
                '--trend-color': etf.isUp ? '#00ff88' : '#ff4757'
              }}
            >
              <div className="tab-name">{etf.name.replace('ETF', '')}</div>
              <div className="tab-flow" style={{ color: etf.isUp ? '#00ff88' : '#ff4757' }}>
                {etf.netFlow >= 0 ? '+' : ''}{formatVolume(etf.netFlow)}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flow-detail-list">
        {(currentFund?.allocations || []).map((inst, index) => (
          <div key={inst.id} className="flow-detail-item">
            <div className="detail-left">
              <span className="detail-dot" style={{ background: INST_COLORS[index % INST_COLORS.length] }}></span>
              <span className="detail-name">{inst.name}</span>
            </div>
            <div className="detail-right">
              <span className="detail-ratio">{(inst.ratio * 100).toFixed(1)}%</span>
              <span className={`detail-change ${inst.change >= 0 ? 'up' : 'down'}`}>
                {inst.change >= 0 ? '+' : ''}{inst.change}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default memo(InstitutionalFlow, (prev, next) => {
  if (prev.selectedSymbol !== next.selectedSymbol) return false;
  
  const pf = prev.fundFlowData[prev.selectedSymbol];
  const nf = next.fundFlowData[next.selectedSymbol];
  if (pf?.timestamp !== nf?.timestamp) return false;

  const pd = prev.etfData[prev.selectedSymbol];
  const nd = next.etfData[next.selectedSymbol];
  return pd?.lastPrice === nd?.lastPrice && pd?.prevClose === nd?.prevClose;
});
