"""AWS CloudShell: python3 madison_farm.py checks inventory without reserving phones.
To drive an existing Device Farm session use --session ARN --site https://host/.
Use a dedicated non-sensitive build reachable without login. Always end the AWS
reservation in the console when done. Quitting Appium does not stop billing.
"""
import argparse
import json
import re
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from urllib.error import URLError

# Wait on the device. No remote commands or snapshots during the measured ride.
READ_RESULT = """
const done = arguments[arguments.length - 1];
const observer = new MutationObserver(read);
function read() {
  const anchor = document.querySelector('#ride-result a[download]');
  if (!anchor) return;
  observer.disconnect();
  fetch(anchor.href).then(r => r.text()).then(done, () => done(null));
}
observer.observe(document.body, {childList: true, subtree: true});
read();
"""

def aws(action, *args):
    result = subprocess.run(['aws', 'devicefarm', action, '--region', 'us-west-2',
                             '--output', 'json', '--no-cli-pager', *args],
                            capture_output=True, text=True, timeout=60)
    if result.returncode:
        raise RuntimeError('Check AWS access and Device Farm permissions for ' + action)
    return json.loads(result.stdout)


def target(device):
    if device.get('type') != 'PHYSICAL' or not device.get('remoteAccessEnabled'):
        return None
    name = device.get('name', '').strip()
    if device.get('platform') == 'ANDROID' and re.fullmatch(
            r'(?:Samsung )?Galaxy S25(?: 5G)?(?: \(SM-S931\w*\))?', name, re.I):
        return 'Chrome'
    if device.get('platform') == 'IOS' and re.fullmatch(
            r'(?:Apple )?iPhone 16', name, re.I) and re.match(
                r'^(?:2[6-9]|[3-9][0-9])(?:\.|$)', device.get('os', '')):
        return 'Safari'
    return None


def inventory():
    settings = aws('get-account-settings')['accountSettings']
    remaining = (settings.get('trialMinutes') or {}).get('remaining')
    print('Free device minutes remaining:', remaining if remaining is not None else 'unknown')
    devices = aws('list-devices')['devices']
    for browser in ('Chrome', 'Safari'):
        eligible = [d for d in devices if target(d) == browser]
        if not eligible:
            print(browser, 'No matching physical device with remote access confirmed.')
        for d in eligible:
            print(browser, d['name'], d.get('os'), d.get('availability', 'UNKNOWN'))
    print('Read only. No reservation created.')
    return remaining


def call(endpoint, path, body=None, method='POST'):
    data = json.dumps(body).encode() if body is not None else None
    req = Request(endpoint + path, data=data, method=method,
                  headers={'Content-Type': 'application/json'})
    try:
        with urlopen(req, timeout=120) as response:
            value = json.load(response)['value']
    except URLError as error:
        # Endpoint paths contain session credentials. Never print them.
        raise RuntimeError('Appium request failed at ' + path.split('/')[-1] +
                           ' (HTTP ' + str(getattr(error, 'code', 'unavailable')) + ')') from None
    if isinstance(value, dict) and 'error' in value:
        raise RuntimeError('Appium could not complete ' + path.split('/')[-1])
    return value


def validate(data, backend):
    if data.get('issues') != [] or data.get('backend') != backend or data.get('requested') != backend:
        raise ValueError('Rejected capture. Inspect issues and backend in the saved file.')
    if (data['route'], data['quality'], data['hour'], data['weather']) != ('alumni-15s', 2, 9, 'sunny'):
        raise ValueError('Unexpected test configuration')
    if data['canvas'] != data['scene'] or len(data['canvas']) != 2 or any(
            abs(data['canvas'][i] - data['viewport'][i]*data['dpr']) > 1 for i in (0, 1)):
        raise ValueError('Native resolution not confirmed')
    frames = data['frames']
    if not (120 <= len(frames) == data['all']['count'] and 15000 <= frames[-1]['t'] <= 15500):
        raise ValueError('Incomplete measurement')
    return [data[k] for k in ('build', 'viewport', 'canvas', 'dpr')]


