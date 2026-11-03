"""제출 통합 노트북의 입력 생성 함수를 그대로 분리. 미래 정보 사용 없음."""

import numpy as np

import pandas as pd

FEATURES = [
    "wl_t", "wl_t_minus_1h", "wl_t_minus_3h", "wl_t_minus_6h", "wl_t_minus_12h", "wl_t_minus_24h",
    "imerg_rain_1h", "imerg_rain_6h", "imerg_rain_24h",
    "sfc_rain_1h", "sfc_rain_6h", "sfc_rain_24h",
    "radar_reflectivity_mean", "radar_reflectivity_p95", "radar_reflectivity_ge20_fraction",
    "cat_area", "wsarea", "mean_elevation", "mean_slope", "urban_ratio", "forest_ratio", "stream_order",
]

def make_base_features(frame, station_categories):
    """기본 22개 + 수위 변화량 5개 + 관측소 ID = 28개"""
    X = frame[FEATURES].copy()
    for h in [1, 3, 6, 12, 24]:
        X[f"wl_change_{h}h"] = frame["wl_t"] - frame[f"wl_t_minus_{h}h"]
    X["station_id"] = pd.Categorical(frame["station_id"], categories=station_categories)
    return X

def add_cross_station_features(base_X, timestamps):
    """실험 F: 같은 시각 다른 관측소 요약 20개 (자기 관측소 제외 평균, 자기 포함 90분위 등)"""
    out = base_X.copy()
    key = pd.Series(np.asarray(timestamps), index=base_X.index)
    n = key.groupby(key).transform("size").astype(float)
    cols = ["wl_change_1h", "wl_change_3h", "wl_change_6h", "sfc_rain_1h", "sfc_rain_6h",
            "imerg_rain_1h", "imerg_rain_6h", "radar_reflectivity_mean"]
    new = {}
    for c in cols:
        v = base_X[c].astype(float)
        s = v.groupby(key).transform("sum")
        new[f"cs_{c}_mean"] = (s - v) / (n - 1)
        new[f"cs_{c}_p90"] = v.groupby(key).transform(lambda x: x.quantile(0.9))
    for name, c, thr in [("cs_frac_rise_1h", "wl_change_1h", 0.1), ("cs_frac_rise_6h", "wl_change_6h", 0.3)]:
        flag = (base_X[c] > thr).astype(float)
        new[name] = (flag.groupby(key).transform("sum") - flag) / (n - 1)
    new["rel_wl_change_1h"] = base_X["wl_change_1h"] - new["cs_wl_change_1h_mean"]
    new["rel_sfc_rain_6h"] = base_X["sfc_rain_6h"] - new["cs_sfc_rain_6h_mean"]
    return pd.concat([out, pd.DataFrame(new, index=base_X.index)], axis=1)

def add_extra_features(X, timestamps):
    """실험 I: 수위 가속도, 강우 비율·가속, 같은 시각 다른 관측소의 극단값·분산·순위 17개"""
    key = pd.Series(np.asarray(timestamps), index=X.index)
    n = key.groupby(key).transform("size").astype(float)
    c1, c3, c6, c12 = X["wl_change_1h"], X["wl_change_3h"], X["wl_change_6h"], X["wl_change_12h"]
    r1, r3, r6, r12 = c1, c3 / 3, c6 / 6, c12 / 12
    new = {}
    new["acc_1_3"], new["acc_3_6"], new["acc_6_12"] = r1 - r3, r3 - r6, r6 - r12
    new["rain_ratio_sfc"] = X["sfc_rain_1h"] / (X["sfc_rain_6h"] + 0.1)
    new["rain_ratio_imerg"] = X["imerg_rain_1h"] / (X["imerg_rain_6h"] + 0.1)
    new["rain_acc_sfc"] = X["sfc_rain_6h"] / 6 - X["sfc_rain_24h"] / 24
    new["rain_acc_imerg"] = X["imerg_rain_6h"] / 6 - X["imerg_rain_24h"] / 24
    g1 = c1.groupby(key)
    new["cs_wl_change_1h_max"] = g1.transform("max")
    new["cs_wl_change_1h_std"] = g1.transform("std")
    new["cs_wl_change_1h_p95"] = g1.transform(lambda x: x.quantile(0.95))
    new["cs_sfc_rain_1h_max"] = X["sfc_rain_1h"].groupby(key).transform("max")
    new["cs_imerg_rain_1h_max"] = X["imerg_rain_1h"].groupby(key).transform("max")
    for name, c, thr in [("cs_frac_rise_1h_03", c1, 0.3), ("cs_frac_rise_3h_03", c3, 0.3)]:
        flag = (c > thr).astype(float)
        new[name] = (flag.groupby(key).transform("sum") - flag) / (n - 1)
    new["rel_wl_change_3h"] = c3 - X["cs_wl_change_3h_mean"]
    new["rel_imerg_rain_6h"] = X["imerg_rain_6h"] - X["cs_imerg_rain_6h_mean"]
    new["rank_wl_change_1h"] = g1.rank(pct=True)
    return pd.concat([X, pd.DataFrame(new, index=X.index)], axis=1)

