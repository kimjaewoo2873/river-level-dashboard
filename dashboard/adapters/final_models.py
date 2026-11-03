"""신뢰하는 로컬 제출 모델만 불러옵니다. 사용자 업로드 pickle은 받지 않습니다."""
import gzip
import pickle


class BaseAdapter:
    def __init__(self, package):
        self.package = package
        self.loaded = {}

    def load(self, kind):
        if kind not in self.loaded:
            filename = 'lightgbm_experiment_J.pkl.gz' if kind == 'lgb' else 'catboost_J.pkl.gz'
            with gzip.open(self.package / 'model' / filename, 'rb') as f:
                self.loaded[kind] = pickle.load(f)
        return self.loaded[kind]

    def prepare(self, frame):
        import pandas as pd
        from features import build_features
        # 최종 데이터의 익명 ID 체계. pandas 기본 범주 순서와 같은 정렬.
        categories = [f'ST{i:04d}' for i in range(1, 466)]
        X = build_features(frame, pd.Index(categories))
        if X.shape[1] != 93:
            raise ValueError('최종 모델의 93개 입력 구성과 다릅니다.')
        return X

    def predict_kind(self, X, kind):
        import numpy as np
        saved = self.load(kind)
        if kind == 'lgb':
            if list(saved['features']) != list(X.columns):
                raise ValueError('LightGBM 입력 이름 또는 순서가 다릅니다.')
            return np.mean([m.predict(X, num_threads=2) for m in saved['j_models']], axis=0)
        from catboost import Pool
        Xc = X.copy()
        Xc['station_id'] = Xc['station_id'].astype(str)
        return np.mean([m.predict(Pool(Xc, cat_features=['station_id']), thread_count=2)
                        for m in saved['cbj_models']], axis=0)


class EnsembleAdapter(BaseAdapter):
    def predict(self, frame):
        X = self.prepare(frame)
        return .5 * self.predict_kind(X, 'lgb') + .5 * self.predict_kind(X, 'cb')


class LightGBMAdapter(BaseAdapter):
    def predict(self, frame):
        return self.predict_kind(self.prepare(frame), 'lgb')


class CatBoostAdapter(BaseAdapter):
    def predict(self, frame):
        return self.predict_kind(self.prepare(frame), 'cb')
