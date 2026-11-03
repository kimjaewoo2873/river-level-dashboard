import { useCallback, useEffect, useRef, useState } from 'react';
import { api, post } from '../api.js';

export function useDashboard() {
  const [models, setModels] = useState([]);
  const [stations, setStations] = useState([]);
  const [rowCount, setRowCount] = useState(0);
  const [station, setStation] = useState('');
  const [rows, setRows] = useState([]);
  const [rowId, setRowId] = useState('');
  const [modelId, setModelId] = useState('');
  const [context, setContext] = useState(null);
  const [live, setLive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [runError, setRunError] = useState('');
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const currentKey = `${station}/${rowId}/${modelId}`;
  const keyRef = useRef(currentKey);
  keyRef.current = currentKey;

  useEffect(() => {
    const controller = new AbortController();
    api('/api/bootstrap', { signal: controller.signal }).then(data => {
      setModels(data.models); setStations(data.stations); setRowCount(data.row_count);
      setStation(data.stations[0] || ''); setModelId(data.models[0]?.id || '');
    }).catch(e => { if (!controller.signal.aborted) { setError(e.message); setLoading(false); } });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!station) return;
    const controller = new AbortController();
    setLoading(true); setError('');
    api('/api/station?' + new URLSearchParams({ station }), { signal: controller.signal }).then(data => {
      setRows(data.rows); setRowId(data.rows[0]?.row_id || '');
      if (!data.rows.length) { setLoading(false); setError('선택 관측소에 관측행이 없습니다.'); }
    }).catch(e => { if (!controller.signal.aborted) { setError(e.message); setLoading(false); } });
    return () => controller.abort();
  }, [station]);

  useEffect(() => {
    if (!station || !rowId || !modelId) return;
    const controller = new AbortController();
    setLoading(true); setContext(null); setLive(null); setRunError(''); setError('');
    const query = new URLSearchParams({ station, row_id: rowId, model: modelId });
    api('/api/context?' + query, { signal: controller.signal }).then(data => {
      setContext(data); setLoading(false);
    }).catch(e => { if (!controller.signal.aborted) { setError(e.message); setLoading(false); } });
    return () => controller.abort();
  }, [station, rowId, modelId, revision]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  const selectStation = value => {
    setContext(null); setLive(null); setRows([]); setRowId(''); setStation(value);
  };
  const selectRow = value => { setContext(null); setLive(null); setRowId(value); };
  const selectModel = value => {
    setContext(null); setLive(null); setModelId(value);
    // 라이브러리에서 현재 모델을 다시 선택해도 조회가 재개되어야 합니다.
    setRevision(previous => previous + 1);
  };
  const refresh = () => setRevision(value => value + 1);

  const runPrediction = async () => {
    if (!context || pending || loading) return;
    const key = currentKey;
    setPending(true); setRunError('');
    try {
      const result = await post('/api/predict', { model: modelId, row_id: rowId });
      if (keyRef.current === key) { setLive(result); setNotice('모델 예측을 완료했습니다.'); }
    } catch (e) {
      if (keyRef.current === key) { setRunError(e.message); setNotice(e.message); }
    } finally { setPending(false); }
  };

  const reloadModels = useCallback(async () => {
    if (pending) return;
    try {
      const data = await post('/api/reload');
      setModels(data.models);
      setModelId(previous => data.models.some(m => m.id === previous) ? previous : data.models[0]?.id || '');
      setRevision(value => value + 1); setNotice('모델 목록을 갱신했습니다.');
    } catch (e) { setNotice(e.message); }
  }, [pending]);

  return { models, stations, rowCount, station, rows, rowId, modelId, context, live,
    loading, pending, error, runError, notice, selectStation, selectRow, selectModel,
    refresh, runPrediction, reloadModels };
}
