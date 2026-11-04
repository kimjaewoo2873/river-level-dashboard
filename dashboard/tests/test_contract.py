"""배포 CSV와 실제 모델의 예측 일치, 시점 경계, 잘못된 요청을 검사합니다."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server import Dashboard, PROJECT


class DataContract(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = Dashboard(PROJECT / 'submission_package')

    def test_original_data_and_exact_submission_ids(self):
        self.assertEqual(len(self.app.rows), 186263)
        self.assertEqual(len(self.app.stations), 465)
        self.assertEqual(len(set(self.app.event.values())), 30)
        self.assertEqual(set(self.app.by_id), set(self.app.predictions['ensemble_l']))

    def test_new_candidate_csv_is_complete_and_csv_only(self):
        self.assertEqual(self.app.config[0]['id'], 'ensemble_n')
        candidate = next(m for m in self.app.models() if m['id'] == 'ensemble_n')
        self.assertTrue(candidate['saved_available'])
        self.assertFalse(candidate['live_available'])
        self.assertEqual(list(self.app.predictions['ensemble_n']), [r['row_id'] for r in self.app.rows])
        row = self.app.rows[0]
        ctx = self.app.context(row['station_id'], row['row_id'], 'ensemble_n')
        self.assertEqual(ctx['prediction'], self.app.predictions['ensemble_n'][row['row_id']])
        with self.assertRaises(ValueError):
            self.app.predict('ensemble_n', row['row_id'])

    def test_final_csv_context_across_stations_and_events(self):
        ref = self.app.predictions['ensemble_n']
        for station in ['ST0001', 'ST0003', 'ST0358']:
            rows = self.app.at_station[station]
            for event in sorted({self.app.event[r['timestamp']] for r in rows}):
                selected = [r for r in rows if self.app.event[r['timestamp']] == event]
                for row in [selected[0], selected[-1]]:
                    ctx = self.app.context(station, row['row_id'], 'ensemble_n')
                    self.assertEqual(ctx['row']['station_id'], station)
                    self.assertEqual(ctx['event'], event)
                    self.assertEqual(ctx['prediction'], ref[row['row_id']])
                    self.assertTrue(all(self.app.event[r['timestamp']] == event and r['timestamp'] <= row['timestamp'] for r in ctx['history']))

    def test_context_never_displays_future_observation(self):
        row = self.app.at_station['ST0358'][50]
        ctx = self.app.context('ST0358', row['row_id'], 'ensemble_l')
        self.assertTrue(all(r['timestamp'] <= row['timestamp'] for r in ctx['history']))
        self.assertEqual(ctx['prediction'], self.app.predictions['ensemble_l'][row['row_id']])
        self.assertNotIn('target_maxrise_6h', ctx['row'])

    def test_station_and_row_mismatch_is_rejected(self):
        row = self.app.at_station['ST0358'][0]
        with self.assertRaises(ValueError):
            self.app.context('ST0001', row['row_id'], 'ensemble_l')

    def test_actual_inference_reproduces_existing_submission(self):
        # 첫 시점, 가장 큰 예측의 시점, 마지막 시점. 큰 변화와 경계 포함.
        import numpy as np
        import pandas as pd
        from adapters.final_models import EnsembleAdapter
        adapter = EnsembleAdapter(self.app.package)
        ref = self.app.predictions['ensemble_l']
        extreme = max(ref, key=ref.get)
        times = {self.app.times[0], self.app.by_id[extreme]['timestamp'], self.app.times[-1]}
        for ts in sorted(times):
            frame = pd.DataFrame(self.app.at_time[ts])
            for c in frame.columns:
                if c not in ['row_id', 'station_id', 'timestamp']:
                    frame[c] = pd.to_numeric(frame[c])
            pred = adapter.predict(frame)
            expected = np.array([ref[r] for r in frame.row_id])
            self.assertEqual(pred.shape, expected.shape)
            self.assertLess(float(np.max(np.abs(pred - expected))), 1e-6, ts)


if __name__ == '__main__':
    unittest.main(verbosity=2)
