# 호우주의보 — 하천수위 예측 대시보드

2026 DATA·AI 분석 경진대회 DC&M-C 팀의 웹 대시보드입니다. 관측소와 기준시점을 선택해 향후 6시간 최대 하천수위 상승량을 조회하고, 학습한 모델을 직접 실행하며, 저장된 예측 결과를 CSV로 내려받습니다.

## 구성

- 화면: React 19, Vite 7
- 모델 실행 API: Python
- 기본 조회: N_blend(LightGBM 109개 입력 + CatBoost 93개 입력, 50:50 평균) — CSV 조회 전용
- 기존 모델: L 앙상블, LightGBM J, CatBoost — 직접 실행 가능
- 데이터 안내: 익명 관측소와 합성 시각을 사용하는 분석·시연 도구입니다.

## 처음 실행하는 팀원

이 저장소에는 웹 소스와 미리 빌드한 화면만 포함되어 있습니다. 대회 데이터·학습 모델·제출 예측 CSV는 포함하지 않습니다. 코드를 받은 다음, 팀에서 별도로 전달받은 파일을 저장소 루트 아래에 배치하세요.

```text
river-level-dashboard/
├── dashboard/                     # 웹 코드
└── submission_package/            # 별도 전달 · Git 업로드 제외
    ├── data/test.csv.gz
    ├── submission/
    │   ├── submission_N_blend.csv  # 최종 모델 · CSV 조회 전용
    │   └── submission_L.csv        # 이전 후보
    └── model/
        ├── lightgbm_experiment_J.pkl.gz
        └── catboost_J.pkl.gz
```

저장된 예측 조회·차트·CSV 다운로드에는 `test.csv.gz`, `submission_N_blend.csv`, `submission_L.csv`가 필요합니다. 모델 직접 실행에는 모델 파일 두 개와 Python 라이브러리도 필요합니다. 코드만 받아서는 실제 데이터 화면을 사용할 수 없습니다.

### 저장된 예측 조회

저장소 루트에서 실행합니다. Python 3.10 이상이 필요합니다.

```bash
python3 dashboard/server.py
```

브라우저에서 http://127.0.0.1:8765 를 엽니다. `dashboard/static/`에 빌드 결과가 포함되어 있으므로 조회만 할 때는 Node.js가 필요하지 않습니다.

### React 화면 수정

Node.js 20.19+ 또는 22.12+를 사용하세요. Python 서버를 실행해 둔 상태에서 다른 터미널로 실행합니다.

```bash
npm --prefix dashboard/frontend ci
npm --prefix dashboard/frontend run dev
```

개발 화면: http://127.0.0.1:5173 . 수정할 파일은 `dashboard/frontend/src/`입니다.

수정 후 기본 실행 화면에도 반영하려면 빌드합니다.

```bash
npm --prefix dashboard/frontend run build
```

### 모델 직접 실행

Python 3.12 또는 3.13을 사용합니다.

```bash
python3.12 -m venv dashboard/.venv
dashboard/.venv/bin/python -m pip install -r dashboard/requirements.txt
dashboard/.venv/bin/python dashboard/server.py
```

macOS에서 LightGBM이 OpenMP 런타임을 찾지 못하면 `brew install libomp`가 필요합니다. 먼저 실행한 조회용 Python 서버가 있다면 종료한 뒤 모델 환경의 서버를 실행하세요.

## 화면 기능

- **예측 모니터링:** 관측소·호우사상·기준시점 선택, 수위·강수 차트, 모델 직접 실행. ‘모든 호우에서 시점 선택’은 목록 필터이며 한 번에 선택 시점 한 건만 예측합니다.
- **모델 라이브러리:** 모델 구성·입력 변수·개발용 OOF RMSE·CSV 연결 상태 비교.
- **결과 내보내기:** 미리 등록된 예측 CSV를 전체 또는 관측소별로 다운로드. 한 건 직접 실행 결과는 저장 CSV에 추가되지 않습니다.

## 팀 협업

- 원본 데이터, 모델, 체크포인트, 가상환경, `node_modules`는 커밋하지 않습니다.
- 작업별 브랜치에서 수정 후 PR로 검토합니다.
- `package-lock.json`은 함께 커밋하고 설치할 때 `npm ci`를 사용합니다.
- Python API와 UI를 함께 실행해 변경 내용을 확인합니다.
- 현재 모델 설정과 입력 생성 코드는 등록된 기존 모델 기준입니다. 새로운 학습 결과는 입력 생성 코드·모델·예측 CSV를 맞춰 반영해야 합니다.

상세 실행 및 모델 교체 방법: [dashboard/README.md](dashboard/README.md)
