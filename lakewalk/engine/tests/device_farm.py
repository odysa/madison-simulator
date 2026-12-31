"""Offline contract checks. No AWS API calls or reservations."""
import contextlib
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import madison_farm as farm

S25 = dict(name='Samsung Galaxy S25', type='PHYSICAL', platform='ANDROID',
           remoteAccessEnabled=True, os='15', availability='AVAILABLE')
IOS = dict(S25, platform='IOS', name='Apple iPhone 16', os='26.1')


def sample(backend):
    return dict(backend=backend, requested=backend, issues=[], route='alumni-15s',
                hour=9, weather='sunny', quality=2, viewport=[390, 700], dpr=3,
                scene=[1170, 2100], canvas=[1170, 2100], build='test', queries=[],
                frames=[{'t': (i+1)*20} for i in range(750)], all={'count': 750})


class Farm(unittest.TestCase):
    def test_inventory(self):
        with patch.object(farm, 'aws', side_effect=[
            {'accountSettings': {'trialMinutes': {'remaining': 5}}},
            {'devices': [S25, IOS]}]) as aws, contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(farm.inventory(), 5)
            self.assertEqual([c.args[0] for c in aws.call_args_list],
                             ['get-account-settings', 'list-devices'])

    def test_models(self):
        self.assertEqual(farm.target(S25), 'Chrome')
        self.assertEqual(farm.target(IOS), 'Safari')
        for bad in [dict(S25, type='VIRTUAL'), dict(S25, name='Galaxy S25+'),
                    dict(S25, name='Samsung Galaxy S25 Ultra'), dict(IOS, os='18.4'),
                    dict(IOS, name='iPhone 16 Pro'), dict(IOS, remoteAccessEnabled=False)]:
            self.assertIsNone(farm.target(bad))

    def test_capture_contract(self):
        for device in [S25, IOS]:
            session = {'device': {'arn': 'd'}, 'status': 'RUNNING',
                       'endpoints': {'remoteDriverEndpoint': 'https://example.invalid'}}
            def request(endpoint, path, body=None, method='POST'):
                if path == '/session':
                    self.assertEqual(body['capabilities']['firstMatch'][0]['browserName'],
                                     farm.target(device))
                    return {'sessionId': 'trial'}
                if path == '/element':
                    return {'element-6066-11e4-a52e-4f735466cecf': 'play'}
                if path == '/execute/async':
                    return json.dumps(sample(next(backends)))
            backends = iter(['webgpu', 'webgl2'])
            with tempfile.TemporaryDirectory() as folder, patch.object(
                    farm, 'aws', side_effect=[{'remoteAccessSession': session},
                                              {'device': device}]), patch.object(
                    farm, 'call', side_effect=request) as call, contextlib.redirect_stdout(io.StringIO()):
                farm.capture('r', 'https://example.invalid/', 1, Path(folder))
                self.assertEqual(len(list(Path(folder).glob('*/*.json'))), 3)
                self.assertEqual(call.call_args.kwargs['method'], 'DELETE')

    def test_reject(self):
        data = sample('webgpu')
        for changes in [dict(backend='webgl2'), dict(issues=['software']), dict(frames=[]),
                        dict(scene=[585, 1050]), dict(dpr=2), dict(hour=18)]:
            with self.assertRaises(ValueError):
                farm.validate(dict(data, **changes), 'webgpu')


if __name__ == '__main__':
    unittest.main()
