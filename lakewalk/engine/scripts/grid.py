"""Local east/south coordinates in meters. Origin: (43.077, -89.4) by the Terrace."""
from pathlib import Path
import os
import numpy as np
src=Path(os.getenv('MENDOTA_DATA','../scratch/sources'))
dest=Path('public/world')
dest.mkdir(exist_ok=True,parents=True)
x0,z0=-3584,-1792
x1,z1=768,1280
w,h=x1-x0,z1-z0
def project(lon,lat):
    return (lon+89.4)*81440,(43.077-lat)*111100

def unproject(x,z):
    return x/81440-89.4,43.077-z/111100
