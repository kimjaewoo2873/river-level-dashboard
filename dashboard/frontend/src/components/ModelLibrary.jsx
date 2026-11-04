import { number } from '../api.js';

export default function ModelLibrary({models, pending, onReload, onSelect}) {
  const candidate = models.find(m => m.comparison_to);
  const previous = models.find(m => m.id === candidate?.comparison_to);
  return <section id="page-models" className="page">
    <div className="library-toolbar"><p>등록 모델 {models.length}개 · 같은 호우사상 4분할로 검증</p><button className="button outline" disabled={pending} onClick={onReload}>모델 목록 갱신</button></div>
    {candidate && previous && <div className="candidate-comparison"><b>개발용 OOF 기준 비교</b><p>{previous.name} {number(previous.oof_rmse, 6)}m → {candidate.name} {number(candidate.oof_rmse, 6)}m <span>(차이 {number(candidate.oof_rmse - previous.oof_rmse, 6)}m)</span></p><small>같은 4분할을 반복 사용한 개발 점수입니다. 공식 Test 점수가 아니며, Test에서 같은 개선을 보장하지 않습니다. 최종 제출은 N_blend, L은 비교·대비용입니다. 두 Test 예측의 상관은 0.9989로 높아 공식 평가에서의 우열은 확인되지 않았습니다.</small></div>}
    <div className="panel model-table-wrap"><table className="model-table"><caption>모델별 개발용 검증 성능 및 연결 상태</caption><thead><tr><th scope="col">모델</th><th scope="col">구성</th><th scope="col">입력 변수</th><th scope="col">OOF RMSE (m)</th><th scope="col">이용 방식</th><th scope="col">선택</th></tr></thead><tbody>{models.map(m => <tr key={m.id}><th scope="row">{m.name}{m.status_label && <small className="model-status-label">{m.status_label}</small>}</th><td>{m.description}</td><td>{m.feature_summary || `${m.feature_count ?? '—'}개`}</td><td className="numeric">{number(m.oof_rmse, 6)}</td><td><span className={m.saved_available ? 'csv-ready' : 'csv-missing'}>{m.saved_available ? 'CSV 연결됨' : 'CSV 미연결'}</span><small className="model-status-label">{m.live_available ? '모델 직접 실행 가능' : 'CSV 조회 전용'}</small></td><td><button className="button outline" disabled={pending} onClick={() => onSelect(m.id)}>이 모델 사용</button></td></tr>)}</tbody></table></div>
    <details className="experiment-review"><summary>추가 실험 O~R6을 최종 모델에 반영하지 않은 이유</summary>
      <p>같은 호우 단위 4분할에서 비교했습니다. 전체 OOF RMSE가 0.001m 이상 낮아지고 네 분할 모두 개선되는지를 확인했습니다. J·L의 기존 채택에는 일부 분할 악화 예외가 있었으며, 후속 실험 결과는 아래 이유로 반영하지 않았습니다.</p>
      <div className="experiment-review-table"><table className="model-table"><caption>후속 실험 및 불채택 근거</caption><thead><tr><th scope="col">실험</th><th scope="col">시도한 내용</th><th scope="col">반영하지 않은 이유</th></tr></thead><tbody>
        <tr><th scope="row">O</th><td>관측소 수위 변화량 통계 13개 추가</td><td>N 대비 개선 약 0.0003m로 작고 분할 4 악화</td></tr>
        <tr><th scope="row">P</th><td>N_blend 예측 보정</td><td>OOF RMSE 0.21451 / 0.21405로 보정 전 0.213788보다 악화</td></tr>
        <tr><th scope="row">Q</th><td>CatBoost에 N 입력 적용 및 평균 조합 비교</td><td>네 분할 모두 개선한 조합도 N_blend 대비 약 0.0007m 개선으로 기준 미달</td></tr>
        <tr><th scope="row">R1~R6</th><td>열 샘플링·트리 크기·최소 표본·정규화·학습률 등 설정 14개 탐색</td><td>개선 폭·분할 일관성 기준 미달 또는 CatBoost와 평균할 때 이득 소멸</td></tr>
      </tbody></table></div><p>후속 설정은 적용하지 않았습니다. N_blend는 LightGBM N 109개 입력과 CatBoost K 93개 입력의 50:50 평균을 유지합니다. 반복 검증으로 개발 점수가 낙관적일 수 있습니다.</p>
    </details>
    <div className="model-reading-note"><b>검증 결과 해석</b><p>RMSE는 낮을수록 좋습니다. 위 값은 개발용 검증 결과이며 대회의 공식 평가 점수가 아닙니다. 모델 연결부가 등록된 항목은 직접 실행할 수 있습니다. CSV 조회 전용 항목은 저장된 결과만 표시합니다.</p></div>
  </section>;
}
