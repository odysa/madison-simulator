"""Check ONLY="rain snow" native render-check.sh receipts at default DPR."""
from hashlib import sha256
import json
from pathlib import Path
from statistics import median
import sys

from PIL import Image


def check(path):
    run = json.loads((path / 'receipts.json').read_text())
    assert run['backend'] == 'native' and not run['benchmark']
    for sky in ('rain', 'snow'):
        item, = [row for row in run['results'] if row['id'] == sky]
        assert item['weather'] == sky and item['hour'] == 9 and not item['errs']
        assert item['mode'] == 'bike' and item['fov'] == 67
        assert item['eye'] == [85.5, 5.838, 76.8]
        assert item['pixels'] == item['scene'] == [416, 360]
        assert item['quality'] == 2 and item['scale'] == 1
        file = path / (sky + '.png')
        assert sha256(file.read_bytes()).hexdigest() == item['sha256']
        with Image.open(file) as source:
            assert source.size == (416, 360)
            image = source.convert('RGB')
        # The far bank sits between the cloud deck and the first water row.
        # Use medians to ignore individual particles and sails.
        def row(y):
            return tuple(median(channel) for channel in zip(
                *(image.getpixel((x, y)) for x in range(63))))
        cloud, upper, lower, lake = map(row, range(115, 119))
        print(sky, cloud, upper, lower, lake)
        assert min(cloud) > 90 and cloud[1] - lake[1] > 15, 'Check framing or exposure'
        for bank in (upper, lower):
            assert max(abs(a-b) for a, b in zip(bank, cloud)) < 10, 'Bright horizon seam'


if __name__ == '__main__':
    check(Path(sys.argv[1]))
