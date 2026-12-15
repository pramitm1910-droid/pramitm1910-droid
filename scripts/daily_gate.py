"""One published snapshot per daily cycle, with a new deployment for changed inputs."""
import hashlib
import json
import os
import subprocess
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

BASE = Path(__file__).resolve().parents[1]
SITE = 'https://pramitm1910-droid.github.io/pramitm1910-droid/'
SLOT = timedelta(hours=3, minutes=17)


def cycle(utc_now):
    # A late check before the next slot still belongs to yesterday's cycle.
    return (utc_now - SLOT).date().isoformat()


def fingerprint():
    trees = subprocess.check_output(
        ['git', 'rev-parse', 'HEAD:docs', 'HEAD:scripts', 'HEAD:.github/workflows/public.yml'],
        cwd=BASE)
    return hashlib.sha256(trees).hexdigest()


def digest(blob):
    return hashlib.sha256(blob).hexdigest()


def read_public(filename):
    url = SITE + filename + '?check=' + str(time.time_ns())
    result = subprocess.check_output([
        'curl', '-q', '-sS', '--retry', '2', '--max-time', '15',
        '--max-filesize', '1048576', '--write-out', '%{http_code}', url])
    content, status = result[:-3], result[-3:]
    if status == b'404':
        return None
    if status != b'200':
        raise RuntimeError(f'Pages check returned {status.decode()} for {filename}')
    return content


def current(target, inputs, snapshot, receipt, live):
    if not receipt or not live:
        return False
    try:
        info = json.loads(receipt)
        return (isinstance(info, dict) and info.get('cycle') == target
                and info.get('inputs') == inputs
                and info.get('series') == digest(snapshot) == digest(live)
                and json.loads(snapshot)['end'] >= target)
    except (ValueError, KeyError, TypeError):
        return False


def main(command):
    now = datetime.now(timezone.utc)
    target = cycle(now)
    inputs = fingerprint()
    data = (BASE / 'docs/daily.json').read_bytes()
    if command == 'stamp':
        through = json.loads(data)['end']
        if through < target:
            raise RuntimeError('Refusing to stamp a stale calendar')
        # Artifact only. Never commit a timestamp just to record a run.
        receipt = dict(cycle=target, through=through, inputs=inputs, series=digest(data),
                       revision=subprocess.check_output(['git','rev-parse','HEAD'],cwd=BASE,text=True).strip(),
                       run=os.environ['GITHUB_RUN_ID'])
        (BASE/'docs/contour-refresh.json').write_text(json.dumps(receipt,indent=2)+'\n')
        print('Prepared Pages receipt:', receipt)
        return
    if command != 'check':
        raise ValueError('Expected check or stamp')
    receipt = read_public('contour-refresh.json')
    live = read_public('daily.json') if receipt else None
    skip = current(target, inputs, data, receipt, live)
    reason = ('Already published and verified. No generation, commit or deployment.'
              if skip else 'Missing, outdated or changed deployment. Run the verified refresh.')
    message = f'{target} · {reason}'
    print(message)
    with open(os.environ['GITHUB_OUTPUT'], 'a') as out:
        print('needed=' + ('false' if skip else 'true'), file=out)
    with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as out:
        print(message,file=out)


if __name__ == '__main__':
    main(sys.argv[1])
