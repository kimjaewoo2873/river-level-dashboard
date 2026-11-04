# 호우주의보 · 모델 교체형 웹 대시보드

제공 Test 데이터와 예측 결과를 탐색하고, 팀원별 모델을 교체해 직접 실행하는 로컬 웹 앱입니다. **React 19 + Vite 7 프런트엔드와 Python 추론 API**로 구성했습니다. React 빌드 결과를 포함하므로 단순 실행은 Python 서버만으로 가능합니다.

## 바로 실행: 저장 예측 조회

프로젝트 루트에서 다음을 실행하고 `http://127.0.0.1:8765`를 엽니다.

```bash
python3 dashboard/server.py
```

프로젝트 루트에서 `./dashboard/start.command`를 실행하면 준비된 Python 환경을 선택합니다. `frontend/node_modules`가 설치되어 있으면 먼저 React 화면을 빌드합니다. Finder에서 해당 파일을 열어 실행할 수도 있습니다.

기본 `submission_package/data/test.csv.gz`, `submission_package/submission/submission_N_blend.csv`, `submission_package/submission/submission_L.csv`를 읽습니다. 기본 조회는 N_blend이며 N은 CSV 조회 전용입니다. L 예측은 실제 제출 후보 CSV의 값이며 임의 예측을 생성하지 않습니다. Python 3.10 이상 표준 라이브러리만으로 조회·그래프·내보내기가 작동합니다.

```bash
# 다른 제출 패키지와 포트를 쓸 경우
python3 dashboard/server.py --package /절대경로/submission_package --port 8766
```

## VS Code에서 React 개발하기

Node.js 20.19 이상 또는 22.12 이상이 필요합니다. 이 컴퓨터에서는 Node.js 24.15.0으로 빌드·실행을 확인했습니다. 프로젝트 폴더를 VS Code로 열고 터미널 두 개를 사용합니다.

터미널 1 — Python API:

```bash
dashboard/.venv-models/bin/python dashboard/server.py
```

터미널 2 — React 개발 서버:

```bash
# 최초 설치: 잠금 파일과 같은 버전을 설치
npm --prefix dashboard/frontend ci
npm --prefix dashboard/frontend run dev
```

개발 화면은 `http://127.0.0.1:5173`입니다. JSX/CSS를 수정하면 Vite가 화면을 갱신합니다. `/api` 요청은 8765의 Python 서버로 전달하며 모델 연결 계약은 그대로입니다. 포트가 이미 사용 중이면 같은 서버를 중복 실행하지 말고 실행 중인 서버를 사용하세요.

수정이 끝나면 빌드하여 기본 실행 화면에도 반영합니다.

```bash
npm --prefix dashboard/frontend run build
```

출력은 `dashboard/static/`에 생성됩니다. 이 폴더는 빌드 결과이므로 직접 수정하지 말고 `dashboard/frontend/src/`를 수정하세요. `npm run preview`는 별도 검증 모드이며 4173에서 Python API로 프록시합니다.

## 저장 모델 직접 실행

Python 3.12 또는 3.13 환경을 권장합니다. 학습 당시 버전은 Python 3.13.18이며, 모델 패키지의 라이브러리 버전을 고정했습니다. Python 3.14에서는 이 고정 버전들의 설치가 지원되지 않을 수 있습니다.

```bash
python3.13 -m venv dashboard/.venv
dashboard/.venv/bin/python -m pip install -r dashboard/requirements.txt
dashboard/.venv/bin/python dashboard/server.py
```

macOS에서 `libomp.dylib` 관련 오류가 나면 `brew install libomp`로 LightGBM의 OpenMP 런타임을 설치합니다. 이번 작업에서 실제 추론 검증용 환경은 `dashboard/.venv-models/`에 구성했습니다. 해당 환경이 있다면 `dashboard/.venv-models/bin/python dashboard/server.py`로 실행할 수 있습니다.

대시보드에서 모델과 행을 선택하고 **모델 직접 실행**을 누릅니다. 처음 호출할 때 해당 모델을 불러옵니다. 라이브러리가 없거나 모델 입력이 맞지 않으면 오류 메시지를 표시하며 가짜 예측으로 대체하지 않습니다.

- L: LightGBM J 4개 + CatBoost J 4개, 각각 평균 후 50:50 평균
- J: LightGBM J 4개 평균
- K: CatBoost J 입력 모델 4개 평균
- `features.py`는 제출 통합 노트북에서 입력 생성 함수와 기본 컬럼 정의만 분리했습니다. 기존 노트북을 자동 실행하거나 학습하지 않습니다.
- 교차 관측소 변수가 있으므로 **선택한 시각의 전체 관측소 입력**을 만들어 예측합니다. 선택 시점의 다른 관측소 정보만 사용하고 미래 행·정답은 연결부에 전달하지 않습니다.
- 점선은 예측 구간 내 최대 수위이며 6시간 뒤 수위나 최고점 도달 시각이 아닙니다. 합성 시각이므로 실제 계절·시간대로 해석하지 않습니다.

