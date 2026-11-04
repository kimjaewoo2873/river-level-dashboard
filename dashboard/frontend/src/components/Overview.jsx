import { useState } from 'react';
import { number } from '../api.js';
import ForecastChart from './ForecastChart.jsx';
import ObservationPicker from './ObservationPicker.jsx';

function Metric({ label, value, unit, footer, icon, forecast = false, id }) {
  return <article className={`metric ${forecast ? 'forecast' : ''}`}><div className="metric-label">{label}</div><div className="metric-number"><span id={id}>{value}</span><small>{unit}</small></div><div className="metric-footer">{footer}</div></article>;
}

function Environment({ row }) {
  const features = [
    ['cat_area', '집수면적', null], ['wsarea', '상류 유역면적', null],
    ['mean_elevation', '평균 고도', 'm'], ['mean_slope', '평균 경사', null],
    ['urban_ratio', '시가화 비율', '%'], ['forest_ratio', '산림 비율', '%'], ['stream_order', '하천차수', '차'],
  ];
  return <article className="panel environment-panel"><div className="panel-heading"><div><h2>유역환경 정보</h2><p>선택 관측소의 고정 환경 특성</p></div></div><div className="env-grid">{features.map(([key, name, unit]) => <div className="env-item" key={key}><span>{name}{!unit && ' · 원자료 단위'}</span><b>{number(row?.[key], key === 'stream_order' ? 2 : 1)}</b>{unit && <small>{unit}</small>}{unit === '%' && <div className="bar"><i style={{ width: `${Math.max(0, Math.min(100, Number(row?.[key] || 0)))}%` }} /></div>}</div>)}</div></article>;
}

