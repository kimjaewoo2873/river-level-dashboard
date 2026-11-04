"""호우주의보 로컬 대시보드. 기본 조회는 Python 표준 라이브러리만 필요합니다."""
import argparse
import csv
import gzip
import importlib
import importlib.util
import io
import json
import math
import threading
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parent
PROJECT = ROOT.parent
STATIC = ROOT / 'static'
DATA_LOCK = threading.Lock()


class Dashboard:
    def __init__(self, package):
        self.package = package.resolve()
        with gzip.open(self.package / 'data/test.csv.gz', 'rt', encoding='utf-8-sig') as f:
            self.rows = list(csv.DictReader(f))
        self.by_id = {r['row_id']: r for r in self.rows}
        self.stations = sorted({r['station_id'] for r in self.rows})
        self.times = sorted({r['timestamp'] for r in self.rows})
        self.at_time = {}
        self.at_station = {}
        for r in self.rows:
            self.at_time.setdefault(r['timestamp'], []).append(r)
            self.at_station.setdefault(r['station_id'], []).append(r)
        self.event = {}
        event_id = 0
        previous = None
        for ts in self.times:
            current = datetime.fromisoformat(ts)
            if previous is None or (current - previous).total_seconds() > 3600:
                event_id += 1
            self.event[ts] = event_id
            previous = current
        for rows in self.at_station.values():
            rows.sort(key=lambda r: r['timestamp'])
        self.adapters = {}
        self.predictions = {}
        self.config = []
        self.reload()

    def reload(self):
        configs = json.loads((ROOT / 'models.json').read_text())
        seen = set()
        loaded = {}
        for c in configs:
            if not c.get('id') or c['id'] in seen:
                raise ValueError('모델 ID가 비어 있거나 중복됐습니다.')
            seen.add(c['id'])
            if c.get('adapter') and not c['adapter'].startswith('adapters.'):
                raise ValueError('모델 연결부는 dashboard/adapters 안에 등록하세요.')
            if c.get('prediction_csv'):
                path = (self.package / c['prediction_csv']).resolve()
                if not path.is_relative_to(self.package):
                    raise ValueError('예측 CSV는 제출 패키지 안에 있어야 합니다.')
                with path.open(encoding='utf-8-sig', newline='') as f:
                    reader = csv.DictReader(f)
                    if reader.fieldnames != ['row_id', 'pred_maxrise_6h']:
                        raise ValueError('예측 CSV 컬럼은 row_id,pred_maxrise_6h여야 합니다.')
                    pred = {}
                    for r in reader:
                        v = float(r['pred_maxrise_6h'])
                        if not math.isfinite(v) or r['row_id'] in pred:
                            raise ValueError('예측값은 유한해야 하며 ID는 중복되면 안 됩니다.')
                        pred[r['row_id']] = v
                if set(pred) != set(self.by_id):
                    raise ValueError('예측 CSV의 ID 목록이 Test 데이터와 다릅니다.')
                loaded[c['id']] = pred
        self.config = configs
        self.predictions = loaded
        self.adapters.clear()

    def models(self):
        deps = all(importlib.util.find_spec(m) for m in ['pandas', 'numpy', 'lightgbm', 'catboost', 'sklearn'])
        return [dict(c, saved_available=c['id'] in self.predictions,
                     live_dependencies=deps, live_available=bool(c.get('adapter')))
                for c in self.config]

    def context(self, station, row_id, model_id):
        if station not in self.at_station:
            raise ValueError('관측소를 찾을 수 없습니다.')
        rows = self.at_station[station]
        row = self.by_id.get(row_id) if row_id else rows[0]
        if row is None or row['station_id'] != station:
            raise ValueError('선택한 관측소의 행이 아닙니다.')
        event_id = self.event[row['timestamp']]
        history = [r for r in rows if self.event[r['timestamp']] == event_id and r['timestamp'] <= row['timestamp']]
        prediction = self.predictions.get(model_id, {}).get(row['row_id'])
        return {
            'row': row, 'prediction': prediction, 'event': event_id,
            'history': [{'timestamp': r['timestamp'], 'level': float(r['wl_t']), 'rain': float(r['sfc_rain_1h'])} for r in history],
            'past_levels': [{'hours': -h, 'value': float(row['wl_t'] if h == 0 else row[f'wl_t_minus_{h}h'])} for h in [24, 12, 6, 3, 1, 0]],
            'comparisons': [{'id': c['id'], 'name': c['name'], 'prediction': self.predictions.get(c['id'], {}).get(row['row_id'])} for c in self.config],
        }

    def predict(self, model_id, row_id):
        config = next((c for c in self.config if c['id'] == model_id), None)
        if config is None or not config.get('adapter'):
            raise ValueError('직접 실행할 모델 연결부가 없습니다.')
        row = self.by_id.get(row_id)
        if row is None:
            raise ValueError('예측 대상 행을 찾을 수 없습니다.')
        import numpy as np
        import pandas as pd
        if model_id not in self.adapters:
            module, cls = config['adapter'].split(':')
            self.adapters[model_id] = getattr(importlib.import_module(module), cls)(self.package)
        # 같은 시각 입력만 전달. 과거·미래 다른 시점 행이나 정답은 전달하지 않음.
        snapshot = pd.DataFrame(self.at_time[row['timestamp']])
        for c in snapshot.columns:
            if c not in ['row_id', 'timestamp', 'station_id']:
                snapshot[c] = pd.to_numeric(snapshot[c], errors='raise')
        prediction = np.asarray(self.adapters[model_id].predict(snapshot), dtype=float)
        if prediction.shape != (len(snapshot),) or not np.isfinite(prediction).all():
            raise ValueError('연결된 모델은 입력 행마다 유한한 예측값 하나를 반환해야 합니다.')
        idx = snapshot.index[snapshot.row_id.eq(row_id)][0]
        value = float(prediction[idx])
        reference = self.predictions.get(model_id, {}).get(row_id)
        return {'prediction': value, 'row_id': row_id, 'mode': 'live', 'snapshot_rows': len(snapshot),
                'reference': reference, 'difference': None if reference is None else value - reference}


