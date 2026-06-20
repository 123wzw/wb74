import { useReducer, useEffect, useTransition, useCallback, useRef } from 'react';
import wsService from './services/websocket';
import { ETF_LIST } from './utils/format';
import { createHistoryBuffer } from './utils/RingBuffer';
import Header from './components/Header';
import ETFOverview from './components/ETFOverview';
import SpreadChart from './components/SpreadChart';
import SignalPanel from './components/SignalPanel';
import MarketDepth from './components/MarketDepth';
import InstitutionalFlow from './components/InstitutionalFlow';
import './styles/App.css';

const HISTORY_SIZE = 500;
const SIGNAL_LIMIT = 50;

const initialState = {
  etfData: {},
  spreadHistory: {},
  fundFlowData: {},
  signals: [],
  isConnected: false,
  selectedSymbol: '510050'
};

function initSpreadHistory() {
  const map = {};
  ETF_LIST.forEach(etf => {
    map[etf.symbol] = createHistoryBuffer(HISTORY_SIZE);
  });
  return map;
}

function reducer(state, action) {
  switch (action.type) {
    case 'SET_CONNECTED':
      return { ...state, isConnected: action.payload };

    case 'SELECT_SYMBOL':
      return { ...state, selectedSymbol: action.payload };

    case 'INIT_DATA': {
      const etfMap = {};
      const historyMap = initSpreadHistory();
      const fundFlowMap = {};
      
      action.payload.forEach(item => {
        etfMap[item.symbol] = item.latest;
        const buffer = historyMap[item.symbol];
        if (buffer && item.spreadHistory) {
          item.spreadHistory.forEach(h => buffer.push(h));
        }
      });

      (action.fundFlow || []).forEach(item => {
        fundFlowMap[item.symbol] = item;
      });
      
      return {
        ...state,
        etfData: etfMap,
        spreadHistory: historyMap,
        fundFlowData: fundFlowMap
      };
    }

    case 'BATCH_TICKS': {
      const newEtfData = { ...state.etfData };
      const newHistory = { ...state.spreadHistory };
      let historyChanged = false;

      action.payload.forEach(tick => {
        newEtfData[tick.symbol] = tick;
        
        const buffer = newHistory[tick.symbol];
        if (buffer) {
          buffer.push({
            spread: tick.spread,
            spreadPercent: tick.spreadPercent,
            midPrice: tick.midPrice,
            timestamp: tick.timestamp
          });
          historyChanged = true;
        }
      });

      return {
        ...state,
        etfData: newEtfData,
        spreadHistory: historyChanged ? newHistory : state.spreadHistory
      };
    }

    case 'BATCH_FUND_FLOW': {
      const newFundFlow = { ...state.fundFlowData };
      action.payload.forEach(item => {
        newFundFlow[item.symbol] = item;
      });
      return { ...state, fundFlowData: newFundFlow };
    }

    case 'ADD_SIGNALS': {
      const merged = [...action.payload, ...state.signals];
      if (merged.length > SIGNAL_LIMIT) {
        merged.length = SIGNAL_LIMIT;
      }
      return { ...state, signals: merged };
    }

    default:
      return state;
  }
}

function App() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [, startTransition] = useTransition();
  const rafRef = useRef(null);
  const pendingTickRef = useRef(null);
  const pendingSignalsRef = useRef(null);
  const pendingFundFlowRef = useRef(null);

  const flushPendingUpdates = useCallback(() => {
    rafRef.current = null;

    if (pendingTickRef.current) {
      const ticks = pendingTickRef.current;
      pendingTickRef.current = null;
      startTransition(() => {
        dispatch({ type: 'BATCH_TICKS', payload: ticks });
      });
    }

    if (pendingFundFlowRef.current) {
      const fundFlow = pendingFundFlowRef.current;
      pendingFundFlowRef.current = null;
      startTransition(() => {
        dispatch({ type: 'BATCH_FUND_FLOW', payload: fundFlow });
      });
    }

    if (pendingSignalsRef.current) {
      const signals = pendingSignalsRef.current;
      pendingSignalsRef.current = null;
      startTransition(() => {
        dispatch({ type: 'ADD_SIGNALS', payload: signals });
      });
    }
  }, [startTransition]);

  const scheduleUpdate = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(flushPendingUpdates);
  }, [flushPendingUpdates]);

  useEffect(() => {
    const connectWS = async () => {
      try {
        await wsService.connect();
        dispatch({ type: 'SET_CONNECTED', payload: true });
      } catch (e) {
        console.error('WebSocket连接失败:', e);
      }
    };

    connectWS();

    const initUnsubscribe = wsService.on('initial', (data, fundFlow) => {
      dispatch({ type: 'INIT_DATA', payload: data, fundFlow });
    });

    const batchTickUnsubscribe = wsService.on('ticks_batch', (ticks) => {
      if (pendingTickRef.current) {
        const existing = pendingTickRef.current;
        const mergedMap = new Map();
        existing.forEach(t => mergedMap.set(t.symbol, t));
        ticks.forEach(t => mergedMap.set(t.symbol, t));
        pendingTickRef.current = Array.from(mergedMap.values());
      } else {
        pendingTickRef.current = ticks;
      }
      scheduleUpdate();
    });

    const batchSignalUnsubscribe = wsService.on('signals_batch', (signals) => {
      if (pendingSignalsRef.current) {
        pendingSignalsRef.current = [...signals, ...pendingSignalsRef.current];
      } else {
        pendingSignalsRef.current = signals;
      }
      scheduleUpdate();
    });

    const fundFlowUnsubscribe = wsService.on('fundflow', (data) => {
      if (pendingFundFlowRef.current) {
        pendingFundFlowRef.current.push(data);
      } else {
        pendingFundFlowRef.current = [data];
      }
      scheduleUpdate();
    });

    const disconnectUnsubscribe = wsService.on('disconnected', () => {
      dispatch({ type: 'SET_CONNECTED', payload: false });
    });

    const connectedUnsubscribe = wsService.on('connected', () => {
      dispatch({ type: 'SET_CONNECTED', payload: true });
    });

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
      initUnsubscribe();
      batchTickUnsubscribe();
      batchSignalUnsubscribe();
      fundFlowUnsubscribe();
      disconnectUnsubscribe();
      connectedUnsubscribe();
      wsService.close();
    };
  }, [scheduleUpdate]);

  const handleSelectSymbol = useCallback((symbol) => {
    dispatch({ type: 'SELECT_SYMBOL', payload: symbol });
  }, []);

  return (
    <div className="dashboard">
      <Header isConnected={state.isConnected} />
      
      <div className="dashboard-body">
        <div className="dashboard-left">
          <ETFOverview 
            etfData={state.etfData} 
            selectedSymbol={state.selectedSymbol}
            onSelect={handleSelectSymbol}
          />
          <MarketDepth 
            etfData={state.etfData[state.selectedSymbol]} 
            symbol={state.selectedSymbol} 
          />
        </div>
        
        <div className="dashboard-center">
          <SpreadChart 
            spreadHistory={state.spreadHistory}
            etfData={state.etfData}
            selectedSymbol={state.selectedSymbol}
          />
          <InstitutionalFlow
            fundFlowData={state.fundFlowData}
            selectedSymbol={state.selectedSymbol}
            etfData={state.etfData}
          />
        </div>
        
        <div className="dashboard-right">
          <SignalPanel 
            signals={state.signals} 
            etfData={state.etfData} 
          />
        </div>
      </div>
    </div>
  );
}

export default App;
