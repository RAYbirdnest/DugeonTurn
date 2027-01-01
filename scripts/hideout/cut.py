"""은신처 시설 그림: 제미나이가 그린 열두 칸 한 장(scripts/hideout/sheets/facilities.webp)을 잘라 public/assets/hideout/<시설>.webp로 낸다.
칸 순서는 src/hideout.ts의 FACILITY_IDS와 같다. 오른쪽 아래의 반투명한 별 표시는 scripts/icons/cut.py의 방법으로 걷어 낸다.
python3 scripts/hideout/cut.py"""
import importlib.util, os
import cv2, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'public', 'assets', 'hideout')
spec = importlib.util.spec_from_file_location('icons_cut', os.path.join(HERE, '..', 'icons', 'cut.py')); icons = importlib.util.module_from_spec(spec); spec.loader.exec_module(icons)
IDS = ['bed', 'herb', 'mapTable', 'training', 'anvil', 'alchemy', 'workbench', 'brazier', 'appraiser', 'vault', 'study', 'watchtower']

if __name__ == '__main__':
    im = icons.unstar(np.asarray(Image.open(os.path.join(HERE, 'sheets', 'facilities.webp')).convert('RGB')).astype(np.float32)); H, W = im.shape[:2]; os.makedirs(OUT, exist_ok=True); m = 8
    for i, n in enumerate(IDS):
        x, y = W * (i % 4) // 4, H * (i // 4) // 3; c = im[y + m:y + H // 3 - m, x + m:x + W // 4 - m]; c = cv2.resize(c, (600, 450), interpolation=cv2.INTER_AREA)
        Image.fromarray(c.clip(0, 255).astype(np.uint8)).save(os.path.join(OUT, n + '.webp'), quality=82, method=6)