## 팀원 모델 바꿔 끼우기

### 예측 CSV만 연결

팀원이 Test 전체의 `row_id,pred_maxrise_6h` CSV를 준비하면, `submission_package/submission/`에 보관하고 `models.json`에 항목을 추가합니다.

```json
{
  "id": "team_model_a",
  "name": "팀원 A 모델",
  "family": "모델 종류",
  "owner": "팀원 A",
  "description": "모델과 실험에 대한 설명",
  "oof_rmse": null,
  "feature_count": 28,
  "folds": 4,
  "prediction_csv": "submission/team_a.csv"
}
```

OOF를 모르면 null로 둡니다. 새로운 모델의 점수를 예전 점수로 복사하지 않습니다. 모델 라이브러리에서 **모델 목록 새로고침**을 누르면 서버 재시작 없이 목록을 읽습니다. CSV는 전체 Test ID와 정확히 일치하고 유한한 숫자이며 중복이 없어야 합니다.

### 모델 파일 직접 연결

1. `adapters/example.py`를 `adapters/team_a.py`로 복사합니다.
2. `TeamModelAdapter`의 모델 로딩과 `predict(frame)`를 구현합니다. 팀원 모델의 전처리·입력 열 순서는 이 연결부가 책임집니다.
3. 위 JSON 항목에 `"adapter": "adapters.team_a:TeamModelAdapter"`를 추가합니다. 예측 CSV와 함께 등록할 수도 있습니다.
4. 모델 목록을 새로고침합니다. Python 코드도 수정했다면 서버를 재시작합니다.

계약: `frame`은 동일 합성 시각의 제공 원본 입력 DataFrame입니다. 반환값은 **같은 행 순서의 길이 N인 숫자 배열**이며 단위는 m입니다. `frame`에는 target이 없습니다. 현재 계약은 각 행에 들어 있는 과거 수위·누적 정보와 동일 시각 교차 관측소 변수를 지원하며, 별도 과거 행 시퀀스가 필요한 모델은 연결 계약을 확장해야 합니다.

모델 pickle은 팀이 직접 생성한 신뢰할 수 있는 로컬 파일만 연결합니다. 웹에서 pickle 업로드·실행을 허용하는 기능은 제공하지 않습니다.

## 화면 구성

- 예측 모니터링: 관측소·합성 기준시점·모델 선택, 현재 수위·예측 상승량·강수·개발용 OOF, 과거 수위·강수 그래프, 유역환경
- 모델 라이브러리: 팀원 모델 목록, 사용 모델 전환, 등록 정보 새로고침
- 결과 내보내기: 등록된 전체 예측 CSV 또는 선택 관측소 부분집합 다운로드
- 직접 실행 결과와 저장 예측 조회는 상태 표시로 구분합니다. 직접 실행 후 L의 저장 CSV와 예측 차이를 확인할 수 있습니다.
- 실제 Test 정답·공식 위험 등급·실제 위치·실시간 관측은 표시하지 않습니다.

## 모델·UI 분리 구조

```text
dashboard/
  server.py           HTTP API·원본 데이터 조회·CSV 검사
  models.json         모델 등록부 (UI 수정 없이 모델 추가)
  features.py         기존 최종 모델 93개 입력 생성
  adapters/           팀원별 전처리·모델 실행
  frontend/
    src/App.jsx       React 앱 조립·페이지 전환
    src/components/   레이아웃·차트·모니터링·모델·내보내기 컴포넌트
    src/hooks/        API 조회·선택·추론 상태 관리
    src/api.js        API 통신·숫자 표시
    src/styles.css    기존 디자인·반응형 스타일
    package.json      React·Vite 의존성·실행 명령
    package-lock.json 재현 가능한 프런트엔드 설치 버전
    vite.config.js    빌드·개발 서버·Python API 프록시
  static/             React 빌드 결과 (직접 편집하지 않음)
  requirements.txt    직접 추론용 패키지
  tests/              데이터·추론 계약 검증
```

## 제출·데모

이 폴더를 제출 패키지에 포함한다면 가상환경 폴더 `.venv*`, `frontend/node_modules`와 `__pycache__`는 제외하고 `--package`로 데이터·모델 패키지 경로를 지정하세요. 소스와 데이터는 로컬에서만 사용합니다. 서버는 127.0.0.1에만 연결되며 로그인·외부 배포는 구성하지 않았습니다.

데모 영상은 관측소/모델 선택 → 저장 예측 확인 → 직접 모델 실행 → CSV와 예측 일치 확인 → 다운로드 순서로 녹화할 수 있습니다. 외부 폰트를 읽지 못해도 시스템 폰트로 표시됩니다. 프런트엔드 스크립트·차트 라이브러리 CDN 의존은 없습니다.

## 검증 기록 (2026-11-03)

