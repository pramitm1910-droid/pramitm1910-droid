"""Standard-library tests for the shared daily release gate."""
import json
import sys
import unittest
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from daily_gate import current, cycle, digest


class Daily(unittest.TestCase):
    def setUp(self):
        self.day = '2026-12-15'
        self.data = json.dumps({'end':self.day}).encode()
        self.info = {'cycle':self.day,'inputs':'v1','series':digest(self.data)}

    def fresh(self, **kwargs):
        args = dict(target=self.day, inputs='v1', snapshot=self.data,
                    receipt=json.dumps(self.info), live=self.data)
        return current(**{**args, **kwargs})

    def test_boundary(self):
        for instant, expected in [('03:16','2026-12-14'),('03:17',self.day),
                                  ('04:07',self.day),('09:23',self.day),
                                  ('16:41',self.day),('23:59',self.day)]:
            self.assertEqual(cycle(datetime.fromisoformat(self.day+'T'+instant).replace(tzinfo=timezone.utc)),expected)

    def test_primary_missing_then_late(self):
        self.assertFalse(self.fresh(receipt=None))
        self.assertTrue(self.fresh())
        self.assertTrue(self.fresh())

    def test_failed_pages_after_commit(self):
        self.assertFalse(self.fresh(live=b'older deploy'))
        self.assertFalse(self.fresh(live=None))
        self.assertFalse(self.fresh(receipt=b'not JSON'))

    def test_new_cycle(self):
        self.assertFalse(self.fresh(target='2026-12-16'))

    def test_stale_date_with_matching_hash(self):
        self.info['cycle']='2026-12-16'
        self.assertFalse(self.fresh(target='2026-12-16'))

    def test_changed_inputs(self):
        self.assertFalse(self.fresh(inputs='v2'))
        self.assertFalse(self.fresh(snapshot=b'changed'))

if __name__ == '__main__':
    unittest.main()