def ride(driver, site, backend):
    url = site + '?ride=alumni&capture=1&quality=high&scale=1&rt=off&stats=1&renderer=' + backend
    call(driver, '/url', {'url': url})
    call(driver, '/element', {'using': 'css selector', 'value': '#where svg'})
    play = call(driver, '/element', {'using': 'css selector', 'value': '#play'})
    element = play['element-6066-11e4-a52e-4f735466cecf']
    call(driver, '/element/' + element + '/click', {})
    raw = call(driver, '/execute/async', {'script': READ_RESULT, 'args': []})
    if not raw:
        raise RuntimeError('No JSON from the ride')
    return json.loads(raw)


def capture(arn, site, pairs, output):
    url = urlsplit(site)
    if url.scheme != 'https' or not url.hostname or url.username is not None or url.query or url.fragment:
        raise ValueError('Use a clean HTTPS game URL without credentials, query or fragment')
    session = aws('get-remote-access-session', '--arn', arn)['remoteAccessSession']
    if session['status'] != 'RUNNING':
        raise ValueError('The specified reservation is not running')
    device = aws('get-device', '--arn', session['device']['arn'])['device']
    browser = target(device)
    if not browser:
        raise ValueError('Expected a physical Galaxy S25 or iPhone 16 with iOS 26+')
    endpoint = session['endpoints']['remoteDriverEndpoint'].rstrip('/')
    if urlsplit(endpoint).scheme != 'https':
        raise ValueError('Expected an HTTPS Appium endpoint')
    folder = output / (browser + '-' + str(time.time_ns()))
    folder.mkdir(parents=True, exist_ok=False)
    print('Saving to', folder, flush=True)
    meta = {key: device.get(key) for key in ('name', 'model', 'type', 'platform', 'os')}
    meta['browser'] = browser
    (folder / 'device.json').write_text(json.dumps(meta, indent=2))
    driver_id = call(endpoint, '/session', {'capabilities': {
        'alwaysMatch': {}, 'firstMatch': [{'browserName': browser}]}})['sessionId']
    driver = endpoint + '/session/' + driver_id
    try:
        call(driver, '/timeouts', {'implicit': 45000, 'pageLoad': 60000, 'script': 90000})
        reference = None
        for index in range(pairs * 2):
            backend = ('webgpu', 'webgl2')[index % 2]
            data = ride(driver, site, backend)
            (folder / f'{index+1:02}-{backend}.json').write_text(json.dumps(data))
            signature = validate(data, backend)
            if reference and reference != signature:
                raise ValueError('Build or resolution changed between runs')
            reference = signature
            print(backend, data['build'], data['canvas'], data['all'],
                  'GPU samples', len(data['queries']), flush=True)
    finally:
        call(driver, '', method='DELETE')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--session', help='Running Device Farm remote session ARN')
    parser.add_argument('--site', help='Dedicated HTTPS game URL reachable without login')
    parser.add_argument('--pairs', type=int, choices=[1, 2, 3], default=1)
    parser.add_argument('--output', type=Path, default=Path('madison-results'))
    args = parser.parse_args()
    if bool(args.session) != bool(args.site):
        parser.error('Supply both --session and --site, or neither for read-only inventory')
    if not args.session:
        inventory()
        return
    try:
        capture(args.session, args.site, args.pairs, args.output)
    finally:
        print('End the AWS reservation in Device Farm now to stop device-minute usage.', file=sys.stderr)


if __name__ == '__main__':
    try:
        main()
    except FileNotFoundError:
        sys.exit('Check AWS CLI v2 installation and the output directory.')
    except (RuntimeError, ValueError, KeyError, OSError, subprocess.TimeoutExpired) as exc:
        sys.exit(str(exc))