- 실제 186,263행 Test·465개 관측소·30개 시간 구간 및 제출 CSV의 ID 일치 검사 통과.
- 첫 시점·최대 예측이 있는 시점·마지막 시점의 전체 관측소에서 최종 앙상블을 실제 실행하고 기존 L CSV와 최대 절대 오차 1e-6m 이내 일치 확인.
- 화면의 ST0358 직접 실행에서 저장 CSV와 차이 0 확인.
- 관측소 변경, 모델 화면 전환, 수위/강수 전환, 내보내기 화면을 브라우저로 확인. 1280px 화면에서 가로 넘침 없음 확인.
- CSV 다운로드 API의 ST0358 413행, 전체 186,263행의 행 수·컬럼·ID 고유성 검사 통과.
- 과거 관측 그래프에 미래 행이 섞이지 않으며 관측소/행 ID가 다른 요청을 거부하는 검사 통과.

```bash
dashboard/.venv-models/bin/python -m unittest discover -s dashboard/tests -v
npm --prefix dashboard/frontend run build
```

기본 앱은 외부 배포하지 않은 로컬 결과물입니다. 필요하면 별도 서버 배포 구성을 추가할 수 있습니다.


### React 전환 검증 (2026-11-03)

- 설치 버전: React 19.3.1, Vite 7.3.7. 실제 설치 버전은 package-lock.json으로 고정.
- 프로덕션 빌드 성공. 기존 8765 주소에서 빌드된 React 앱 제공 확인.
- React 화면에서 실제 앙상블 추론과 저장 CSV 차이 0 확인.
- Vite 개발 모드 5173에서 Python API를 통한 LightGBM 직접 실행 성공. Origin 검사를 해제하지 않고 프록시로 연결.
- 관측소 빠른 변경, 모델 재선택, 차트 전환, 모델 목록 새로고침, 내보내기 화면 확인.
- 컴포넌트 오류 경계, 요청 취소 처리, 로딩 중 중복 추론 방지, 실패 메시지 제공.


## 화면 탐색 개선 (2026-11-03)

관측소 검색창에 ID 일부를 입력한 뒤 목록에서 선택합니다. 호우사상을 선택하면 해당 호우의 시점만 표시됩니다. 이전·다음 기록은 필터 내 제공 행을 따라 이동합니다. 선택은 자동 조회되며, 직접 계산하려면 모델 직접 실행을 누릅니다.

예측 해석 문장은 현재 수위에 예측 상승량을 더한 값입니다. 최고점 도달 시각은 제공하지 않습니다. 강수 차트의 0 안내는 화면에서 사용하는 과거 기록 범위에만 해당합니다. 원본 학습·모델 입력 생성 과정은 이번 UI 변경에 포함되지 않습니다.


내보내기 화면은 전체 모델의 CSV 연결 상태를 보여줍니다. CSV 미연결 모델은 다운로드할 수 없습니다. 모델과 범위(전체 또는 관측소 한 곳)를 선택하고 요약을 확인한 뒤 다운로드합니다. 관측소는 내보내기 화면에서 별도로 선택하며 모든 호우·시점 기록을 포함합니다.


화면은 분석 도구 형식으로 정리했습니다. 모델 라이브러리는 비교표이며 ‘이 모델 사용’으로 예측 모니터링에 연결됩니다. 개발용 모델 등록 설명은 화면에서 제거했으므로 새 모델 추가는 이 README의 ‘팀원 모델 바꿔 끼우기’를 참고하세요.


## N_blend 후보 등록 (2026-11-03)

- 기본 조회: `ensemble_n` / N · Ensemble / 개발 OOF RMSE 0.213788m. CSV: `submission/submission_N_blend.csv`.
- 구성: LightGBM 109개 입력 + CatBoost 93개 입력의 예측을 50:50 평균. N 모델 파일은 로드하지 않습니다.
- 기존 L(0.215012m)은 이전 후보로 남기며 J·CatBoost의 직접 실행도 유지합니다.
- N_blend는 저장 CSV 조회·다운로드만 지원합니다. 새 입력 직접 추론 어댑터는 구현하지 않았습니다. N 추론에는 분할별 station_tables 및 군집·동일 시각 교차 관측소 변수의 재현이 필요합니다.
- 후보 비교 수치는 개발용 OOF 기준이며 공식 Test 점수가 아닙니다. 팀은 최종 제출 파일로 N_blend를 선택했습니다.
- 새 CSV도 데이터·모델 파일과 마찬가지로 팀에서 별도 전달받아 배치하며 GitHub 업로드 대상이 아닙니다.
- 등록 순서의 첫 모델이 초기 화면과 모델 미지정 API의 기본값입니다. 선택 항목 `status_label`, `feature_summary`, `comparison_to`로 후보 설명을 표시할 수 있습니다.

## 최종 모델 및 후속 실험 표시

N_blend를 최종 제출 모델로 표시하며 전체 CSV는 `submission_N_blend.csv` 이름으로 내려받습니다. L은 비교·대비용입니다. 모델 라이브러리의 접이식 설명에는 O~R6의 불채택 이유를 요약합니다. 관측소별 CSV는 분석용 부분집합이며 전체 제출 파일과 구분됩니다. N_blend는 CSV 조회 전용입니다.
