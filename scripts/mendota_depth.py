"""Approximate the campus portion of Mendota for the game, in decimetres.

Run with numpy, scipy and shapely>=2. The source PDF isn't a runtime asset.
July 1981 Wisconsin DNR sonar survey, WBIC 805400, sheets 2 and 3.
https://apps.dnr.wi.gov/doclink/lakes_maps/0805400a.pdf

These are simplified, hand-estimated depth controls. The historic chart
and modern bank differ by tens of metres in places. These points serve
the game's fishing, boat handling and water colour. Not for navigation.
"""
import base64
import gzip
import json
import zlib
from pathlib import Path

import numpy as np
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter
from shapely import LineString, Polygon, contains_xy, distance, points

ROOT = Path(__file__).resolve().parent.parent
STEP = 8

# Each line starts with depth in feet, followed by pairs along that contour.
# Sheet 3 coordinates are page points relative to (40,1160) from top left.
# The lake's 83 ft basin is outside of the playable map.
profiles = """
# University Bay and the sweep along campus, west to east
5 410 450 325 480 264 529 239 597 250 663 281 709 326 753 367 779 413 785 463 785 509 808 566 836 615 846 660 840 714 827 742 826 773 836 825 835 866 842 940 867 1038 891 1125 910 1189 919 1268 932 1313 938 1354 938 1421 925 1488 899 1606 831
10 470 424 395 470 333 525 302 579 300 627 322 669 373 709 427 744 505 787 563 814 646 826 689 819 728 808 771 828 833 823 893 840 987 871 1065 882 1167 900 1246 924 1314 918 1363 922 1420 914 1490 886 1570 838 1584 776 1573 744 1618 719
15 487 427 422 461 363 514 350 587 355 635 387 681 439 720 517 757 591 775 678 779 719 789 772 810 852 818 938 842 1000 853 1111 860 1248 858 1354 850 1412 878 1452 870 1508 841 1528 784 1533 739 1588 701 1640 696
# Small offshore depression near the eastern end of the Union
15 1249 904 1270 886 1310 881 1363 878 1375 895 1354 905 1308 906 1261 911 1249 904
16.5 1307 894
20 506 419 450 452 405 504 385 581 396 636 423 678 477 710 542 746 612 764 676 771 720 774 767 795 808 789 873 806 953 832 1045 847 1147 836 1268 829 1374 838 1403 816 1473 749 1542 723 1610 677
25 535 412 448 465 419 532 410 583 424 634 458 680 506 713 567 748 612 754 675 767 720 763 775 782 833 771 904 797 968 819 1027 836 1149 827 1257 813 1324 789 1418 744 1492 719 1610 659
30 562 405 488 443 445 487 430 570 437 619 465 669 523 712 586 748 634 752 683 761 717 756 765 777 805 766 874 780 943 803 1049 832 1102 828 1147 797 1210 807 1294 795 1374 764 1437 728 1512 697 1609 647
35 582 403 491 453 464 508 456 552 479 627 539 692 609 747 671 751 721 748 771 769 811 761 904 787 990 811 1048 819 1111 809 1163 790 1236 791 1294 780 1383 739 1454 711 1513 681 1614 635
40 617 394 535 430 498 466 491 510 504 571 535 636 598 715 640 736 711 735 767 758 814 758 876 771 959 792 1038 808 1115 796 1218 757 1331 707 1432 694 1501 671 1610 610
45 641 382 561 432 531 481 525 528 547 575 584 629 629 705 673 732 734 738 780 754 836 752 930 779 1018 798 1094 788 1182 724 1241 689 1327 652 1397 656 1455 633 1498 618 1564 572
50 684 374 613 455 573 523 574 579 616 614 663 680 733 709 846 746 903 759 985 789 1053 788 1132 756 1200 690 1287 652 1347 637 1438 613 1481 612 1515 583 1594 510
55 715 371 701 446 646 494 636 545 653 582 711 694 772 724 842 748 923 750 1018 753 1067 714 1104 633 1163 599 1231 597 1297 535 1357 554 1397 512 1384 479 1451 428 1484 391 1588 340
# Soundings and bench south of Picnic Point
54 577 544 647 626
55 720 532 780 612 825 695 925 712 994 708
56 895 545 1056 568
58 831 486 1008 434
59 1040 514 1146 474
60 967 373 1021 408 1052 470 1020 572 1056 615 1080 577 1188 565 1231 488 1180 412 1159 341 1132 280 1144 222
61 1180 315 1210 350
62 1285 250 1332 296
60 1394 33 1440 129
65 1470 184 1512 259 1624 287
68 1564 267
# Edge of the deep water to the north and east of Picnic Point
5 427 443 521 380 603 326 644 278 650 244 637 224 608 225 574 252 531 296 455 344 362 358 305 355 228 330 177 287 110 205 46 93
10 476 420 544 389 610 356 684 356 704 341 709 299 690 264 630 192 598 184 553 225 505 269 440 267 337 299 281 292 218 245 164 164 120 67 39 48
15 498 413 558 381 621 360 690 362 715 345 722 303 700 250 646 185 601 164 549 169 475 218 411 242 313 243 255 225 206 143 168 49 67 25
20 521 409 581 370 633 365 699 365 727 344 729 298 696 242 644 177 595 154 536 142 497 184 446 207 364 207 314 183 257 116 235 50 197 15 53 13
25 543 403 600 372 658 371 706 371 737 336 740 290 697 225 643 156 597 148 527 137 489 172 449 197 358 199 301 171 249 101 218 26 167 10
30 561 404 606 377 676 378 714 368 750 338 755 291 712 233 648 151 601 139 524 131 463 182 399 189 332 181 266 119 235 44 183 -8
35 588 397 633 378 698 376 763 348 765 275 712 222 646 146 568 129 506 136 452 178 363 186 311 165 256 77 208 -8
40 616 388 673 380 724 373 771 334 779 290 745 248 680 220 631 133 556 125 489 142 414 171 354 169 312 124 262 43 223 -14
45 646 389 703 379 764 351 780 279 757 242 687 207 646 125 546 120 478 132 408 169 325 151 280 86 236 -10
50 676 379 742 371 780 343 792 292 761 233 713 211 655 128 608 119 513 122 447 120 373 104 297 49 260 -10
55 748 420 785 382 798 321 788 266 750 225 704 200 645 118 589 110 499 107 432 86 374 49 341 -10
60 761 435 845 402 855 366 857 255 832 204 749 195 692 171 624 109 541 102 439 54 358 -15
65 753 170 855 151 928 119 1066 18
66 831 81 949 42
65 917 380 936 353 1039 329 1108 296 1096 233 1122 160
62 884 256 1007 291
59 1042 185
54 1154 191
60 1167 209 1210 268 1297 296 1321 273 1408 299 1498 298 1553 340
70 578 87 673 116 733 67 859 63
75 669 34 760 44 838 12
"""