export default function Overview({ data, goModels }) {
  const [chartMode, setChartMode] = useState('levels');
  const { models, stations, station, rows, rowId, modelId, context, live, loading, pending,
    runError, selectStation, selectRow, selectModel, refresh, runPrediction } = data;
  const model = models.find(m => m.id === modelId);
  const row = context?.row;
  const prediction = live?.prediction ?? context?.prediction;
  const delta = row ? Number(row.wl_t) - Number(row.wl_t_minus_1h) : null;
  let status = model?.saved_available ? '저장 CSV 조회 중. 직접 실행하면 모델 계산값과 비교합니다.' : '이 모델은 전체 예측 CSV가 없습니다. 모델 직접 실행을 이용하세요.';
  if (model?.saved_available && !model?.live_available) status = 'CSV 조회 전용입니다. 미리 계산된 예측값을 표시하며 새 입력의 직접 계산은 지원하지 않습니다.';
  if (live) status = `동일 시각 ${live.snapshot_rows}개 관측소 입력으로 계산 완료.${live.difference == null ? '' : ` 저장 CSV와 차이 ${live.difference.toExponential(2)} m.`}`;
  if (runError) status = runError;
  if (pending) status = '처음 실행하면 모델을 불러옵니다. 같은 시각 입력만 사용합니다.';

  return <section id="page-overview" className="page" aria-busy={loading}>
    <ObservationPicker data={data} />
    <div className="section-line"><div><b id="station-label">{loading ? '관측 데이터 불러오는 중' : row?.station_id || '관측소를 선택하세요'}</b><span className="muted">{context && `호우 ${String(context.event).padStart(2, '0')} · ${row.row_id}`}</span></div><span className="source-badge" id="mode-label">{loading ? '조회 중' : live ? '모델 직접 실행 완료' : prediction != null ? '저장 CSV 조회' : '모델 실행 필요'}</span></div>
    <div className="metrics">
      <Metric label="현재 하천수위" value={number(row?.wl_t)} unit="m" icon="↗" footer={delta == null ? '기준시점의 관측값' : `최근 1시간 ${delta >= 0 ? '+' : ''}${number(delta)} m`} />
      <Metric label="향후 6시간 최대 상승량" value={number(prediction)} unit="m" icon="✧" forecast id="forecast-value" footer={live ? '저장된 모델로 방금 계산한 예측' : prediction == null ? '직접 실행하여 예측값을 확인하세요.' : '저장된 예측값 · 실제 정답 아님'} />
      <Metric label="최근 6시간 누적 강수" value={number(row?.sfc_rain_6h, 1)} unit="mm" icon="☂" footer="지상기상 기반 · 예측시점까지" />
      <Metric label="개발용 검증 RMSE" value={number(model?.oof_rmse, 4)} unit="m" icon="◎" footer="호우사상 4분할 OOF · 낮을수록 좋음 · 공식 점수 아님" />
    </div>
    <div className={`prediction-explanation ${prediction == null ? 'awaiting' : ''}`} role="status"><div><b>{loading ? '관측 정보 조회 중' : prediction == null ? '선택한 시점의 모델 실행이 필요합니다.' : `현재 ${number(row?.wl_t)}m에서 향후 6시간 내 최대 ${number(Number(row?.wl_t) + Number(prediction))}m로 예측합니다.`}</b><p>{prediction == null ? '모델 실행 후 예측값이 표시됩니다. 최초 실행 시 모델을 불러옵니다.' : `예측 상승량 ${number(prediction)}m · 최고점에 도달하는 시각과 시간별 미래 수위는 예측하지 않습니다.`}</p></div><span className="tag">{model?.name}</span></div>
    <div className="main-grid">
      <article className="panel chart-panel">
        <div className="panel-heading"><div><h2>{chartMode === 'rain' ? '과거 강수량' : '수위 변화와 예측'}</h2><p>{chartMode === 'rain' ? '기준시점까지 기록된 1시간 누적 강수량 (mm)' : '과거 24시간 관측과 향후 6시간 내 최대 수위 (m)'}</p></div><div className="segmented">{[['levels', '수위'], ['rain', '강수']].map(([mode, label]) => <button key={mode} className={mode === chartMode ? 'active' : ''} aria-pressed={mode === chartMode} onClick={() => setChartMode(mode)}>{label}</button>)}</div></div>
        <div className="chart-legend"><span><i className="legend-line" />{chartMode === 'rain' ? '관측된 강수량' : '관측된 수위'}</span>{chartMode === 'levels' && <span><i className="legend-dash" />예측 구간 내 최대 수위</span>}</div>
        <div className="chart" aria-label="과거 수위 및 최대 수위 예측 차트"><ForecastChart context={context} prediction={prediction} mode={chartMode} /></div>
        <p className="chart-interaction-hint">마우스 또는 Tab 키로 기록별 값 확인 · 상단 값은 선택한 기준시점 기준</p><div className="chart-note"><span>ⓘ</span><span>{chartMode === 'rain' ? '같은 호우 내 제공된 행에서 기준시점까지의 1시간 누적 강수를 표시합니다. 미래 강수는 표시하지 않습니다.' : '점선은 향후 6시간 내 최고 수위의 예측값입니다. 도달 시각이나 시간별 미래 수위를 나타내지 않습니다.'}</span></div>
      </article>
      <article className="panel run-panel">
        <div className="panel-heading"><div><h2>{model?.live_available ? '예측 실행' : '예측 조회'}</h2></div></div>
        <div className="runner-model"><div><b>{model?.name || '모델 불러오는 중'}</b><small>{model?.family}</small></div></div>
        <div className="runner-row"><span>실행 환경</span><b>{model?.live_available ? 'CPU' : '저장 CSV'}</b></div>
        <div className="runner-row"><span>입력 변수</span><b>{model?.feature_summary || `${model?.feature_count ?? '—'}개`}</b></div>
        <div className="runner-row"><span>관측소</span><b>{row?.station_id || '—'}</b></div>
        <div className="runner-row"><span>선택 시점</span><b>{row?.timestamp || '—'}</b></div>
        <div className="runner-divider" /><p className="runner-explainer">{model?.live_available ? '저장된 모델로 동일 시각 관측소 입력을 처리하고, 선택한 관측소의 예측값을 계산합니다.' : '선택한 관측소·기준시점에 해당하는 저장 CSV의 예측값을 조회합니다.'}</p>
        <button id="predict-button" className="button primary full" disabled={pending || loading || !context || !model?.live_available} onClick={runPrediction}>{pending ? '예측 계산 중…' : !model?.live_available ? 'CSV 조회 전용' : '모델 직접 실행'}</button>
        <p id="run-status" className={`run-status ${runError ? 'error' : ''}`} role="status">{status}</p>
        <div className="runner-foot"><i />원본 데이터와 모델 파일을 변경하지 않습니다.</div>
      </article>
    </div>
    <div className="bottom-grid"><Environment row={row} /><article className="panel compare-panel"><div className="panel-heading"><div><h2>모델별 검증 성능</h2><p>같은 호우 분할의 OOF RMSE · 낮을수록 좋음</p></div><button className="text-button" onClick={goModels}>모델 비교</button></div><div id="comparison-list">{[...models].sort((a, b) => (a.oof_rmse ?? Infinity) - (b.oof_rmse ?? Infinity)).map((m, i) => <div key={m.id} className="comparison-row"><span className="comparison-index">{String(i + 1).padStart(2, '0')}</span><span className="comparison-name">{m.name}{m.status_label && <small className="model-status-label">{m.status_label}</small>}</span><b>{number(m.oof_rmse, 4)}</b><small>m</small></div>)}</div></article></div>
  </section>;
}