def add_extra_features_2(X, timestamps):
    """실험 J: 구간별 변화율·수위 위치·강우 급증·같은 시각 다른 관측소의 가속도 28개"""
    key = pd.Series(np.asarray(timestamps), index=X.index)
    n = key.groupby(key).transform("size").astype(float)
    m0, m1, m3, m6, m12, m24 = [X[c] for c in ["wl_t", "wl_t_minus_1h", "wl_t_minus_3h",
                                                "wl_t_minus_6h", "wl_t_minus_12h", "wl_t_minus_24h"]]
    new = {}
    s0, s1, s2, s3, s4 = m0 - m1, (m1 - m3) / 2, (m3 - m6) / 3, (m6 - m12) / 6, (m12 - m24) / 12
    new["seg_rate_1_3"], new["seg_rate_3_6"], new["seg_rate_6_12"], new["seg_rate_12_24"] = s1, s2, s3, s4
    new["seg_acc_0_1"], new["seg_acc_1_3"], new["seg_acc_3_6"] = s0 - s1, s1 - s2, s2 - s3
    lv = pd.concat([m0, m1, m3, m6, m12, m24], axis=1)
    lo, hi = lv.min(axis=1), lv.max(axis=1)
    new["wl_above_recent_max"], new["wl_above_recent_min"] = m0 - hi, m0 - lo
    new["wl_range_24h"] = hi - lo
    new["wl_pos_in_range"] = (m0 - lo) / (hi - lo + 0.01)
    for tag, r1_, r6_, r24_ in [("sfc", X["sfc_rain_1h"], X["sfc_rain_6h"], X["sfc_rain_24h"]),
                                ("imerg", X["imerg_rain_1h"], X["imerg_rain_6h"], X["imerg_rain_24h"])]:
        prev5 = (r6_ - r1_) / 5
        new[f"{tag}_prev5h_rate"] = prev5
        new[f"{tag}_surge"] = r1_ - prev5
        new[f"{tag}_rate_6_24"] = (r24_ - r6_) / 18
    new["radar_spread"] = X["radar_reflectivity_p95"] - X["radar_reflectivity_mean"]
    acc = X["acc_1_3"]
    ga = acc.groupby(key)
    new["cs_acc_1_3_mean"] = (ga.transform("sum") - acc) / (n - 1)
    new["cs_acc_1_3_max"] = ga.transform("max")
    new["cs_acc_1_3_p90"] = ga.transform(lambda x: x.quantile(0.9))
    acc2 = X["acc_3_6"]
    new["cs_acc_3_6_mean"] = (acc2.groupby(key).transform("sum") - acc2) / (n - 1)
    new["rel_acc_1_3"] = acc - new["cs_acc_1_3_mean"]
    flag = (acc > 0.05).astype(float)
    new["cs_frac_acc_1_3"] = (flag.groupby(key).transform("sum") - flag) / (n - 1)
    new["cs_wl_change_3h_max"] = X["wl_change_3h"].groupby(key).transform("max")
    new["cs_wl_change_6h_max"] = X["wl_change_6h"].groupby(key).transform("max")
    new["rank_sfc_rain_1h"] = X["sfc_rain_1h"].groupby(key).rank(pct=True)
    new["rank_wl_change_6h"] = X["wl_change_6h"].groupby(key).rank(pct=True)
    return pd.concat([X, pd.DataFrame(new, index=X.index)], axis=1)

def build_features(frame, station_categories):
    """기본 → F → I → J 순서로 93개 입력을 만든다. Train과 Test에 똑같이 적용한다."""
    ts = frame["timestamp"].to_numpy()
    X = make_base_features(frame, station_categories)
    X = add_cross_station_features(X, ts)
    X = add_extra_features(X, ts)
    return add_extra_features_2(X, ts)