# Northwest corner in the adjoining sheet. Local coordinates in metres.
western = """
5 -2190 -1356 -2310 -1510 -2430 -1688 -2560 -1770 -2660 -1774 -2770 -1738 -2840 -1669 -3030 -1601 -3210 -1500 -3340 -1404 -3500 -1349 -3630 -1269
10 -2205 -1440 -2340 -1633 -2450 -1730 -2600 -1800 -2700 -1782 -2800 -1730 -3020 -1640 -3160 -1560 -3350 -1482 -3530 -1429 -3620 -1399
15 -2260 -1635 -2422 -1799
15 -2780 -1780 -3001 -1678 -3209 -1571 -3300 -1530 -3424 -1547 -3566 -1495 -3641 -1467
20 -2830 -1785 -2982 -1719 -3153 -1610 -3275 -1583 -3390 -1560 -3508 -1568 -3640 -1498
25 -2878 -1804 -3009 -1730 -3180 -1648 -3291 -1584 -3402 -1590 -3510 -1581 -3614 -1535
30 -2910 -1797 -3006 -1747 -3169 -1674 -3300 -1612 -3420 -1618 -3517 -1602 -3635 -1567
35 -2987 -1808 -3108 -1768 -3254 -1647 -3336 -1630 -3480 -1634 -3603 -1580
40 -3098 -1807 -3210 -1720 -3343 -1702 -3481 -1697 -3613 -1650
45 -3265 -1815 -3376 -1788 -3500 -1730 -3618 -1717
48 -3592 -1801
"""


