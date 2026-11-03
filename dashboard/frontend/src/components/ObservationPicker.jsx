import { useEffect, useState } from 'react';

export default function ObservationPicker({ data }) {
  const { stations, station, rows, rowId, models, modelId, pending, loading, selectStation, selectRow, selectModel, refresh } = data;
  const [search, setSearch] = useState('');
  const [event, setEvent] = useState('all');
  useEffect(() => { setEvent('all'); }, [station]);
  const matches = stations.filter(s => s.toLowerCase().includes(search.trim().toLowerCase()));
  const options = matches.includes(station) ? matches : [station, ...matches].filter(Boolean);
  const events = [...new Set(rows.map(r => r.event))];
  const visibleRows = event === 'all' ? rows : rows.filter(r => String(r.event) === event);
  const index = visibleRows.findIndex(r => r.row_id === rowId);
  function changeEvent(value) {
    setEvent(value);
    const next = value === 'all' ? rows : rows.filter(r => String(r.event) === value);
    if (!next.some(r => r.row_id === rowId) && next.length) selectRow(next[0].row_id);
  }
  return <div className="observation-picker">
    <div className="picker-heading"><div><b>분석할 관측을 선택하세요</b><span>선택한 시점 한 건을 조회·예측합니다.</span></div><span className="picker-count">{stations.length}개 관측소 · 현재 관측소 {rows.length}행</span></div>
    <div className="filter-bar">
      <label>관측소 검색<input type="search" aria-label="관측소 검색" placeholder="예: ST0358" value={search} disabled={pending} onChange={e => setSearch(e.target.value)} /><select id="station-select" aria-label="관측소" value={station} disabled={pending || !stations.length} onChange={e => selectStation(e.target.value)}>{options.map(s => <option key={s}>{s}{!matches.includes(s) ? ' · 현재 선택' : ''}</option>)}</select>{search && <small role="status">검색 결과 {matches.length}개</small>}</label>
      <label>호우사상<select aria-label="호우사상" value={event} disabled={pending || !rows.length} onChange={e => changeEvent(e.target.value)}><option value="all">모든 호우에서 시점 선택 ({events.length}개)</option>{events.map(e => <option key={e} value={e}>호우 {String(e).padStart(2, '0')}</option>)}</select></label>
      <label className="time-filter">예측 기준시점 <span className="small-tag">합성 시각</span><select id="time-select" aria-label="예측 기준시점" value={rowId} disabled={pending || !rows.length} onChange={e => selectRow(e.target.value)}>{visibleRows.map(r => <option key={r.row_id} value={r.row_id}>{r.timestamp} · 호우 {String(r.event).padStart(2, '0')}</option>)}</select><div className="time-navigation"><button disabled={pending || loading || index <= 0} onClick={() => selectRow(visibleRows[index - 1].row_id)}>← 이전 기록</button><span>{index < 0 ? '—' : index + 1} / {visibleRows.length}</span><button disabled={pending || loading || index < 0 || index >= visibleRows.length - 1} onClick={() => selectRow(visibleRows[index + 1].row_id)}>다음 기록 →</button></div></label>
      <label className="model-filter">분석 모델<select id="model-select" aria-label="분석 모델" value={modelId} disabled={pending || !models.length} onChange={e => selectModel(e.target.value)}>{models.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select><button className="text-button refresh-link" disabled={loading || pending || !rowId} onClick={refresh}>↻ 현재 선택 다시 조회</button></label>
    </div>
  </div>;
}
