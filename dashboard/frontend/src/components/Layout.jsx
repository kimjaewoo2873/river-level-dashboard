const navigation = [['overview', '01', '예측 모니터링'], ['models', '02', '모델 라이브러리'], ['results', '03', '결과 내보내기']];
export const pageLabels = {
  overview: ['예측 모니터링', '하천수위 예측 조회', '관측소와 기준시점을 선택해 향후 6시간의 최대 수위 상승량을 조회합니다.'],
  models: ['모델 라이브러리', '모델 구성 및 검증 결과', '등록된 모델의 입력 변수와 검증 성능을 비교합니다.'],
  results: ['결과 내보내기', '예측 결과 다운로드', '저장된 예측 CSV의 모델과 다운로드 범위를 선택합니다.'],
};

export default function Layout({page, setPage, showHelp, setShowHelp, notice, children}) {
  const label = pageLabels[page];
  return <>
    <aside className="sidebar">
      <a className="brand" href="/" aria-label="호우주의보 홈"><span>호우주의보<small>하천수위 예측 분석</small></span></a>
      <div className="workspace"><div>DC&M-C<small>2026 DATA·AI 분석 경진대회</small></div></div>
      <nav aria-label="주요 메뉴">{navigation.map(([key, index, name]) => <button key={key} title={name} className={`nav ${page === key ? 'active' : ''}`} aria-label={name} aria-current={page === key ? 'page' : undefined} onClick={() => setPage(key)}><span>{index}</span><span className="nav-title">{name}</span></button>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-note">주최 측 제공 데이터 기반<br />예측 결과 분석·시연용</div></div>
    </aside>
    <div className="shell">
      <header className="topbar"><div className="breadcrumb">하천수위 분석 <span>/</span><b>{label[0]}</b></div><span className="environment">로컬 실행 · 테스트 데이터</span></header>
      <main>
        <div className="page-heading"><div><h1 id="page-title">{label[1]}</h1><p>{label[2]}</p></div><button className="button outline" aria-expanded={showHelp} onClick={() => setShowHelp(v => !v)}>데이터 안내</button></div>
        {showHelp && <div className="notice"><b>합성 시각 · 익명 관측소</b><p>날짜는 실제 관측 날짜가 아닙니다. Test 정답은 비공개이며 표시된 검증 성능은 개발용 OOF 결과입니다. 실제 위치나 공식 홍수 위험 등급은 제공하지 않습니다.</p></div>}
        {children}
        <footer><span>DC&M-C · 2026 DATA·AI 분석 경진대회</span><span>테스트 데이터 기반 시연</span></footer>
      </main>
    </div>
    <div id="toast" role="status" className={notice ? 'show' : ''}>{notice}</div>
  </>;
}