def controls(profile, paper):
    for row in profile.splitlines():
        if not row or row.startswith('#'):
            continue
        ft, *xy = map(float, row.split())
        path = np.reshape(xy, (-1, 2))
        if paper:
            # Approximate affine transform fitted to Picnic Point,
            # the extremities of University Bay and the Memorial Union.
            u, v = (path - [1244, 945]).T
            path = np.column_stack((2*u+.014*v, 2.011*v-.033*u))
        if len(path) > 1:
            lengths = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
            t = np.linspace(0, lengths[-1], 1+int(lengths[-1]/6))
            path = np.column_stack([np.interp(t, lengths, col) for col in path.T])
        yield np.column_stack([path, np.full(len(path), ft*.3048)])


def depth_field():
    with gzip.open(ROOT/'public/world/campus.gz') as f:
        data = json.load(f)
    x0, z0, x1, _ = data['bounds']
    shore = np.reshape(data['water'][0][0], (-1, 2))
    water = Polygon(shore)
    # The clipped sides (the west, north and east edges) aren't land.
    line = LineString(np.concatenate((shore[4:], shore[:2])))
    coast = np.asarray([line.interpolate(s).coords[0] for s in np.arange(0, line.length, 4)])
    raw = np.concatenate([*controls(profiles, True), *controls(western, False)])
    stations = points(raw[:, :2])
    depths = raw[(distance(stations, line)>4) & (contains_xy(water, *raw[:, :2].T) |
                 (raw[:, 0]<x0) | (raw[:, 0]>x1) | (raw[:, 1]<z0))]
    # Guard samples outside the playable map bound interpolation.
    anchors = np.array([[x0-80, z0-80, 15], [x1+80, z0-80, 20],
                        [x0-80, 100, 0], [x1+80, 100, 0], [768, -266, .15],
                        [-3584, -1213, .15], [797, -385, 1.8]])
    samples = np.concatenate([depths, np.column_stack([coast, np.full(len(coast), .13)]), anchors])
    x, z = np.meshgrid(np.arange(x0, x1+1, STEP), np.arange(z0, 65, STEP))
    heights = LinearNDInterpolator(samples[:, :2], samples[:, 2])(x, z)
    assert np.isfinite(heights).all()
    mask = contains_xy(water, x, z)
    # Don't mix dry vertices into the estimate. Shore distance within
    # the first eight metres is refined at query time.
    weights = gaussian_filter(mask.astype(float), .88)
    estimates = gaussian_filter(heights*mask, .88)/np.maximum(weights, .0001)
    field = np.where(weights > .09, estimates, 0)
    return (field * 10).round().astype('uint8'), x0, z0


if __name__ == '__main__':
    grid, x0, z0 = depth_field()
    delta = np.diff(grid, prepend=np.uint8(0), axis=1)
    # One raw DEFLATE stream retains runs across neighboring rows. Each
    # row still starts at zero so the survey values are unchanged.
    pack = zlib.compressobj(level=9, wbits=-15)
    encoded = pack.compress(delta.tobytes()) + pack.flush()
    data = dict(left=x0, top=z0, step=STEP, width=grid.shape[1], height=grid.shape[0],
                deflate=base64.b64encode(encoded).decode())
    with open(ROOT/'src/mendota-depth.json', 'w') as f:
        json.dump(data, f, separators=(',', ':'))
        f.write('\n')
    print(grid.shape, 'maximum', grid.max()/10, 'm')
