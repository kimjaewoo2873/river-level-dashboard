import { number } from '../api.js';

export default function ModelLibrary({models, pending, onReload, onSelect}) {
  return <section id="page-models" className="page">
    <div className="library-toolbar"><p>등록 모델 {models.length}개 · 같은 호우사상 4분할로 검증</p><button className="button outline" disabled={pending} onClick={onReload}>모델 목록 갱신</button></div>
    <div className="panel model-table-wrap"><table className="model-table"><caption>모델별 개발용 검증 성능 및 연결 상태</caption><thead><tr><th scope="col">모델</th><th scope="col">구성</th><th scope="col">입력 변수</th><th scope="col">OOF RMSE (m)</th><th scope="col">전체 예측 CSV</th><th scope="col">선택</th></tr></thead><tbody>{models.map(m => <tr key={m.id}><th scope="row">{m.name}</th><td>{m.description}</td><td>{m.feature_count ?? '—'}개</td><td className="numeric">{number(m.oof_rmse, 6)}</td><td><span className={m.saved_available ? 'csv-ready' : 'csv-missing'}>{m.saved_available ? '연결됨' : '미연결'}</span></td><td><button className="button outline" disabled={pending} onClick={() => onSelect(m.id)}>이 모델 사용</button></td></tr>)}</tbody></table></div>
    <div className="model-reading-note"><b>검증 결과 해석</b><p>RMSE는 낮을수록 좋습니다. 위 값은 개발용 검증 결과이며 대회의 공식 평가 점수가 아닙니다. CSV 미연결 모델도 예측 모니터링에서 직접 실행할 수 있습니다.</p></div>
  </section>;
}
