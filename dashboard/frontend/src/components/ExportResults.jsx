import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function ExportResults({ models, rowCount, station, stations }) {
  const [modelId, setModelId] = useState('');
  const [scope, setScope] = useState('all');
  const [exportStation, setExportStation] = useState('');
  const [stationCount, setStationCount] = useState(null);
  const [countLoading, setCountLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [downloading, setDownloading] = useState(false);
  const model = models.find(m => m.id === modelId);
  const availableCount = models.filter(m => m.saved_available).length;
  useEffect(() => {
    if (!models.some(m => m.id === modelId)) setModelId(models.find(m => m.saved_available)?.id || models[0]?.id || '');
  }, [models, modelId]);
  useEffect(() => {
    if (!exportStation && stations.length) setExportStation(station || stations[0]);
  }, [station, stations, exportStation]);
  useEffect(() => {
    setMessage(''); setError('');
  }, [modelId, scope, exportStation]);
  useEffect(() => {
    if (scope !== 'station' || !exportStation) return;
    const controller = new AbortController();
    setCountLoading(true); setStationCount(null); setError('');
    api('/api/station?' + new URLSearchParams({ station: exportStation }), {signal: controller.signal})
      .then(data => { setStationCount({station: exportStation, count: data.rows.length}); setCountLoading(false); })
      .catch(e => { if (!controller.signal.aborted) { setError(e.message); setCountLoading(false); } });
    return () => controller.abort();
  }, [scope, exportStation]);
  const count = scope === 'all' ? rowCount : stationCount?.station === exportStation ? stationCount.count : null;
  const ready = model?.saved_available && count > 0 && !downloading && (scope === 'all' || !countLoading);
  const baseFilename = model?.submission_filename || `${modelId}.csv`;
  const filename = scope === 'station' ? `${baseFilename.replace(/\.csv$/i, '')}_${exportStation}.csv` : baseFilename;
  async function download() {
    if (!ready) return;
    setDownloading(true); setError(''); setMessage('');
    try {
      const query = new URLSearchParams({model: modelId});
      if (scope === 'station') query.set('station', exportStation);
      const response = await fetch('/api/export?' + query);
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || '파일을 준비하지 못했습니다. 다시 시도하세요.');
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a'); link.href = url; link.download = filename;
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(`${filename} 다운로드를 요청했습니다. 브라우저의 다운로드 목록에서 확인하세요.`);
    } catch (e) { setError(e.message); }
    finally { setDownloading(false); }
  }
  return <section id="page-results" className="page"><article className="panel export-panel">
    <h2>다운로드 설정</h2><p>미리 계산해 연결해 둔 CSV를 내려받습니다. 이 화면에서 모델을 새로 실행하지 않습니다.</p><p className="export-final-note">최종 제출: <b>submission_N_blend.csv</b> · L은 비교·대비용입니다. 대회 제출에는 N_blend의 전체 테스트 기록을 선택하세요.</p>
    <div className="export-availability"><div><b>전체 예측 CSV 연결 상태</b><span>{models.length}개 모델 중 {availableCount}개 다운로드 가능</span></div><ul>{models.map(m => <li key={m.id}><span>{m.name}</span><span className={m.saved_available ? 'csv-ready' : 'csv-missing'}>{m.saved_available ? 'CSV 연결됨' : 'CSV 미연결 · 다운로드 불가'}</span></li>)}</ul><p>모니터링에서 한 건을 직접 예측해도 전체 CSV가 자동 생성되지는 않습니다.</p></div>
    <fieldset className="export-step" disabled={downloading}><legend><b>1</b> 다운로드할 모델</legend><label>모델 선택<select value={modelId} onChange={e => setModelId(e.target.value)} aria-label="내보낼 모델">{models.map(m => <option key={m.id} value={m.id}>{m.name}{m.status_label ? ' · ' + m.status_label : ''}{m.saved_available ? ' · CSV 연결됨' : ' · CSV 미연결'}</option>)}</select></label>{model && !model.saved_available && <div className="export-unavailable" role="status">{model.name}의 전체 예측 CSV가 연결되지 않았습니다. CSV가 연결된 모델을 선택하세요.</div>}</fieldset>
    <fieldset className="export-step" disabled={downloading}><legend><b>2</b> 다운로드 범위</legend><div className="export-scopes"><label className={scope === 'all' ? 'selected' : ''}><input type="radio" name="export-scope" value="all" checked={scope === 'all'} onChange={() => setScope('all')} /><span><b>테스트 데이터 전체</b><small>{rowCount.toLocaleString()}행 · 대회 제출 형식</small></span></label><label className={scope === 'station' ? 'selected' : ''}><input type="radio" name="export-scope" value="station" checked={scope === 'station'} onChange={() => setScope('station')} /><span><b>관측소 한 곳</b><small>관측소를 직접 선택 · 분석용 부분집합</small></span></label></div>{scope === 'station' && <div className="export-station-picker"><label>다운로드할 관측소<select value={exportStation} onChange={e => setExportStation(e.target.value)} aria-label="다운로드할 관측소">{stations.map(s => <option key={s}>{s}</option>)}</select></label><p>이 페이지에서 별도로 선택합니다. 선택한 관측소의 모든 호우·시점 기록을 포함합니다.</p></div>}</fieldset>
    <div className="export-summary"><div><span>선택 모델</span><b>{model?.name || '—'}</b></div><div><span>다운로드 범위</span><b>{scope === 'all' ? '모든 관측소 · 전체 테스트 기록' : `${exportStation} · 모든 호우·시점`}</b></div><div><span>예상 행 수</span><b>{count == null ? '확인 중…' : `${count.toLocaleString()}행`}</b></div><div><span>파일명</span><b>{modelId ? filename : '—'}</b></div><div><span>컬럼 / 단위</span><b>row_id, pred_maxrise_6h / m</b></div></div>
    <div className="export-actions"><button className="button primary" disabled={!ready} onClick={download}>{downloading ? 'CSV 준비 중…' : `↓ ${scope === 'all' ? '전체 ' + rowCount.toLocaleString() + '행' : exportStation} 예측 CSV 다운로드`}</button></div>
    {error && <p className="export-error" role="alert">{error}</p>}{message && <p className="export-success" role="status">{message}</p>}
    <p className="export-footnote">관측소별 파일은 대회 제출용 전체 파일이 아닙니다. 직접 실행한 한 건의 예측은 이 저장 파일에 추가되거나 덮어써지지 않습니다.</p>
  </article></section>;
}