class Handler(BaseHTTPRequestHandler):
    def json(self, body, status=200):
        data = json.dumps(body, ensure_ascii=False, allow_nan=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        try:
            if u.path == '/api/bootstrap':
                return self.json({'models': APP.models(), 'stations': APP.stations,
                                  'row_count': len(APP.rows), 'event_count': len(set(APP.event.values()))})
            if u.path == '/api/station':
                station = q.get('station', APP.stations[0])
                if station not in APP.at_station:
                    raise ValueError('관측소를 찾을 수 없습니다.')
                return self.json({'rows': [{'row_id': r['row_id'], 'timestamp': r['timestamp'], 'event': APP.event[r['timestamp']]} for r in APP.at_station[station]]})
            if u.path == '/api/context':
                return self.json(APP.context(q.get('station', APP.stations[0]), q.get('row_id'), q.get('model', APP.config[0]['id'])))
            if u.path == '/api/export':
                mid = q.get('model', APP.config[0]['id'])
                if mid not in APP.predictions:
                    raise ValueError('이 모델에 등록된 전체 예측 CSV가 없습니다.')
                station = q.get('station')
                if station and station not in APP.at_station:
                    raise ValueError('관측소를 찾을 수 없습니다.')
                selected = APP.at_station[station] if station else APP.rows
                out = io.StringIO(newline='')
                w = csv.writer(out)
                w.writerow(['row_id', 'pred_maxrise_6h'])
                for r in selected:
                    w.writerow([r['row_id'], APP.predictions[mid][r['row_id']]])
                content = out.getvalue().encode('utf-8-sig')
                self.send_response(200)
                self.send_header('Content-Type', 'text/csv; charset=utf-8')
                config = next(c for c in APP.config if c['id'] == mid)
                base = Path(config.get('submission_filename', f'{mid}.csv')).name
                filename = f'{Path(base).stem}_{station}.csv' if station else base
                self.send_header('Content-Disposition', f'attachment; filename="{filename}"')
                self.send_header('Content-Length', str(len(content)))
                self.end_headers()
                return self.wfile.write(content)
            if u.path.startswith('/api/'):
                return self.json({'error': '존재하지 않는 API입니다.'}, 404)
            path = (STATIC / (u.path.lstrip('/') or 'index.html')).resolve()
            if not path.is_relative_to(STATIC) or not path.is_file():
                return self.json({'error': '파일을 찾을 수 없습니다.'}, 404)
            content = path.read_bytes()
            mime = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml'}.get(path.suffix, 'application/octet-stream')
            self.send_response(200)
            self.send_header('Content-Type', mime + '; charset=utf-8')
            self.send_header('Content-Length', str(len(content)))
            self.end_headers()
            self.wfile.write(content)
        except (ValueError, KeyError) as e:
            self.json({'error': str(e)}, 400)

    def do_POST(self):
        # 로컬 브라우저만 변경/실행 요청 가능. 외부 Origin 허용 안 함.
        origin = self.headers.get('Origin')
        if origin and urlparse(origin).netloc != self.headers.get('Host'):
            return self.json({'error': '같은 로컬 앱에서 요청하세요.'}, 403)
        try:
            length = int(self.headers.get('Content-Length', 0))
            if length > 10000:
                raise ValueError('요청이 너무 큽니다.')
            body = json.loads(self.rfile.read(length) or b'{}')
            with DATA_LOCK:
                if self.path == '/api/reload':
                    APP.reload()
                    return self.json({'models': APP.models()})
                if self.path == '/api/predict':
                    return self.json(APP.predict(body['model'], body['row_id']))
            return self.json({'error': '존재하지 않는 API입니다.'}, 404)
        except ModuleNotFoundError as e:
            self.json({'error': f'모델 실행 라이브러리 {e.name}가 없습니다. dashboard/requirements.txt를 설치한 뒤 다시 실행하세요.'}, 409)
        except Exception as e:
            self.json({'error': f'모델 실행 실패: {e}'}, 400)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8765)
    parser.add_argument('--package', type=Path, default=PROJECT / 'submission_package')
    args = parser.parse_args()
    print('제공 데이터와 제출 예측 불러오는 중...', flush=True)
    APP = Dashboard(args.package)
    server = ThreadingHTTPServer(('127.0.0.1', args.port), Handler)
    print(f'호우주의보 대시보드: http://127.0.0.1:{args.port}', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
