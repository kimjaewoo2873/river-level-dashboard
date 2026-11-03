import { useState } from 'react';
import { useDashboard } from './hooks/useDashboard.js';
import Layout from './components/Layout.jsx';
import Overview from './components/Overview.jsx';
import ModelLibrary from './components/ModelLibrary.jsx';
import ExportResults from './components/ExportResults.jsx';

export default function App() {
  const data = useDashboard();
  const [page, setPage] = useState('overview');
  const [showHelp, setShowHelp] = useState(false);
  return <Layout page={page} setPage={setPage} showHelp={showHelp} setShowHelp={setShowHelp} notice={data.notice}>
    {data.error && <div className="notice error-notice" role="alert"><b>데이터를 불러오지 못했습니다.</b><p>{data.error}</p><button className="button outline" onClick={() => window.location.reload()}>다시 연결</button></div>}
    {/* 탐색 중 선택 상태와 차트 탭을 유지합니다. DOM은 React가 관리합니다. */}
    <div hidden={page !== 'overview'}><Overview data={data} goModels={() => setPage('models')} /></div>
    <div hidden={page !== 'models'}><ModelLibrary models={data.models} pending={data.pending} onReload={data.reloadModels} onSelect={id => { data.selectModel(id); setPage('overview'); }} /></div>
    <div hidden={page !== 'results'}><ExportResults models={data.models} rowCount={data.rowCount} station={data.station} stations={data.stations} /></div>
  </Layout>;
}
