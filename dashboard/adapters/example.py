"""새 팀원 모델의 연결 계약. 이 클래스는 등록 전 구현해야 합니다."""


class TeamModelAdapter:
    def __init__(self, package):
        # package는 submission_package의 절대 pathlib.Path입니다.
        self.package = package
        # 여기에서 본인의 모델을 로드하거나 첫 predict 호출까지 지연합니다.

    def predict(self, frame):
        """동일 합성 시각의 관측소 입력 DataFrame → 동일 행 순서의 1차원 예측.

        frame에는 row_id, station_id, timestamp와 제공 숫자형 입력 22개가
        있습니다. target이나 미래 행은 제공되지 않습니다.
        모델별 전처리를 여기에서 적용하고 예측 상승량(m)을 반환합니다.
        """
        raise NotImplementedError('팀원 모델의 전처리·예측 코드를 연결해 주세요.')
