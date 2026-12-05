// ============================================================================
// MiniBlock コアロジック
// HTML5 Canvas 上でアイソメトリック（等角投影）のブロック建築エディタを動かす。
// 主な機能：
//   1. 360°水平回転(yaw)＆0°〜90°見下ろし角度(pitch)＆ズーム＆パン操作
//   2. PCマウス操作とスマホタッチ操作（1本指タップ/パン、2本指ピンチ/回転）の自動対応
//   3. 全23種のブロックパーツ描画（通常・平・横長・階段・丸塔・円錐・日本家屋の庇屋根など）
//   4. 日本城・西洋城・日本家屋プリセット生成、Undo履歴、JSONセーブ／ロード
// ============================================================================

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const dragGhost = document.getElementById('drag-ghost');
const btnUndo = document.getElementById('btn-undo');
const btnHudUndo = document.getElementById('btn-hud-undo');
const btnBlockDir = document.getElementById('btn-block-dir');
const btnHudDir = document.getElementById('btn-hud-dir');
const dirLabel = document.getElementById('dir-label');
const zoomLevelText = document.getElementById('zoom-level-text');
const pitchSliderEl = document.getElementById('slider-pitch');
const pitchTextEl = document.getElementById('pitch-level-text');
const yawSliderEl = document.getElementById('slider-yaw');
const yawTextEl = document.getElementById('yaw-level-text');

// CSSピクセル基準の論理キャンバスサイズ（Retina対応時に自動更新）
let canvasLogicalW = 1280;
let canvasLogicalH = 860;

// 土台グリッドのマス数（幅: X, 奥行き: Z）
let gridX = 22;
let gridZ = 22;

// 1マスの描画サイズ・高さ・土台原点座標
let tileW = 40;
let tileH = 20;
let blockH = 16;
let baseBlockH = 16; // ピッチ角30°時の基準高さ
let originX = canvasLogicalW / 2;
let originY = 220;

// --- カメラ見下ろし角度（ピッチ角：0°=真横, 30°=標準アイソメ, 90°=真上） ---
let cameraPitchDeg = 30;
const MIN_PITCH_DEG = 0;
const MAX_PITCH_DEG = 90;

// --- カメラ水平回転角（ヨー角：45°=標準アイソメ, 0°〜360°無段階） ---
let cameraYawDeg = 45;

// --- ズーム＆視点移動（パン）＆ドラッグ回転の状態管理 ---
let zoom = 1.0;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 5.0;
let panX = 0;
let panY = 0;
let isPanning = false;
let isTilting = false;
let isSpacePressed = false;
let panStartClient = { x: 0, y: 0 };
let panStartOffset = { x: 0, y: 0 };
let tiltStartClientX = 0;
let tiltStartClientY = 0;
let tiltStartYawDeg = 45;
let tiltStartPitchDeg = 30;

// --- スマホ・タッチジェスチャーの状態管理 ---
let touchMode = 'none'; // 'none' | 'single'（1本指） | 'pinch'（2本指ピンチ＆回転）
let touchStartClient = { x: 0, y: 0 };
let touchMoved = false;
let touchPanStartOffset = { x: 0, y: 0 };
let pinchStartDist = 0;
let pinchStartZoom = 1.0;
let pinchStartMidClient = { x: 0, y: 0 };
let pinchStartYawDeg = 45;
let pinchStartPitchDeg = 30;

// ============================================================================
// 1. カラーパレット定義（天面・左側面・右側面の陰影色とパレット見本色）
// ============================================================================
const PALETTE = {
  white:     { name: '漆喰ホワイト',         top: '#ffffff', left: '#dfe4ea', right: '#b2bec3', chip: '#ffffff', darkText: true },
  sandstone: { name: '砂岩サンドストーン',   top: '#eccc8e', left: '#d4b06a', right: '#b38d46', chip: '#eccc8e', darkText: true },
  gray:      { name: '石垣グレー',           top: '#8395a7', left: '#6d7f91', right: '#526170', chip: '#8395a7', darkText: true },
  mossStone: { name: '苔むし石垣',           top: '#78866b', left: '#616e55', right: '#47523d', chip: '#78866b', darkText: false },

  dark:      { name: 'いぶし銀・黒瓦',       top: '#4b5563', left: '#374151', right: '#1f2937', chip: '#4b5563', darkText: false },
  charcoal:  { name: '焼杉ブラック',         top: '#2f3542', left: '#222630', right: '#15181f', chip: '#222630', darkText: false },
  navy:      { name: '西洋スレート紺',       top: '#3c6382', left: '#2c4a63', right: '#1e3345', chip: '#3c6382', darkText: false },
  patina:    { name: '青銅・緑青屋根',       top: '#55efc4', left: '#26a69a', right: '#00796b', chip: '#26a69a', darkText: false },

  brick:     { name: '赤レンガ・テラコッタ', top: '#c05640', left: '#a3422e', right: '#7d2f1f', chip: '#c05640', darkText: false },
  wood:      { name: '檜・白木ウッド',       top: '#b87d4b', left: '#966134', right: '#704522', chip: '#b87d4b', darkText: false },
  darkWood:  { name: '古木・重厚梁',         top: '#6d4c41', left: '#54382f', right: '#3b251e', chip: '#6d4c41', darkText: false },
  gold:      { name: '黄金・ゴールド',       top: '#fbc531', left: '#e1b12c', right: '#b8860b', chip: '#fbc531', darkText: true },

  red:       { name: '太鼓橋・朱塗り',       top: '#ee5253', left: '#d63031', right: '#9e1c1c', chip: '#ee5253', darkText: false },
  sakura:    { name: '桜ピンク',             top: '#ffb8d1', left: '#f78fb3', right: '#cf6a87', chip: '#ffb8d1', darkText: true },
  green:     { name: '庭園グリーン',         top: '#4cd137', left: '#44bd32', right: '#2f8524', chip: '#4cd137', darkText: true },
  forest:    { name: '深緑・松グリーン',     top: '#2e7d32', left: '#1b5e20', right: '#103b14', chip: '#2e7d32', darkText: false },
  water:     { name: 'お堀・水面ブルー',     top: '#48dbfb', left: '#0abde3', right: '#0082a3', chip: '#48dbfb', darkText: true }
};

// ============================================================================
// 2. ブロック形状定義（全23種：一般・汎用パーツ → 屋根・庇・城壁・門 → 庭園・装飾）
// ============================================================================
const SHAPE_DEFS = {
  // --- 基本・汎用ブロック ---
  cube:             { name: '通常ブロック',         badge: '基本・1.0段' },
  tile:             { name: '平ブロック',           badge: '石畳・0.5段' },
  beam3:            { name: '横長ブロック (1×3)',   badge: '1マス空き橋渡し' },
  beam4:            { name: '横長ブロック (1×4)',   badge: '2マス空き大梁' },
  plate3:           { name: '横長平ブロック (1×3)', badge: '橋板・庇 0.5段' },
  plate4:           { name: '横長平ブロック (1×4)', badge: '大橋板・庇 0.5段' },
  stairs:           { name: '階段・ステップ',       badge: '3段ステップ・向き可' },
  tower:            { name: '丸塔・太柱',           badge: '西洋丸塔・礎' },

  // --- 屋根・日本家屋の庇・城壁・高欄・城門 ---
  slope:            { name: '斜め屋根',             badge: '切妻・瓦屋根' },
  corner:           { name: '出隅屋根（外角）',     badge: '入母屋・隅棟' },
  eaveSlope:        { name: '軒出し屋根・庇付',     badge: '壁上直置き・深い軒' },
  eaveCorner:       { name: '軒出し出隅・庇角',     badge: '外角・深い軒コーナー' },
  hisashi:          { name: '霧除け庇・下屋',       badge: '壁付け小庇・0.5段' },
  pyramid:          { name: '尖塔・ピラミッド',     badge: '天守・尖塔頂' },
  cone:             { name: '円錐・丸塔屋根',       badge: '丸塔・円柱頂' },
  battlement:       { name: '胸壁・狭間',           badge: '城壁凸凹・塀' },
  battlementCorner: { name: '胸壁・角（外角）',     badge: '城壁L字コーナー' },
  fence:            { name: '高欄・格子柵',         badge: '1×1プレート付' },
  fenceCorner:      { name: '高欄・角（外角）',     badge: '回廊L字コーナー' },
  arch:             { name: 'アーチ・城門 (1×3)',   badge: '両端柱・中央通路' },

  // --- 庭園・アクセント ---
  lantern:          { name: '灯籠',                 badge: '門前・庭園アクセント' },
  trunk:            { name: '丸い木（幹）',         badge: '細い丸太' },
  leaf:             { name: '葉っぱ（3段）',        badge: '庭園樹木' }
};

const DIR_NAMES = [
  '手前右 (0°)',
  '奥右 (90°)',
  '奥左 (180°)',
  '手前左 (270°)'
];

// 配置済みブロック一覧（各要素: { x, y, z, colorKey, shape, dir }）
let blocks = [];
// 元に戻す（Undo）用の状態履歴
let history = [];
const MAX_HISTORY = 50;

// 現在の選択状態（初期状態はニュートラル＝未選択で閲覧・移動しやすい状態）
let selectedColor = 'white';
let selectedShape = null;
let selectedDir = 0;
let isDeleteMode = false;
let deleteShapeItem = null;

// パーツリストからのドラッグ＆ドロップ配置状態
let draggingShape = null;
let isDragging = false;
let dragStartPos = { x: 0, y: 0 };
let hoverCell = null;

// ============================================================================
// 画面リサイズ・高解像度（Retina）対応＆スマホタブ切り替え
// ============================================================================
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  // 最大2倍までdevicePixelRatioを反映して高精細描画しつつスマホのメモリ負荷を抑える
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvasLogicalW = rect.width;
  canvasLogicalH = rect.height;

  canvas.width = Math.round(canvasLogicalW * dpr);
  canvas.height = Math.round(canvasLogicalH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  updateScale();
  render();
}

function initMobileTabs() {
  const tabBtns = document.querySelectorAll('.mobile-tab-btn');
  const tabPanels = document.querySelectorAll('.tab-panel');

  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.dataset.tab;
      tabBtns.forEach(b => b.classList.toggle('active', b === btn));
      tabPanels.forEach(panel => {
        panel.classList.toggle('active', panel.dataset.tabContent === targetTab);
      });
    });
  });
}

// ============================================================================
// ツール状態（ニュートラル／パーツ配置／削除）とカーソル表示の更新
// ============================================================================
function updateToolUIState() {
  document.querySelectorAll('.shape-item').forEach(el => {
    const shapeKey = el.dataset.shape;
    if (shapeKey === '__neutral__') {
      el.classList.toggle('active', !isDeleteMode && selectedShape === null);
    } else if (shapeKey === '__delete__') {
      el.classList.toggle('active', isDeleteMode);
      el.style.background = isDeleteMode ? '#e53935' : '';
      el.style.borderColor = isDeleteMode ? '#ff6b6b' : '';
      el.style.color = isDeleteMode ? '#ffffff' : '';
    } else {
      el.classList.toggle('active', !isDeleteMode && shapeKey === selectedShape);
    }
  });

  if (!isPanning && !isTilting) {
    if (isSpacePressed) {
      canvas.style.cursor = 'grab';
    } else if (isDeleteMode) {
      canvas.style.cursor = 'not-allowed';
    } else if (selectedShape === null) {
      canvas.style.cursor = 'default';
    } else {
      canvas.style.cursor = 'crosshair';
    }
  }
}

function setNeutralMode() {
  isDeleteMode = false;
  selectedShape = null;
  draggingShape = null;
  isDragging = false;
  dragGhost.style.display = 'none';
  updateToolUIState();
  render();
}

function setDeleteMode(active) {
  isDeleteMode = active;
  draggingShape = null;
  isDragging = false;
  dragGhost.style.display = 'none';
  updateToolUIState();
  render();
}

// ============================================================================
// カメラ角度（見下ろしピッチ角・水平回転ヨー角）コントロール
// ============================================================================
function initCameraAngleControls() {
  if (pitchSliderEl) {
    pitchSliderEl.addEventListener('input', (e) => {
      setCameraPitch(parseFloat(e.target.value));
    });
  }
  document.querySelectorAll('.btn-pitch-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      setCameraPitch(parseFloat(btn.dataset.pitch));
    });
  });

  if (yawSliderEl) {
    yawSliderEl.addEventListener('input', (e) => {
      setCameraYaw(parseFloat(e.target.value));
    });
  }
  document.querySelectorAll('.btn-yaw-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      setCameraYaw(parseFloat(btn.dataset.yaw));
    });
  });
}

function updatePitchHUD() {
  const rounded = Math.round(cameraPitchDeg);
  if (pitchTextEl) {
    let suffix = '';
    if (rounded === 0) suffix = ' (真横)';
    else if (rounded === 30) suffix = ' (標準)';
    else if (rounded === 90) suffix = ' (真上)';
    pitchTextEl.textContent = `${rounded}°${suffix}`;
  }
  if (pitchSliderEl) {
    pitchSliderEl.value = String(rounded);
  }
}

function setCameraPitch(deg) {
  const clamped = Math.min(MAX_PITCH_DEG, Math.max(MIN_PITCH_DEG, deg));
  if (Math.abs(clamped - cameraPitchDeg) < 1e-4) return;
  cameraPitchDeg = clamped;
  updateScale();
  updatePitchHUD();
  render();
}

function updateYawHUD() {
  const rounded = Math.round(cameraYawDeg) % 360;
  if (yawTextEl) {
    const suffix = (rounded === 45) ? ' (標準)' : '';
    yawTextEl.textContent = `${rounded}°${suffix}`;
  }
  if (yawSliderEl) {
    yawSliderEl.value = String(rounded);
  }
}

function setCameraYaw(deg) {
  const normalized = ((deg % 360) + 360) % 360;
  if (Math.abs(normalized - cameraYawDeg) < 1e-4) return;
  cameraYawDeg = normalized;
  updateScale();
  updateYawHUD();
  render();
}

// ============================================================================
// カラーパレット＆パーツ形状リスト UI の動的生成
// ============================================================================
function initPaletteUI() {
  const colorGrid = document.getElementById('color-grid');
  Object.entries(PALETTE).forEach(([key, val]) => {
    const btn = document.createElement('div');
    btn.className = 'color-btn' + (key === selectedColor ? ' active' : '');
    btn.style.background = val.chip;
    btn.title = val.name;
    btn.addEventListener('click', () => {
      selectedColor = key;
      document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('selected-color-name').textContent = val.name;
      if (isDeleteMode) setDeleteMode(false);
      render();
    });
    colorGrid.appendChild(btn);
  });

  const shapeList = document.getElementById('shape-list');

  // 最上段：選択解除（ニュートラル）
  const neutralItem = document.createElement('div');
  neutralItem.className = 'shape-item' + (selectedShape === null ? ' active' : '');
  neutralItem.dataset.shape = '__neutral__';
  neutralItem.style.gridColumn = '1 / -1';
  neutralItem.innerHTML = `<span>🖱️ 選択解除（ニュートラル）</span><span class="shape-badge">移動・閲覧 (Esc)</span>`;
  neutralItem.addEventListener('click', () => {
    setNeutralMode();
  });
  shapeList.appendChild(neutralItem);

  // 各ブロックパーツボタン（クリック選択＋PCドラッグ配置対応）
  Object.entries(SHAPE_DEFS).forEach(([key, val]) => {
    const item = document.createElement('div');
    item.className = 'shape-item' + (key === selectedShape ? ' active' : '');
    item.dataset.shape = key;
    item.innerHTML = `<span>${val.name}</span><span class="shape-badge">${val.badge}</span>`;

    item.addEventListener('click', () => {
      selectedShape = key;
      isDeleteMode = false;
      updateToolUIState();
      render();
    });

    item.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;

      selectedShape = key;
      isDeleteMode = false;
      updateToolUIState();
      render();

      draggingShape = key;
      isDragging = false;
      dragStartPos = { x: e.clientX, y: e.clientY };
    });

    shapeList.appendChild(item);
  });

  // 最下段：削除（消しゴム）モード切替
  deleteShapeItem = document.createElement('div');
  deleteShapeItem.className = 'shape-item';
  deleteShapeItem.dataset.shape = '__delete__';
  deleteShapeItem.style.gridColumn = '1 / -1';
  deleteShapeItem.innerHTML = `<span>🗑️ 削除（消しゴム）</span><span class="shape-badge">タップで消去 (D)</span>`;
  deleteShapeItem.addEventListener('click', () => {
    setDeleteMode(!isDeleteMode);
  });
  shapeList.appendChild(deleteShapeItem);

  initMobileTabs();
  initCameraAngleControls();
  updateToolUIState();
}

function updateDragGhost(cx, cy) {
  if (!draggingShape) return;
  const colorInfo = PALETTE[selectedColor];
  const shapeInfo = SHAPE_DEFS[draggingShape];
  const dirArrow = ['↘', '↗', '↖', '↙'][selectedDir];

  dragGhost.textContent = `${shapeInfo.name} (${dirArrow})`;
  dragGhost.style.background = colorInfo.chip;
  dragGhost.style.color = colorInfo.darkText ? '#1e1e24' : '#ffffff';
  dragGhost.style.left = cx + 'px';
  dragGhost.style.top = cy + 'px';
}

// ============================================================================
// Undo（操作履歴）管理
// ============================================================================
function saveHistory() {
  history.push({
    gridX: gridX,
    gridZ: gridZ,
    blocks: blocks.map(b => ({ ...b }))
  });
  if (history.length > MAX_HISTORY) {
    history.shift();
  }
  updateUndoButton();
}

function undo() {
  if (history.length === 0) return;
  const prevState = history.pop();
  gridX = prevState.gridX;
  gridZ = prevState.gridZ;
  blocks = prevState.blocks;

  document.getElementById('input-grid-x').value = gridX;
  document.getElementById('input-grid-z').value = gridZ;
  updateScale();
  updateUndoButton();
  render();
}

function updateUndoButton() {
  const disabled = history.length === 0;
  if (btnUndo) btnUndo.disabled = disabled;
  if (btnHudUndo) btnHudUndo.disabled = disabled;
}

// ============================================================================
// スケーリング＆盤面中央配置計算（カメラピッチ角・ヨー角・画面サイズに追従）
// ============================================================================
function updateScale() {
  const totalSpan = (gridX + gridZ) / 2;
  const minDim = Math.min(canvasLogicalW * 0.88, canvasLogicalH * 1.15);

  tileW = Math.max(6, Math.floor(minDim / totalSpan));

  const rad = (cameraPitchDeg * Math.PI) / 180;
  const sinP = Math.sin(rad);
  const cosP = Math.cos(rad);
  const cos30 = Math.cos(Math.PI / 6);

  tileH = tileW * sinP;
  baseBlockH = Math.max(3, Math.floor(tileW * 0.42));
  blockH = baseBlockH * (cosP / cos30);

  const yawRad = (cameraYawDeg * Math.PI) / 180;
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const unitW = tileW / Math.SQRT2;
  const unitH = tileH / Math.SQRT2;

  const cx = (gridX - 1) / 2;
  const cz = (gridZ - 1) / 2;
  const centerDeltaX = (cx * cosY - cz * sinY) * unitW;
  const centerDeltaY = (cx * sinY + cz * cosY) * unitH;

  const boardPixelHeight = totalSpan * tileH;
  const targetCenterY = (canvasLogicalH * 0.56) + (boardPixelHeight * 0.08 * sinP);

  originX = (canvasLogicalW / 2) - centerDeltaX;
  originY = targetCenterY - centerDeltaY;
}

// ============================================================================
// ズーム＆視点リセット制御
// ============================================================================
function updateZoomHUD() {
  zoomLevelText.textContent = `${Math.round(zoom * 100)}%`;
}

// 指定したスクリーン座標 (cx, cy) を中心点としてズーム倍率を変更する
function setZoomAtPoint(newZoom, cx, cy) {
  const clampedZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, newZoom));
  if (clampedZoom === zoom) return;

  const worldX = (cx - panX) / zoom;
  const worldY = (cy - panY) / zoom;

  zoom = clampedZoom;
  panX = cx - worldX * zoom;
  panY = cy - worldY * zoom;

  updateZoomHUD();
  render();
}

function resetView() {
  zoom = 1.0;
  panX = 0;
  panY = 0;
  cameraPitchDeg = 30;
  cameraYawDeg = 45;
  updateScale();
  updatePitchHUD();
  updateYawHUD();
  updateZoomHUD();
  render();
}

document.getElementById('btn-zoom-in').addEventListener('click', () => {
  setZoomAtPoint(zoom * 1.25, canvasLogicalW / 2, canvasLogicalH / 2);
});
document.getElementById('btn-zoom-out').addEventListener('click', () => {
  setZoomAtPoint(zoom / 1.25, canvasLogicalW / 2, canvasLogicalH / 2);
});
document.getElementById('btn-zoom-reset').addEventListener('click', resetView);

// ============================================================================
// 座標変換（グリッド座標 ⇔ ワールド/スクリーン座標）
// ============================================================================
function getYawBasis() {
  const yawRad = (cameraYawDeg * Math.PI) / 180;
  return {
    cosY: Math.cos(yawRad),
    sinY: Math.sin(yawRad),
    unitW: tileW / Math.SQRT2,
    unitH: tileH / Math.SQRT2
  };
}

function gridToBaseScreen(x, z) {
  const { cosY, sinY, unitW, unitH } = getYawBasis();
  return {
    sx: originX + (x * cosY - z * sinY) * unitW,
    sy: originY + (x * sinY + z * cosY) * unitH
  };
}

function clientToWorldPos(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const rawX = clientX - rect.left;
  const rawY = clientY - rect.top;
  return {
    rawX: rawX,
    rawY: rawY,
    mx: (rawX - panX) / zoom,
    my: (rawY - panY) / zoom
  };
}

function getCanvasMousePos(e) {
  return clientToWorldPos(e.clientX, e.clientY);
}

// 高さ elevY 上のグリッド平面とスクリーン座標 (mx, my) の交差マスを求める
function screenToGridAtHeight(mx, my, elevY) {
  const { cosY, sinY, unitW } = getYawBasis();
  const unitH = Math.max(0.5, tileH / Math.SQRT2);

  const a = (mx - originX) / unitW;
  const b = ((my + elevY * blockH) - originY) / unitH;

  const u = a * cosY + b * sinY;
  const v = -a * sinY + b * cosY;

  const gx = Math.round(u);
  const gz = Math.round(v);

  if (gx >= 0 && gx < gridX && gz >= 0 && gz < gridZ) {
    return { x: gx, z: gz };
  }
  return null;
}

// 高いブロックの天面から順に当たり判定を行い、カーソル/指が指すマスを特定する
function screenToGrid(mx, my) {
  const topHeights = new Set([0]);
  for (const b of blocks) {
    const topY = Math.round((b.y + getBlockHeightUnits(b.shape || 'cube')) * 10) / 10;
    topHeights.add(topY);
  }
  const sortedHeights = Array.from(topHeights).sort((a, b) => b - a);

  for (const h of sortedHeights) {
    if (h === 0) break;
    const cell = screenToGridAtHeight(mx, my, h);
    if (!cell) continue;

    const hasBlockAtTop = blocks.some(b => {
      const bTop = Math.round((b.y + getBlockHeightUnits(b.shape || 'cube')) * 10) / 10;
      if (bTop !== h) return false;
      const bCells = getBlockCells(b.x, b.z, b.shape || 'cube', b.dir || 0);
      return bCells.some(bc => bc.x === cell.x && bc.z === cell.z);
    });

    if (hasBlockAtTop) {
      return cell;
    }
  }

  return screenToGridAtHeight(mx, my, 0);
}

// ============================================================================
// ブロック寸法・占有マス・スタック高さ計算
// ============================================================================
function getBlockHeightUnits(shape) {
  if (shape === 'tile' || shape === 'plate3' || shape === 'plate4' || shape === 'hisashi') return 0.5;
  return 1.0;
}

function getBlockSpan(shape) {
  if (shape === 'beam3' || shape === 'plate3' || shape === 'arch') return 3;
  if (shape === 'beam4' || shape === 'plate4') return 4;
  return 1;
}

function getBlockCells(x, z, shape, dir = 0) {
  const span = getBlockSpan(shape);
  if (span === 1) return [{ x, z }];

  const cells = [];
  const alongX = (dir % 2 === 0);

  let startOffset = -1;
  if (alongX) {
    let startX = x + startOffset;
    if (startX < 0) startX = 0;
    if (startX + span > gridX) startX = Math.max(0, gridX - span);
    for (let i = 0; i < span; i++) {
      if (startX + i < gridX) cells.push({ x: startX + i, z });
    }
  } else {
    let startZ = z + startOffset;
    if (startZ < 0) startZ = 0;
    if (startZ + span > gridZ) startZ = Math.max(0, gridZ - span);
    for (let i = 0; i < span; i++) {
      if (startZ + i < gridZ) cells.push({ x, z: startZ + i });
    }
  }
  return cells;
}

function getStackHeightForFootprint(cells) {
  let maxTopY = 0;
  for (const cell of cells) {
    for (const b of blocks) {
      const bCells = getBlockCells(b.x, b.z, b.shape || 'cube', b.dir || 0);
      if (bCells.some(bc => bc.x === cell.x && bc.z === cell.z)) {
        const topY = b.y + getBlockHeightUnits(b.shape || 'cube');
        if (topY > maxTopY) {
          maxTopY = topY;
        }
      }
    }
  }
  return maxTopY;
}

function getStackHeight(x, z, shape = 'cube', dir = 0) {
  const cells = getBlockCells(x, z, shape, dir);
  return getStackHeightForFootprint(cells);
}

function findTopBlockIndexAt(cell) {
  if (!cell) return -1;
  let topIndex = -1;
  let maxTopY = -1;
  blocks.forEach((b, idx) => {
    const bCells = getBlockCells(b.x, b.z, b.shape || 'cube', b.dir || 0);
    if (bCells.some(bc => bc.x === cell.x && bc.z === cell.z)) {
      const topY = b.y + getBlockHeightUnits(b.shape || 'cube');
      if (topY >= maxTopY) {
        maxTopY = topY;
        topIndex = idx;
      }
    }
  });
  return topIndex;
}

function deleteTopBlockAt(cell) {
  const topIndex = findTopBlockIndexAt(cell);
  if (topIndex !== -1) {
    saveHistory();
    blocks.splice(topIndex, 1);
    render();
    return true;
  }
  return false;
}

// ============================================================================
// 3Dサブボックス投影＆パーツ描画ルーチン
// ============================================================================
function projLocal(baseSx, baseSy, h, u, v, w) {
  const { cosY, sinY, unitW, unitH } = getYawBasis();
  const du = u - 0.5;
  const dv = v - 0.5;
  return {
    x: baseSx + (du * cosY - dv * sinY) * unitW,
    y: baseSy + (du * sinY + dv * cosY) * unitH - (w * h)
  };
}

function drawLocalSubBox(baseSx, baseSy, h, u0, v0, w0, u1, v1, w1, colors) {
  const b00 = projLocal(baseSx, baseSy, h, u0, v0, w0);
  const b10 = projLocal(baseSx, baseSy, h, u1, v0, w0);
  const b11 = projLocal(baseSx, baseSy, h, u1, v1, w0);
  const b01 = projLocal(baseSx, baseSy, h, u0, v1, w0);

  const t00 = projLocal(baseSx, baseSy, h, u0, v0, w1);
  const t10 = projLocal(baseSx, baseSy, h, u1, v0, w1);
  const t11 = projLocal(baseSx, baseSy, h, u1, v1, w1);
  const t01 = projLocal(baseSx, baseSy, h, u0, v1, w1);

  if (h > 0.3) {
    const { sinY, cosY } = getYawBasis();
    const faces = [
      { pts: [t01, t11, b11, b01], color: colors.left,  depth: cosY },
      { pts: [t11, t10, b10, b11], color: colors.right, depth: sinY },
      { pts: [t10, t00, b00, b10], color: colors.left,  depth: -cosY },
      { pts: [t00, t01, b01, b00], color: colors.right, depth: -sinY }
    ];
    faces
      .filter(f => f.depth > -1e-4)
      .sort((a, b) => a.depth - b.depth)
      .forEach(f => fillPolygon(f.pts, f.color));
  }

  if (tileH > 0.3) {
    fillPolygon([t00, t10, t11, t01], colors.top);
  }
}

function drawBaseGrid() {
  const plateThickness = Math.max(2, Math.floor(blockH * 0.4));

  if (plateThickness > 0 && blockH > 0.5) {
    const { sinY, cosY } = getYawBasis();
    const p00 = projLocal(gridToBaseScreen(0, 0).sx, gridToBaseScreen(0, 0).sy, 0, 0, 0, 0);
    const p10 = projLocal(gridToBaseScreen(gridX - 1, 0).sx, gridToBaseScreen(gridX - 1, 0).sy, 0, 1, 0, 0);
    const p11 = projLocal(gridToBaseScreen(gridX - 1, gridZ - 1).sx, gridToBaseScreen(gridX - 1, gridZ - 1).sy, 0, 1, 1, 0);
    const p01 = projLocal(gridToBaseScreen(0, gridZ - 1).sx, gridToBaseScreen(0, gridZ - 1).sy, 0, 0, 1, 0);

    const sideEdges = [
      { a: p01, b: p11, color: '#3b4252', depth: cosY },
      { a: p11, b: p10, color: '#2e3440', depth: sinY },
      { a: p10, b: p00, color: '#3b4252', depth: -cosY },
      { a: p00, b: p01, color: '#2e3440', depth: -sinY }
    ];

    sideEdges
      .filter(e => e.depth > -1e-4)
      .sort((a, b) => a.depth - b.depth)
      .forEach(e => {
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.moveTo(e.a.x, e.a.y);
        ctx.lineTo(e.b.x, e.b.y);
        ctx.lineTo(e.b.x, e.b.y + plateThickness);
        ctx.lineTo(e.a.x, e.a.y + plateThickness);
        ctx.closePath();
        ctx.fill();
      });
  }

  const activeShape = draggingShape || selectedShape;
  const hoveredSet = new Set();
  if (!isPanning && !isTilting && touchMode === 'none' && hoverCell) {
    if (isDeleteMode) {
      const targetIdx = findTopBlockIndexAt(hoverCell);
      if (targetIdx !== -1) {
        const tb = blocks[targetIdx];
        getBlockCells(tb.x, tb.z, tb.shape || 'cube', tb.dir || 0)
          .forEach(c => hoveredSet.add(`${c.x},${c.z}`));
      }
    } else if (activeShape) {
      const previewCells = getBlockCells(hoverCell.x, hoverCell.z, activeShape, selectedDir);
      previewCells.forEach(c => hoveredSet.add(`${c.x},${c.z}`));
    } else {
      hoveredSet.add(`${hoverCell.x},${hoverCell.z}`);
    }
  }

  const effectiveTileW = tileW * zoom;
  for (let x = 0; x < gridX; x++) {
    for (let z = 0; z < gridZ; z++) {
      const { sx, sy } = gridToBaseScreen(x, z);
      const isHovered = hoveredSet.has(`${x},${z}`);
      const isNeutralHover = isHovered && !isDeleteMode && !activeShape;

      const c00 = projLocal(sx, sy, 0, 0, 0, 0);
      const c10 = projLocal(sx, sy, 0, 1, 0, 0);
      const c11 = projLocal(sx, sy, 0, 1, 1, 0);
      const c01 = projLocal(sx, sy, 0, 0, 1, 0);

      ctx.beginPath();
      ctx.moveTo(c00.x, c00.y);
      ctx.lineTo(c10.x, c10.y);
      ctx.lineTo(c11.x, c11.y);
      ctx.lineTo(c01.x, c01.y);
      ctx.closePath();

      if (isHovered) {
        if (isDeleteMode) {
          ctx.fillStyle = 'rgba(238, 82, 83, 0.35)';
        } else if (isNeutralHover) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        } else {
          ctx.fillStyle = 'rgba(251, 197, 49, 0.35)';
        }
      } else {
        ctx.fillStyle = (x + z) % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.09)';
      }
      if (tileH > 0.5) {
        ctx.fill();
      }

      ctx.strokeStyle = isHovered
        ? (isDeleteMode
            ? 'rgba(238, 82, 83, 0.9)'
            : (isNeutralHover ? 'rgba(255, 255, 255, 0.45)' : 'rgba(251, 197, 49, 0.85)'))
        : 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = (isHovered ? 1.5 : 1) / zoom;
      if (effectiveTileW >= 5 || isHovered) {
        ctx.stroke();
      }
    }
  }
}

function fillPolygon(points, fillStyle, strokeStyle = null) {
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.closePath();
  ctx.fill();
  if (strokeStyle !== 'none') {
    ctx.stroke();
  }
}

function rotUV(u, v, dir) {
  if (dir === 0) return [u, v];
  if (dir === 1) return [v, 1 - u];
  if (dir === 2) return [1 - u, 1 - v];
  return [1 - v, u];
}

function drawSortedRotatedSubBoxes(baseSx, baseSy, h, boxes, dir, colors) {
  const { sinY, cosY } = getYawBasis();
  const rotated = boxes.map(([u0, v0, w0, u1, v1, w1]) => {
    const [ru0, rv0] = rotUV(u0, v0, dir);
    const [ru1, rv1] = rotUV(u1, v1, dir);
    return {
      u0: Math.min(ru0, ru1),
      v0: Math.min(rv0, rv1),
      w0: w0,
      u1: Math.max(ru0, ru1),
      v1: Math.max(rv0, rv1),
      w1: w1
    };
  });

  rotated.sort((a, b) => {
    if (Math.abs(a.w0 - b.w0) > 1e-6) return a.w0 - b.w0;
    const depthA = ((a.u0 + a.u1) * sinY) + ((a.v0 + a.v1) * cosY);
    const depthB = ((b.u0 + b.u1) * sinY) + ((b.v0 + b.v1) * cosY);
    return depthA - depthB;
  });

  for (const b of rotated) {
    drawLocalSubBox(baseSx, baseSy, h, b.u0, b.v0, b.w0, b.u1, b.v1, b.w1, colors);
  }
}

function drawMiniBox(baseSx, bottomCenterY, scaleW, boxH, boxColors) {
  const half = scaleW / 2;
  drawLocalSubBox(baseSx, bottomCenterY, boxH, 0.5 - half, 0.5 - half, 0, 0.5 + half, 0.5 + half, 1, boxColors);
}

// 円柱（丸塔・太柱・木の幹）の描画：円錐と完全に同じ半径計算で真上90°でも真円に一致
function drawCylinder(baseSx, bottomCenterY, topCenterY, radiusRatio, colors, drawShadow = false) {
  const pitchRad = (cameraPitchDeg * Math.PI) / 180;
  const rx = tileW * radiusRatio * Math.SQRT1_2;
  const ry = rx * Math.max(0, Math.sin(pitchRad));
  const sideH = bottomCenterY - topCenterY;

  if (rx <= 0.3) return;

  if (drawShadow && ry > 0.3) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.ellipse(baseSx, bottomCenterY + (ry * 0.1), rx * 1.15, ry * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 真横（0°付近で ry がほぼ0）→ 長方形として描画
  if (ry < 0.2) {
    if (sideH <= 0.2) return;
    ctx.fillStyle = colors.left;
    ctx.fillRect(baseSx - rx, topCenterY, rx * 2, sideH);

    ctx.fillStyle = colors.right;
    ctx.fillRect(baseSx, topCenterY, rx, sideH);

    ctx.strokeRect(baseSx - rx, topCenterY, rx * 2, sideH);
    return;
  }

  // 1. 側面（高さがある場合のみ描画。真上90°付近ではスキップ）
  if (sideH > 0.2) {
    ctx.fillStyle = colors.left;
    ctx.beginPath();
    ctx.moveTo(baseSx + rx, topCenterY);
    ctx.lineTo(baseSx + rx, bottomCenterY);
    ctx.ellipse(baseSx, bottomCenterY, rx, ry, 0, 0, Math.PI, false);
    ctx.lineTo(baseSx - rx, topCenterY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = colors.right;
    ctx.beginPath();
    ctx.moveTo(baseSx + rx, topCenterY);
    ctx.lineTo(baseSx + rx, bottomCenterY);
    ctx.ellipse(baseSx, bottomCenterY, rx, ry, 0, 0, Math.PI * 0.5, false);
    ctx.lineTo(baseSx, topCenterY);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(baseSx + rx, topCenterY);
    ctx.lineTo(baseSx + rx, bottomCenterY);
    ctx.ellipse(baseSx, bottomCenterY, rx, ry, 0, 0, Math.PI, false);
    ctx.lineTo(baseSx - rx, topCenterY);
    ctx.stroke();
  }

  // 2. 上面の楕円（真上では真円になる）
  ctx.fillStyle = colors.top;
  ctx.beginPath();
  ctx.ellipse(baseSx, topCenterY, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

// 円錐（丸塔屋根）の描画：接線計算により0°〜90°まで連続変化し円柱とピタッと一致
function drawCone(baseSx, bottomCenterY, topCenterY, radiusRatio, colors) {
  const pitchRad = (cameraPitchDeg * Math.PI) / 180;
  const rx = tileW * radiusRatio * Math.SQRT1_2;
  const ry = rx * Math.max(0, Math.sin(pitchRad));

  if (rx <= 0.3) return;

  const apexY = topCenterY - blockH * 0.22;
  const h = bottomCenterY - apexY;

  // 高角度〜真上（頂点が底面楕円の内側に入る場合：h <= ry）
  if (h <= ry) {
    if (ry <= 0.2) return;

    ctx.fillStyle = colors.left;
    ctx.beginPath();
    ctx.ellipse(baseSx, bottomCenterY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = colors.right;
    ctx.beginPath();
    ctx.ellipse(baseSx, bottomCenterY, rx, ry, 0, -Math.PI * 0.5, Math.PI * 0.5, false);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(baseSx, bottomCenterY, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  // 真横（0°付近で ry がほぼ0）→ 純粋な三角形
  if (ry < 0.2) {
    ctx.fillStyle = colors.left;
    ctx.beginPath();
    ctx.moveTo(baseSx, apexY);
    ctx.lineTo(baseSx + rx, bottomCenterY);
    ctx.lineTo(baseSx - rx, bottomCenterY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = colors.right;
    ctx.beginPath();
    ctx.moveTo(baseSx, apexY);
    ctx.lineTo(baseSx + rx, bottomCenterY);
    ctx.lineTo(baseSx, bottomCenterY);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(baseSx, apexY);
    ctx.lineTo(baseSx + rx, bottomCenterY);
    ctx.lineTo(baseSx - rx, bottomCenterY);
    ctx.closePath();
    ctx.stroke();
    return;
  }

  // 斜め〜正面（h > ry）：頂点から底面楕円への接線角 α = asin(ry / h)
  const alpha = Math.asin(Math.min(1, ry / h));
  const rightTangent = -alpha;
  const leftTangent = Math.PI + alpha;

  ctx.fillStyle = colors.left;
  ctx.beginPath();
  ctx.moveTo(baseSx, apexY);
  ctx.ellipse(baseSx, bottomCenterY, rx, ry, 0, rightTangent, leftTangent, false);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = colors.right;
  ctx.beginPath();
  ctx.moveTo(baseSx, apexY);
  ctx.ellipse(baseSx, bottomCenterY, rx, ry, 0, rightTangent, Math.PI * 0.5, false);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(baseSx, apexY);
  ctx.ellipse(baseSx, bottomCenterY, rx, ry, 0, rightTangent, leftTangent, false);
  ctx.closePath();
  ctx.stroke();
}

function drawStud(cx, topY, colors) {
  const studRx = tileW * 0.22;
  const studRy = Math.max(0.2, tileH * 0.22);
  const studH = blockH * 0.24;

  if (studH > 0.3) {
    ctx.fillStyle = colors.right;
    ctx.beginPath();
    ctx.ellipse(cx, topY, studRx, studRy, 0, 0, Math.PI);
    ctx.lineTo(cx - studRx, topY - studH);
    ctx.ellipse(cx, topY - studH, studRx, studRy, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (tileH > 0.3) {
    ctx.fillStyle = colors.top;
    ctx.beginPath();
    ctx.ellipse(cx, topY - studH, studRx, studRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

const DELETE_HIGHLIGHT_COLORS = {
  top: '#ff6b6b',
  left: '#ee5253',
  right: '#c23616'
};

function drawBlockPart(item, occupiedBottoms = new Set()) {
  const { x, y, z, shape, dir, partIdx, spanLen, isGhost, isDeleteTarget } = item;
  const colors = isDeleteTarget
    ? DELETE_HIGHLIGHT_COLORS
    : (PALETTE[item.colorKey] || PALETTE.white);

  const base = gridToBaseScreen(x, z);
  const bottomCenterY = base.sy - (y * blockH);
  const hh = tileH / 2;

  const h = blockH * getBlockHeightUnits(shape);
  const topCenterY = bottomCenterY - h;

  ctx.save();
  if (isGhost) ctx.globalAlpha = 0.45;

  const effectiveTileW = tileW * zoom;
  ctx.lineWidth = (isDeleteTarget ? 2.2 : (effectiveTileW >= 12 ? 1.2 : 0.7)) / zoom;
  ctx.strokeStyle = isDeleteTarget ? '#ffffff' : 'rgba(0, 0, 0, 0.38)';

  if (shape === 'stairs') {
    // 3段ステップを描画
    drawSortedRotatedSubBoxes(base.sx, bottomCenterY, h, [
      [0.0,  0.0, 0.0, 0.36, 1.0, 0.34],
      [0.34, 0.0, 0.0, 0.68, 1.0, 0.67],
      [0.66, 0.0, 0.0, 1.0,  1.0, 1.0]
    ], dir, colors);

  } else if (shape === 'lantern') {
    // 明かりなし・灯籠（下台座・竿・火袋・笠・宝珠）を描画
    const lanternH = Math.max(h * 1.15, blockH * 1.15);

    drawSortedRotatedSubBoxes(base.sx, bottomCenterY, lanternH, [
      [0.26, 0.26, 0.0,  0.74, 0.74, 0.18], // 下台座
      [0.36, 0.36, 0.18, 0.64, 0.64, 0.50], // 竿（柱）
      [0.28, 0.28, 0.50, 0.72, 0.72, 0.72], // 火袋
      [0.18, 0.18, 0.72, 0.82, 0.82, 0.88], // 笠
      [0.40, 0.40, 0.88, 0.60, 0.60, 1.02]  // 宝珠
    ], dir, colors);

  } else if (shape === 'beam3' || shape === 'beam4' || shape === 'plate3' || shape === 'plate4') {
    drawLocalSubBox(base.sx, bottomCenterY, h, 0.0, 0.0, 0.0, 1.0, 1.0, 1.0, colors);

    const topYKeyNum = Math.round((y + getBlockHeightUnits(shape)) * 10);
    if (!occupiedBottoms.has(`${x},${z},${topYKeyNum}`) && effectiveTileW >= 10) {
      drawStud(base.sx, topCenterY, colors);
    }

  } else if (shape === 'arch') {
    const alongX = (dir % 2 === 0);
    const isPillar = (partIdx === 0 || partIdx === spanLen - 1);

    if (isPillar) {
      drawLocalSubBox(base.sx, bottomCenterY, h, 0.0, 0.0, 0.0, 1.0, 1.0, 1.0, colors);
    } else {
      if (alongX) {
        drawSortedRotatedSubBoxes(base.sx, bottomCenterY, h, [
          [0.0,  0.0, 0.48, 0.25, 1.0, 0.68],
          [0.75, 0.0, 0.48, 1.0,  1.0, 0.68]
        ], 0, colors);
      } else {
        drawSortedRotatedSubBoxes(base.sx, bottomCenterY, h, [
          [0.0, 0.0,  0.48, 1.0, 0.25, 0.68],
          [0.0, 0.75, 0.48, 1.0, 1.0,  0.68]
        ], 0, colors);
      }
      drawLocalSubBox(base.sx, bottomCenterY, h, 0.0, 0.0, 0.68, 1.0, 1.0, 1.0, colors);
    }

    const topYKeyNum = Math.round((y + getBlockHeightUnits(shape)) * 10);
    if (!occupiedBottoms.has(`${x},${z},${topYKeyNum}`) && effectiveTileW >= 10) {
      drawStud(base.sx, topCenterY, colors);
    }

  } else if (shape === 'fence') {
    drawLocalSubBox(base.sx, bottomCenterY, h, 0.0, 0.0, 0.0, 1.0, 1.0, 0.22, colors);

    drawSortedRotatedSubBoxes(base.sx, bottomCenterY, h, [
      [0.74, 0.08, 0.22, 0.94, 0.28, 0.76],
      [0.74, 0.72, 0.22, 0.94, 0.92, 0.76],
      [0.72, 0.0,  0.76, 0.96, 1.0,  0.96]
    ], dir, colors);

  } else if (shape === 'fenceCorner') {
    drawLocalSubBox(base.sx, bottomCenterY, h, 0.0, 0.0, 0.0, 1.0, 1.0, 0.22, colors);

    drawSortedRotatedSubBoxes(base.sx, bottomCenterY, h, [
      [0.72, 0.72, 0.22, 0.96, 0.96, 0.76],
      [0.74, 0.08, 0.22, 0.94, 0.28, 0.76],
      [0.08, 0.74, 0.22, 0.28, 0.94, 0.76],
      [0.72, 0.0,  0.76, 0.96, 0.96, 0.96],
      [0.0,  0.72, 0.76, 0.72, 0.96, 0.96]
    ], dir, colors);

  } else if (shape === 'shachihoko') {
    drawSortedRotatedSubBoxes(base.sx, bottomCenterY, h, [
      [0.25, 0.32, 0.0,  0.75, 0.68, 0.42],
      [0.18, 0.36, 0.42, 0.56, 0.64, 0.82],
      [0.10, 0.38, 0.82, 0.44, 0.62, 1.15]
    ], dir, colors);

  } else if (shape === 'trunk') {
    drawCylinder(base.sx, bottomCenterY, topCenterY, 0.22, colors, y === 0);

  } else if (shape === 'tower') {
    drawCylinder(base.sx, bottomCenterY, topCenterY, 0.46, colors, y === 0);

  } else if (shape === 'cone') {
    drawCone(base.sx, bottomCenterY, topCenterY, 0.46, colors);

  } else if (shape === 'leaf') {
    const tier1H = h * 0.48;
    const tier2H = h * 0.44;
    const tier3H = h * 0.38;

    drawMiniBox(base.sx, bottomCenterY, 1.04, tier1H, colors);
    const tier2BottomY = bottomCenterY - (tier1H * 0.78);
    drawMiniBox(base.sx, tier2BottomY, 0.76, tier2H, colors);
    const tier3BottomY = tier2BottomY - (tier2H * 0.78);
    drawMiniBox(base.sx, tier3BottomY, 0.46, tier3H, colors);

  } else if (shape === 'pyramid') {
    const b00 = projLocal(base.sx, bottomCenterY, h, 0, 0, 0);
    const b10 = projLocal(base.sx, bottomCenterY, h, 1, 0, 0);
    const b11 = projLocal(base.sx, bottomCenterY, h, 1, 1, 0);
    const b01 = projLocal(base.sx, bottomCenterY, h, 0, 1, 0);

    if (tileH > 0.3 && h <= 0.3) {
      fillPolygon([b00, b10, b11, b01], colors.top);
      ctx.beginPath();
      ctx.moveTo(b00.x, b00.y); ctx.lineTo(b11.x, b11.y);
      ctx.moveTo(b10.x, b10.y); ctx.lineTo(b01.x, b01.y);
      ctx.stroke();
    } else {
      const { sinY, cosY } = getYawBasis();
      const apex = { x: base.sx, y: topCenterY - (hh * 0.35) };
      const pyrFaces = [
        { pts: [apex, b11, b01], color: colors.left,  depth: cosY },
        { pts: [apex, b10, b11], color: colors.right, depth: sinY },
        { pts: [apex, b00, b10], color: colors.left,  depth: -cosY },
        { pts: [apex, b01, b00], color: colors.right, depth: -sinY }
      ];
      pyrFaces
        .filter(f => f.depth > -1e-4)
        .sort((a, b) => a.depth - b.depth)
        .forEach(f => fillPolygon(f.pts, f.color));
    }

} else if (shape === 'slope') {
    const heightUnits = getBlockHeightUnits(shape);
    const makeFace = createLocalFaceBuilder(base.sx, bottomCenterY, h, heightUnits, dir);

    const p00 = [0, 0, 1], p01 = [0, 1, 1];
    const p10 = [1, 0, 0], p11 = [1, 1, 0];
    const b00 = [0, 0, 0], b01 = [0, 1, 0];

    drawCulledFaces([
      makeFace([p00, p10, p11, p01], getRoofSlopeColor(1, 0, dir, colors)),
      makeFace([p00, p01, b01, b00], getVerticalFaceColor(-1, 0, dir, colors)),
      makeFace([p01, p11, b01],      getVerticalFaceColor(0, 1, dir, colors)),
      makeFace([p10, p00, b00],      getVerticalFaceColor(0, -1, dir, colors))
    ]);

  } else if (shape === 'eaveSlope') {
    // 軒出し屋根・庇付（本体部と軒張り出し部を分離し、表裏判定＋統一シェーディングで描画）
    const heightUnits = getBlockHeightUnits(shape);
    const makeFace = createLocalFaceBuilder(base.sx, bottomCenterY, h, heightUnits, dir);
    const { sinY, cosY } = getYawBasis();
    const [ux, uz] = rotDir(1, 0, dir);
    const eaveFacing = ux * sinY + uz * cosY;

    const p00 = [0.0,  0.0, 1.0],  p01 = [0.0,  1.0, 1.0];
    const m0  = [1.0,  0.0, 0.34], m1  = [1.0,  1.0, 0.34];
    const mb0 = [1.0,  0.0, 0.24], mb1 = [1.0,  1.0, 0.24];
    const e0  = [1.48, 0.0, 0.08], e1  = [1.48, 1.0, 0.08];
    const eb0 = [1.48, 0.0, 0.0],  eb1 = [1.48, 1.0, 0.0];
    const b00 = [0.0,  0.0, 0.0],  b01 = [0.0,  1.0, 0.0];
    const b10 = [1.0,  0.0, 0.0],  b11 = [1.0,  1.0, 0.0];

    const roofColor  = getRoofSlopeColor(1, 0, dir, colors);
    const frontColor = getVerticalFaceColor(1, 0, dir, colors);
    const backColor  = getVerticalFaceColor(-1, 0, dir, colors);
    const side1Color = getVerticalFaceColor(0, 1, dir, colors);
    const side2Color = getVerticalFaceColor(0, -1, dir, colors);

    const bodyFaces = [
      makeFace([p00, m0, m1, p01],     roofColor),
      makeFace([p00, p01, b01, b00],   backColor),
      makeFace([mb1, mb0, b10, b11],   frontColor),
      makeFace([p01, m1, b11, b01],    side1Color),
      makeFace([m0, p00, b00, b10],    side2Color)
    ];

    const eaveFaces = [
      makeFace([m0, e0, e1, m1],       roofColor),
      makeFace([mb0, mb1, eb1, eb0],   colors.right), // 軒裏（影）
      makeFace([e1, e0, eb0, eb1],     frontColor),
      makeFace([m1, e1, eb1, mb1],     side1Color),
      makeFace([e0, m0, mb0, eb0],     side2Color)
    ];

    if (eaveFacing >= 0) {
      drawCulledFaces(bodyFaces);
      drawCulledFaces(eaveFaces);
    } else {
      drawCulledFaces(eaveFaces);
      drawCulledFaces(bodyFaces);
    }

  } else if (shape === 'eaveCorner') {
    // 軒出し出隅・庇角（隣の eaveSlope と稜線・色合いが完全に一致）
    const heightUnits = getBlockHeightUnits(shape);
    const makeFace = createLocalFaceBuilder(base.sx, bottomCenterY, h, heightUnits, dir);

    const apex = [0.0,  0.0,  1.0];
    const m10  = [1.0,  0.0,  0.34], m11  = [1.0,  1.0,  0.34], m01  = [0.0,  1.0,  0.34];
    const mb10 = [1.0,  0.0,  0.24], mb11 = [1.0,  1.0,  0.24], mb01 = [0.0,  1.0,  0.24];
    const e10  = [1.48, 0.0,  0.08], e11  = [1.48, 1.48, 0.08], e01  = [0.0,  1.48, 0.08];
    const eb10 = [1.48, 0.0,  0.0],  eb11 = [1.48, 1.48, 0.0],  eb01 = [0.0,  1.48, 0.0];
    const b00  = [0.0,  0.0,  0.0],  b10  = [1.0,  0.0,  0.0],  b11  = [1.0,  1.0,  0.0], b01 = [0.0, 1.0, 0.0];

    const roofUColor  = getRoofSlopeColor(1, 0, dir, colors);
    const roofVColor  = getRoofSlopeColor(0, 1, dir, colors);
    const faceUColor  = getVerticalFaceColor(1, 0, dir, colors);
    const faceVColor  = getVerticalFaceColor(0, 1, dir, colors);
    const backUColor  = getVerticalFaceColor(-1, 0, dir, colors);
    const backVColor  = getVerticalFaceColor(0, -1, dir, colors);

    drawCulledFaces([
      // 屋根斜面（+v 側 / +u 側）
      makeFace([apex, m11, m01],       roofVColor),
      makeFace([apex, m10, m11],       roofUColor),
      makeFace([m01, m11, e11, e01],   roofVColor),
      makeFace([m10, e10, e11, m11],   roofUColor),
      // 軒先の鼻隠し
      makeFace([e01, e11, eb11, eb01], faceVColor),
      makeFace([e11, e10, eb10, eb11], faceUColor),
      // 軒裏（影）
      makeFace([mb01, eb01, eb11, mb11], colors.right),
      makeFace([mb10, mb11, eb11, eb10], colors.right),
      // 軒の切断面・裏壁・軒下壁
      makeFace([e10, m10, mb10, eb10], backVColor),
      makeFace([m01, e01, eb01, mb01], backUColor),
      makeFace([m10, apex, b00, b10],  backVColor),
      makeFace([apex, m01, b01, b00],  backUColor),
      makeFace([mb11, mb10, b10, b11], faceUColor),
      makeFace([mb01, mb11, b11, b01], faceVColor)
    ]);

  } else if (shape === 'hisashi') {
    // 霧除け庇・下屋（壁本体と庇をカメラ向きに応じて前後分離して描画）
    const wallColors = (item.colorKey === 'white' || item.colorKey === 'sandstone')
      ? colors
      : PALETTE.white;

    const heightUnits = getBlockHeightUnits(shape);
    const makeFace = createLocalFaceBuilder(base.sx, bottomCenterY, h, heightUnits, dir);
    const { sinY, cosY } = getYawBasis();
    const [ux, uz] = rotDir(1, 0, dir);
    const eaveFacing = ux * sinY + uz * cosY;

    const r0  = [1.0,  0.0, 1.0],  r1  = [1.0,  1.0, 1.0];
    const rb0 = [1.0,  0.0, 0.55], rb1 = [1.0,  1.0, 0.55];
    const f0  = [1.55, 0.0, 0.35], f1  = [1.55, 1.0, 0.35];
    const fb0 = [1.55, 0.0, 0.12], fb1 = [1.55, 1.0, 0.12];

    const eaveFaces = [
      makeFace([r0, f0, f1, r1],       getRoofSlopeColor(1, 0, dir, colors)),
      makeFace([rb0, rb1, fb1, fb0],   colors.right), // 軒裏（影）
      makeFace([f1, f0, fb0, fb1],     getVerticalFaceColor(1, 0, dir, colors)),
      makeFace([r1, f1, fb1, rb1],     getVerticalFaceColor(0, 1, dir, colors)),
      makeFace([f0, r0, rb0, fb0],     getVerticalFaceColor(0, -1, dir, colors))
    ];

    if (eaveFacing >= 0) {
      drawLocalSubBox(base.sx, bottomCenterY, h, 0.0, 0.0, 0.0, 1.0, 1.0, 1.0, wallColors);
      drawCulledFaces(eaveFaces);
    } else {
      drawCulledFaces(eaveFaces);
      drawLocalSubBox(base.sx, bottomCenterY, h, 0.0, 0.0, 0.0, 1.0, 1.0, 1.0, wallColors);
    }

  } else if (shape === 'corner') {
    const { sinY, cosY } = getYawBasis();
    const rotPt = (u, v, w) => {
      const [ru, rv] = rotUV(u, v, dir);
      return projLocal(base.sx, bottomCenterY, h, ru, rv, w);
    };
    const apex = rotPt(0, 0, 1);
    const b00  = rotPt(0, 0, 0);
    const b10  = rotPt(1, 0, 0);
    const b11  = rotPt(1, 1, 0);
    const b01  = rotPt(0, 1, 0);

    const calcDepth = (u, v) => {
      const [ru, rv] = rotUV(u, v, dir);
      return (ru - 0.5) * sinY + (rv - 0.5) * cosY;
    };

    const cornerFaces = [
      { pts: [apex, b01, b11], color: colors.top,   depth: calcDepth(0.5, 1.0) + 0.1 },
      { pts: [apex, b11, b10], color: colors.right, depth: calcDepth(1.0, 0.5) + 0.1 }
    ];
    if (h > 0.3) {
      const dBackZ = calcDepth(0.5, 0.0);
      const dBackX = calcDepth(0.0, 0.5);
      if (dBackZ > -1e-4) cornerFaces.push({ pts: [apex, b10, b00], color: colors.left,  depth: dBackZ });
      if (dBackX > -1e-4) cornerFaces.push({ pts: [apex, b00, b01], color: colors.right, depth: dBackX });
    }

    cornerFaces
      .sort((a, b) => a.depth - b.depth)
      .forEach(f => fillPolygon(f.pts, f.color));

  } else if (shape === 'battlement') {
    drawLocalSubBox(base.sx, bottomCenterY, h, 0.0, 0.0, 0.0, 1.0, 1.0, 0.55, colors);

    drawSortedRotatedSubBoxes(base.sx, bottomCenterY, h, [
      [0.56, 0.06, 0.55, 1.0, 0.42, 1.0],
      [0.56, 0.58, 0.55, 1.0, 0.94, 1.0]
    ], dir, colors);

  } else if (shape === 'battlementCorner') {
    drawLocalSubBox(base.sx, bottomCenterY, h, 0.0, 0.0, 0.0, 1.0, 1.0, 0.55, colors);

    drawSortedRotatedSubBoxes(base.sx, bottomCenterY, h, [
      [0.56, 0.56, 0.55, 1.0, 1.0,  1.0],
      [0.56, 0.06, 0.55, 1.0, 0.42, 1.0],
      [0.06, 0.56, 0.55, 0.42, 1.0, 1.0]
    ], dir, colors);

  } else {
    drawLocalSubBox(base.sx, bottomCenterY, h, 0.0, 0.0, 0.0, 1.0, 1.0, 1.0, colors);

    const topYKey = `${x},${z},${Math.round((y + getBlockHeightUnits(shape)) * 10)}`;
    const hasBlockAbove = occupiedBottoms.has(topYKey);

    if (!hasBlockAbove && (shape === 'cube' || shape === 'tile') && effectiveTileW >= 10) {
      drawStud(base.sx, topCenterY, colors);
    }
  }

  ctx.restore();
}

// ============================================================================
// 屋根・庇パーツ用 共通シェーディング＆表裏カリングヘルパー
// ============================================================================
function rotDir(dx, dz, dir) {
  switch (dir % 4) {
    case 1: return [dz, -dx];
    case 2: return [-dx, -dz];
    case 3: return [-dz, dx];
    default: return [dx, dz];
  }
}

function polySignedArea2(pts) {
  let area2 = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area2 += a.x * b.y - b.x * a.y;
  }
  return area2;
}

// 既存ブロック（±z面=left, ±x面=right）と同じワールド軸基準に統一
function getRoofSlopeColor(localNx, localNz, dir, colors) {
  const [wx, wz] = rotDir(localNx, localNz, dir);
  return Math.abs(wz) >= Math.abs(wx) ? colors.top : colors.left;
}

function getVerticalFaceColor(localNx, localNz, dir, colors) {
  const [wx, wz] = rotDir(localNx, localNz, dir);
  return Math.abs(wz) >= Math.abs(wx) ? colors.left : colors.right;
}

function createLocalFaceBuilder(baseSx, bottomCenterY, h, heightUnits, dir) {
  const { sinY, cosY } = getYawBasis();
  const pitchRad = cameraPitchDeg * Math.PI / 180;
  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);

  return function makeFace(localPts, color) {
    let sumU = 0;
    let sumV = 0;
    let sumW = 0;
    const pts = localPts.map(([u, v, w]) => {
      sumU += u;
      sumV += v;
      sumW += w;
      const [ru, rv] = rotUV(u, v, dir);
      return projLocal(baseSx, bottomCenterY, h, ru, rv, w);
    });

    const n = localPts.length;
    const [avgRu, avgRv] = rotUV(sumU / n, sumV / n, dir);
    const avgW = sumW / n;
    const depth =
      (avgRu - 0.5) * sinY * cosP +
      (avgRv - 0.5) * cosY * cosP +
      (avgW * heightUnits) * sinP;

    return { pts, color, depth };
  };
}

function drawCulledFaces(faces) {
  faces
    .filter(f => polySignedArea2(f.pts) > 0.05)
    .sort((a, b) => a.depth - b.depth)
    .forEach(f => fillPolygon(f.pts, f.color));
}

// ============================================================================
// フレーム描画メイン処理（奥→手前の画家アルゴリズムで前後関係を解決）
// ============================================================================
function render() {
  ctx.clearRect(0, 0, canvasLogicalW, canvasLogicalH);

  ctx.save();
  ctx.translate(panX, panY);
  ctx.scale(zoom, zoom);

  drawBaseGrid();

  const deleteTargetIdx = (!isPanning && !isTilting && touchMode === 'none' && isDeleteMode && hoverCell)
    ? findTopBlockIndexAt(hoverCell)
    : -1;

  const renderParts = [];

  const pushBlockParts = (b, isGhost, isDeleteTarget = false) => {
    const shape = b.shape || 'cube';
    const dir = b.dir || 0;
    const cells = getBlockCells(b.x, b.z, shape, dir);
    cells.forEach((c, idx) => {
      renderParts.push({
        x: c.x,
        y: b.y,
        z: c.z,
        colorKey: b.colorKey,
        shape: shape,
        dir: dir,
        partIdx: idx,
        spanLen: cells.length,
        isGhost: isGhost,
        isDeleteTarget: isDeleteTarget
      });
    });
  };

  blocks.forEach((b, idx) => {
    pushBlockParts(b, false, idx === deleteTargetIdx);
  });

  const activeShape = draggingShape || selectedShape;
  if (!isPanning && !isTilting && touchMode === 'none' && !isDeleteMode && hoverCell && selectedColor && activeShape) {
    const nextY = getStackHeight(hoverCell.x, hoverCell.z, activeShape, selectedDir);
    pushBlockParts({
      x: hoverCell.x,
      y: nextY,
      z: hoverCell.z,
      colorKey: selectedColor,
      shape: activeShape,
      dir: selectedDir
    }, true, false);
  }

  // 庇パーツの張り出し方向に応じたわずかな奥行き補正を計算（負値にして真下の壁に負けないよう下限0）
  const getEaveDepthBias = (shape, dir) => {
    if (shape === 'eaveSlope' || shape === 'hisashi') {
      const [dx, dz] = [
        [0.22, 0],
        [0, -0.22],
        [-0.22, 0],
        [0, 0.22]
      ][dir % 4];
      return Math.max(0, dx * sinY + dz * cosY);
    }
    if (shape === 'eaveCorner') {
      const [dx, dz] = [
        [0.22, 0.22],
        [0.22, -0.22],
        [-0.22, -0.22],
        [-0.22, 0.22]
      ][dir % 4];
      return Math.max(0, dx * sinY + dz * cosY);
    }
    return shape === 'lantern' ? 0.02 : 0;
  };

  const { sinY, cosY } = getYawBasis();
  renderParts.sort((a, b) => {
    const depthA = a.x * sinY + a.z * cosY + getEaveDepthBias(a.shape, a.dir);
    const depthB = b.x * sinY + b.z * cosY + getEaveDepthBias(b.shape, b.dir);
    if (Math.abs(depthA - depthB) > 1e-5) return depthA - depthB;
    if (a.y !== b.y) return a.y - b.y;
    return (a.isGhost ? 1 : 0) - (b.isGhost ? 1 : 0);
  });

  const occupiedBottoms = new Set();
  for (const b of blocks) {
    const bCells = getBlockCells(b.x, b.z, b.shape || 'cube', b.dir || 0);
    const yKey = Math.round(b.y * 10);
    for (const c of bCells) {
      occupiedBottoms.add(`${c.x},${c.z},${yKey}`);
    }
  }

  for (const part of renderParts) {
    drawBlockPart(part, occupiedBottoms);
  }

  ctx.restore();
}

// ============================================================================
// 4. 建築プリセット生成（日本城）
// ============================================================================
function buildJapaneseCastleBlocks() {
  const list = [];
  const add = (x, y, z, colorKey, shape = 'cube', dir = 0) => {
    list.push({ x, y, z, colorKey, shape, dir });
  };

  const addRoofRing = (y, xMin, xMax, zMin, zMax, colorKey = 'dark') => {
    const rx0 = xMin - 1;
    const rx1 = xMax + 1;
    const rz0 = zMin - 1;
    const rz1 = zMax + 1;

    for (let x = xMin; x <= xMax; x++) {
      add(x, y, rz1, colorKey, 'slope', 3);
      add(x, y, rz0, colorKey, 'slope', 1);
    }
    for (let z = zMin; z <= zMax; z++) {
      add(rx1, y, z, colorKey, 'slope', 0);
      add(rx0, y, z, colorKey, 'slope', 2);
    }
    add(rx1, y, rz1, colorKey, 'corner', 0);
    add(rx1, y, rz0, colorKey, 'corner', 1);
    add(rx0, y, rz0, colorKey, 'corner', 2);
    add(rx0, y, rz1, colorKey, 'corner', 3);
  };

  for (let x = 0; x < 22; x++) {
    for (let z = 0; z < 22; z++) {
      const isOuterGrass = (x === 0 || x === 21 || z === 0 || z === 21);
      const isMoat = (x === 1 || x === 2 || x === 19 || x === 20 || z === 1 || z === 2 || z === 19 || z === 20);
      if (isOuterGrass) {
        add(x, 0, z, 'green', 'cube');
      } else if (isMoat) {
        add(x, 0, z, 'water', 'tile');
      }
    }
  }

  for (let x = 3; x <= 18; x++) {
    for (let z = 3; z <= 18; z++) {
      const stone1 = (x + z) % 3 === 0 ? 'mossStone' : 'gray';
      const stone2 = (x + z + 1) % 3 === 0 ? 'mossStone' : 'gray';
      add(x, 0, z, stone1, 'cube');
      add(x, 1, z, stone2, 'cube');
    }
  }
  for (let x = 4; x <= 17; x++) {
    for (let z = 4; z <= 17; z++) {
      const stone = (x * 2 + z) % 3 === 0 ? 'mossStone' : 'gray';
      add(x, 2, z, stone, 'cube');
    }
  }

  add(18, 2, 18, 'white', 'battlementCorner', 0);
  add(3,  2, 18, 'white', 'battlementCorner', 3);
  add(3,  2, 3,  'white', 'battlementCorner', 2);
  add(18, 2, 3,  'white', 'battlementCorner', 1);
  for (let i = 4; i <= 17; i++) {
    if (i < 9 || i > 11) {
      add(i, 2, 18, 'white', 'battlement', 3);
    }
    add(18, 2, i, 'white', 'battlement', 0);
    add(i, 2, 3, 'white', 'battlement', 1);
    add(3, 2, i, 'white', 'battlement', 2);
  }

  for (let x = 5; x <= 15; x++) {
    for (let z = 5; z <= 15; z++) {
      const stone = (x + z) % 2 === 0 ? 'gray' : 'mossStone';
      add(x, 3, z, stone, 'cube');
    }
  }
  add(15, 4, 15, 'darkWood', 'fenceCorner', 0);
  add(5,  4, 15, 'darkWood', 'fenceCorner', 3);
  add(5,  4, 5,  'darkWood', 'fenceCorner', 2);
  add(15, 4, 5,  'darkWood', 'fenceCorner', 1);
  for (let i = 6; i <= 14; i++) {
    add(15, 4, i, 'darkWood', 'fence', 0);
    add(5,  4, i, 'darkWood', 'fence', 2);
    if (i < 9 || i > 11) {
      add(i, 4, 15, 'darkWood', 'fence', 3);
    }
    add(i, 4, 5, 'darkWood', 'fence', 1);
  }

  for (let x = 8; x <= 12; x++) {
    for (let z = 8; z <= 12; z++) {
      add(x, 4, z, 'white', 'cube');
    }
  }
  addRoofRing(4, 8, 12, 8, 12, 'dark');

  for (let x = 8; x <= 12; x++) {
    for (let z = 8; z <= 12; z++) {
      const wall = (x === 8 || x === 12 || z === 8 || z === 12) ? 'white' : 'charcoal';
      add(x, 5, z, wall, 'cube');
    }
  }

  for (let x = 9; x <= 11; x++) {
    for (let z = 9; z <= 11; z++) {
      add(x, 6, z, 'white', 'cube');
    }
  }
  addRoofRing(6, 9, 11, 9, 11, 'dark');

  for (let x = 9; x <= 11; x++) {
    for (let z = 9; z <= 11; z++) {
      const wall = (x === 9 || x === 11 || z === 9 || z === 11) ? 'white' : 'charcoal';
      add(x, 7, z, wall, 'cube');
    }
  }

  addRoofRing(8, 9, 11, 9, 11, 'dark');
  for (let x = 9; x <= 11; x++) {
    for (let z = 9; z <= 11; z++) {
      add(x, 8, z, 'white', 'cube');
      const wall = (x === 9 || x === 11 || z === 9 || z === 11) ? 'white' : 'charcoal';
      add(x, 9, z, wall, 'cube');
    }
  }

  for (let z = 9; z <= 11; z++) {
    add(11, 10, z, 'dark', 'slope', 0);
    add(9,  10, z, 'dark', 'slope', 2);
    add(10, 10, z, 'dark', 'tile', 0);
  }
  add(10, 10.5, 11, 'gold', 'shachihoko', 1);
  add(10, 10.5, 9,  'gold', 'shachihoko', 3);

  for (let z = 19; z <= 21; z++) {
    add(10, 1, z, 'red', 'arch', 0);
  }

  add(9,  2, 21, 'gray', 'lantern', 0);
  add(11, 2, 21, 'gray', 'lantern', 0);

  const gardenTrees = [
    { x: 4,  z: 16, y: 3, leaf: 'sakura' },
    { x: 16, z: 4,  y: 3, leaf: 'sakura' },
    { x: 16, z: 16, y: 3, leaf: 'forest' },
    { x: 4,  z: 4,  y: 3, leaf: 'forest' },
    { x: 0,  z: 15, y: 1, leaf: 'sakura' },
    { x: 0,  z: 6,  y: 1, leaf: 'forest' },
    { x: 15, z: 21, y: 1, leaf: 'sakura' },
    { x: 6,  z: 21, y: 1, leaf: 'forest' }
  ];
  gardenTrees.forEach(t => {
    add(t.x, t.y,     t.z, 'darkWood', 'trunk');
    add(t.x, t.y + 1, t.z, 'darkWood', 'trunk');
    add(t.x, t.y + 2, t.z, t.leaf, 'leaf');
  });

  return list;
}

// ============================================================================
// 4. 建築プリセット生成（西洋城）
// ============================================================================
function buildWesternCastleBlocks() {
  const list = [];
  const add = (x, y, z, colorKey, shape = 'cube', dir = 0) => {
    list.push({ x, y, z, colorKey, shape, dir });
  };

  for (let x = 3; x <= 12; x++) {
    for (let z = 3; z <= 12; z++) {
      const isPond = (x >= 9 && x <= 10 && z >= 9 && z <= 10);
      if (isPond) {
        add(x, 0, z, 'water', 'tile');
      } else {
        add(x, 0, z, (x + z) % 2 === 0 ? 'gray' : 'sandstone', 'tile');
      }
    }
  }

  for (let i = 3; i <= 12; i++) {
    if (i > 3 && i < 12) {
      add(i, 0.5, 3, 'sandstone', 'cube');
      add(i, 1.5, 3, 'sandstone', 'battlement', 1);

      add(3, 0.5, i, 'sandstone', 'cube');
      add(3, 1.5, i, 'sandstone', 'battlement', 2);

      if (i === 6 || i === 7 || i === 8) {
        if (i === 7) {
          add(12, 0.5, 7, 'darkWood', 'arch', 1);
        }
        add(12, 1.5, i, 'sandstone', 'battlement', 0);
      } else {
        add(12, 0.5, i, 'sandstone', 'cube');
        add(12, 1.5, i, 'sandstone', 'battlement', 0);
      }

      add(i, 0.5, 12, 'sandstone', 'cube');
      add(i, 1.5, 12, 'sandstone', 'battlement', 3);
    }
  }

  const corners = [
    { x: 3, z: 3 },
    { x: 12, z: 3 },
    { x: 3, z: 12 },
    { x: 12, z: 12 }
  ];
  corners.forEach(c => {
    add(c.x, 0.5, c.z, 'sandstone', 'tower');
    add(c.x, 1.5, c.z, 'sandstone', 'tower');
    add(c.x, 2.5, c.z, 'sandstone', 'tower');
    add(c.x, 3.5, c.z, 'patina', 'cone');
  });

  for (let x = 5; x <= 7; x++) {
    for (let z = 5; z <= 7; z++) {
      add(x, 0.5, z, 'brick', 'cube');
      add(x, 1.5, z, 'brick', 'cube');
      add(x, 2.5, z, 'sandstone', 'cube');
    }
  }
  add(7, 3.5, 7, 'sandstone', 'battlementCorner', 0);
  add(5, 3.5, 7, 'sandstone', 'battlementCorner', 3);
  add(5, 3.5, 5, 'sandstone', 'battlementCorner', 2);
  add(7, 3.5, 5, 'sandstone', 'battlementCorner', 1);
  add(7, 3.5, 6, 'sandstone', 'battlement', 0);
  add(6, 3.5, 7, 'sandstone', 'battlement', 3);
  add(5, 3.5, 6, 'sandstone', 'battlement', 2);
  add(6, 3.5, 5, 'sandstone', 'battlement', 1);

  add(6, 3.5, 6, 'white', 'tower');
  add(6, 4.5, 6, 'navy', 'cone');

  add(14, 0, 5, 'darkWood', 'trunk');
  add(14, 1, 5, 'green', 'leaf');
  add(14, 0, 9, 'darkWood', 'trunk');
  add(14, 1, 9, 'green', 'leaf');

  return list;
}

// ============================================================================
// 4. 建築プリセット生成（日本家屋）
// ============================================================================
// 日本家屋サンプルプリセット（深い軒の入母屋風大屋根・1階霧除け庇・濡れ縁・日本庭園）
function buildJapaneseHouseBlocks() {
  const list = [];
  const add = (x, y, z, colorKey, shape = 'cube', dir = 0) => {
    list.push({ x, y, z, colorKey, shape, dir });
  };

  // 1. 庭園の芝生・池・飛び石アプローチ（y = 0）
  for (let x = 0; x < 18; x++) {
    for (let z = 0; z < 18; z++) {
      const isPond = (x >= 12 && x <= 14 && z >= 12 && z <= 14);
      const isPath = (x === 8 && z >= 12 && z <= 16) || (x === 9 && z === 14) || (x === 7 && z === 15);
      if (isPond) {
        add(x, 0, z, 'water', 'tile');
      } else if (isPath) {
        add(x, 0, z, 'gray', 'tile');
      } else {
        add(x, 0, z, 'green', 'tile');
      }
    }
  }

  // 池の周りの庭石
  add(11, 0.5, 13, 'mossStone', 'tile');
  add(13, 0.5, 11, 'gray', 'tile');

  // 2. 母屋の基礎（石垣 x: 4..12, z: 4..10）と手前の濡れ縁・縁側（z = 11）
  for (let x = 4; x <= 12; x++) {
    for (let z = 4; z <= 10; z++) {
      add(x, 0.5, z, 'gray', 'cube');
    }
  }
  // 濡れ縁（縁側）
  for (let x = 5; x <= 11; x++) {
    add(x, 0.5, 11, 'wood', 'tile');
  }
  // 玄関の踏み石
  add(8, 0.5, 12, 'gray', 'tile');

  // 3. 1階部分（y = 1.5：白漆喰壁＋四隅と入口の古木柱）
  for (let x = 4; x <= 12; x++) {
    for (let z = 4; z <= 10; z++) {
      const isCornerPillar = (x === 4 || x === 12) && (z === 4 || z === 10);
      const isEntrance = (z === 10 && x === 8);
      if (isCornerPillar) {
        add(x, 1.5, z, 'darkWood', 'cube');
      } else if (isEntrance) {
        add(x, 1.5, z, 'wood', 'cube');
      } else {
        add(x, 1.5, z, 'white', 'cube');
      }
    }
  }

  // 1階と2階の間の「霧除け庇・下屋（hisashi）」（y = 2.5, 高さ0.5段）
  // 2階よりひとまわり広い外周に配置して、1階の外周へ小庇を張り出す
  for (let x = 4; x <= 12; x++) {
    add(x, 2.5, 10, 'dark', 'hisashi', 3); // 手前側へ庇出し
    add(x, 2.5, 4,  'dark', 'hisashi', 1); // 奥側へ庇出し
  }
  for (let z = 5; z <= 9; z++) {
    add(12, 2.5, z, 'dark', 'hisashi', 0); // 右側へ庇出し
    add(4,  2.5, z, 'dark', 'hisashi', 2); // 左側へ庇出し
  }

  // 4. 2階部分（x: 5..11, z: 5..9, y = 3.0）
  for (let x = 5; x <= 11; x++) {
    for (let z = 5; z <= 9; z++) {
      const isPillar = (x === 5 || x === 11) && (z === 5 || z === 9);
      add(x, 3.0, z, isPillar ? 'darkWood' : 'white', 'cube');
    }
  }

  // 5. 大屋根（軒出し屋根 eaveSlope ＋ 軒出し出隅 eaveCorner を2階壁の上に直置き）
  // 仮ブロックを使わず、壁外周（x: 5..11, z: 5..9）から深い軒が外へ張り出す
  for (let x = 6; x <= 10; x++) {
    add(x, 4.0, 9, 'dark', 'eaveSlope', 3);
    add(x, 4.0, 5, 'dark', 'eaveSlope', 1);
  }
  for (let z = 6; z <= 8; z++) {
    add(11, 4.0, z, 'dark', 'eaveSlope', 0);
    add(5,  4.0, z, 'dark', 'eaveSlope', 2);
  }
  // 四隅の軒出し出隅コーナー
  add(11, 4.0, 9, 'dark', 'eaveCorner', 0);
  add(11, 4.0, 5, 'dark', 'eaveCorner', 1);
  add(5,  4.0, 5, 'dark', 'eaveCorner', 2);
  add(5,  4.0, 9, 'dark', 'eaveCorner', 3);

  // 2階屋根の棟（むね：x: 6..10, z: 6..8, y = 5.0）
  for (let x = 7; x <= 9; x++) {
    add(x, 5.0, 8, 'dark', 'slope', 3);
    add(x, 5.0, 6, 'dark', 'slope', 1);
    add(x, 5.0, 7, 'dark', 'tile', 0);
  }
  add(10, 5.0, 7, 'dark', 'slope', 0);
  add(6,  5.0, 7, 'dark', 'slope', 2);
  add(10, 5.0, 8, 'dark', 'corner', 0);
  add(10, 5.0, 6, 'dark', 'corner', 1);
  add(6,  5.0, 6, 'dark', 'corner', 2);
  add(6,  5.0, 8, 'dark', 'corner', 3);

  // 6. 庭園の灯籠・桜・松
  add(7, 0.5, 13, 'gray', 'lantern', 0);

  const trees = [
    { x: 2,  z: 13, leaf: 'sakura' },
    { x: 15, z: 6,  leaf: 'sakura' },
    { x: 2,  z: 3,  leaf: 'forest' },
    { x: 15, z: 15, leaf: 'forest' }
  ];
  trees.forEach(t => {
    add(t.x, 0.5, t.z, 'darkWood', 'trunk');
    add(t.x, 1.5, t.z, 'darkWood', 'trunk');
    add(t.x, 2.5, t.z, t.leaf, 'leaf');
  });

  return list;
}

// ============================================================================
// 4. 建築プリセット生成（神社）
// ============================================================================
// 一の鳥居・二の鳥居・手水舎・石灯籠・拝殿（賽銭箱/高欄）・本殿・太鼓橋・お稲荷さん
function buildShrineBlocks() {
  const list = [];
  const add = (x, y, z, colorKey, shape = 'cube', dir = 0) => {
    list.push({ x, y, z, colorKey, shape, dir });
  };

  // 1. 境内の地面（鎮守の森の苔芝・玉砂利広場・石畳参道・神池）
  for (let x = 0; x < 22; x++) {
    for (let z = 0; z < 22; z++) {
      const isStream = (x >= 16 && x <= 18 && z >= 12 && z <= 19);
      const isMainPath = (x >= 9 && x <= 11 && z >= 12 && z <= 21);
      const isBridgeApproach = (z === 16 && (x === 15 || x === 19));
      const isInariPath = (x === 2 && z >= 7 && z <= 11);
      const isGravel = (x >= 4 && x <= 14 && z >= 2 && z <= 15);

      if (isStream) {
        add(x, 0, z, 'water', 'tile');
      } else if (isMainPath || isBridgeApproach || isInariPath) {
        add(x, 0, z, 'gray', 'tile');
      } else if (isGravel) {
        add(x, 0, z, 'white', 'tile');
      } else {
        add(x, 0, z, (x + z) % 3 === 0 ? 'green' : 'forest', 'tile');
      }
    }
  }

  // 東側の神池に架かる朱塗りの太鼓橋
  add(17, 0.5, 16, 'red', 'plate3', 0);
  [16, 17, 18].forEach(x => {
    add(x, 1.0, 16, 'red', 'fence', 1);
  });

  // 2. 明神鳥居ヘルパー（朱色の丸柱 tower ＋ 貫 arch ＋ 焼杉ブラックの笠木 plate3）
  const addTorii = (cx, cz) => {
    add(cx - 1, 0.5, cz, 'red', 'tower');
    add(cx + 1, 0.5, cz, 'red', 'tower');
    add(cx - 1, 1.5, cz, 'red', 'tower');
    add(cx + 1, 1.5, cz, 'red', 'tower');
    add(cx,     2.5, cz, 'red', 'arch', 0);
    add(cx,     3.5, cz, 'charcoal', 'plate3', 0);
  };

  // 一の鳥居（手前入り口）と二の鳥居（拝殿前）
  addTorii(10, 20);
  addTorii(10, 14);

  // 参道両脇の石灯籠
  [20, 17, 13].forEach(z => {
    add(8,  0.5, z, 'gray', 'lantern', 0);
    add(12, 0.5, z, 'gray', 'lantern', 0);
  });

  // 3. 手水舎（参道左手 x: 5..7, z: 16..18）
  for (let x = 5; x <= 7; x++) {
    for (let z = 16; z <= 18; z++) {
      const isBasin = (x === 6 && z === 17);
      add(x, 0.5, z, isBasin ? 'water' : 'gray', 'tile');
    }
  }
  // 四隅の朱柱
  [5, 7].forEach(x => {
    [16, 18].forEach(z => {
      add(x, 1.0, z, 'red', 'trunk');
    });
  });
  // 青銅・緑青（patina）の寄棟屋根＋頂上の宝珠
  add(7, 2.0, 18, 'patina', 'eaveCorner', 0);
  add(7, 2.0, 16, 'patina', 'eaveCorner', 1);
  add(5, 2.0, 16, 'patina', 'eaveCorner', 2);
  add(5, 2.0, 18, 'patina', 'eaveCorner', 3);
  add(6, 2.0, 18, 'patina', 'eaveSlope', 3);
  add(6, 2.0, 16, 'patina', 'eaveSlope', 1);
  add(7, 2.0, 17, 'patina', 'eaveSlope', 0);
  add(5, 2.0, 17, 'patina', 'eaveSlope', 2);
  add(6, 2.0, 17, 'patina', 'cube');
  add(6, 3.0, 17, 'gold',   'pyramid');

  // 4. 社殿の石垣基壇（x: 5..15, z: 3..11, 天面 y = 1.5）＆正面石段
  for (let x = 5; x <= 15; x++) {
    for (let z = 3; z <= 11; z++) {
      add(x, 0.5, z, (x + z) % 3 === 0 ? 'mossStone' : 'gray', 'cube');
    }
  }
  for (let x = 9; x <= 11; x++) {
    add(x, 0.5, 12, 'gray', 'stairs', 1);
  }

  // 基壇外周の朱塗り高欄（正面石段前 x: 9..11 は開放）
  add(15, 1.5, 11, 'red', 'fenceCorner', 0);
  add(15, 1.5, 3,  'red', 'fenceCorner', 1);
  add(5,  1.5, 3,  'red', 'fenceCorner', 2);
  add(5,  1.5, 11, 'red', 'fenceCorner', 3);
  for (let x = 6; x <= 14; x++) {
    if (x < 9 || x > 11) {
      add(x, 1.5, 11, 'red', 'fence', 3);
    }
    add(x, 1.5, 3, 'red', 'fence', 1);
  }
  for (let z = 4; z <= 10; z++) {
    add(15, 1.5, z, 'red', 'fence', 0);
    add(5,  1.5, z, 'red', 'fence', 2);
  }

  // 5. 拝殿（手前側社殿 x: 7..13, z: 8..10）
  for (let x = 7; x <= 13; x++) {
    for (let z = 8; z <= 10; z++) {
      const isCorner = (x === 7 || x === 13) && (z === 8 || z === 10);
      const isFrontSidePillar = (z === 10 && (x === 9 || x === 11));
      const isCenterFront = (z === 10 && x === 10);

      if (isCorner || isFrontSidePillar) {
        add(x, 1.5, z, 'red', 'cube');
        add(x, 2.5, z, 'red', 'cube');
      } else if (isCenterFront) {
        add(x, 1.5, z, 'wood', 'cube'); // 正面格子扉
        add(x, 2.5, z, 'gold', 'cube'); // 扁額・鈴緒飾り
      } else {
        add(x, 1.5, z, 'white', 'cube');
        add(x, 2.5, z, 'white', 'cube');
      }
    }
  }
  // 拝殿前の賽銭箱
  add(10, 1.5, 11, 'darkWood', 'tile');

  // 拝殿の大屋根（y = 3.5）＆大棟（y = 4.5）
  add(13, 3.5, 10, 'dark', 'eaveCorner', 0);
  add(13, 3.5, 8,  'dark', 'eaveCorner', 1);
  add(7,  3.5, 8,  'dark', 'eaveCorner', 2);
  add(7,  3.5, 10, 'dark', 'eaveCorner', 3);
  for (let x = 8; x <= 12; x++) {
    add(x, 3.5, 10, 'dark', 'eaveSlope', 3);
    add(x, 3.5, 8,  'dark', 'eaveSlope', 1);
    add(x, 3.5, 9,  'dark', 'cube');
    add(x, 4.5, 9,  (x === 8 || x === 12) ? 'gold' : 'dark', 'tile');
  }
  add(13, 3.5, 9, 'dark', 'eaveSlope', 0);
  add(7,  3.5, 9, 'dark', 'eaveSlope', 2);

  // 6. 本殿（奥側の一段高い神域 x: 8..12, z: 4..6）
  for (let x = 8; x <= 12; x++) {
    for (let z = 4; z <= 6; z++) {
      // 追加基壇（天面 y = 2.5）
      add(x, 1.5, z, 'gray', 'cube');

      const isCorner = (x === 8 || x === 12) && (z === 4 || z === 6);
      const isDoor = (z === 6 && x === 10);
      const wallColor = isCorner ? 'red' : (isDoor ? 'gold' : 'white');
      add(x, 2.5, z, wallColor, 'cube');
      add(x, 3.5, z, wallColor, 'cube');
    }
  }

  // 本殿の屋根（y = 4.5）＆黄金の鰹木（y = 5.5）
  add(12, 4.5, 6, 'dark', 'eaveCorner', 0);
  add(12, 4.5, 4, 'dark', 'eaveCorner', 1);
  add(8,  4.5, 4, 'dark', 'eaveCorner', 2);
  add(8,  4.5, 6, 'dark', 'eaveCorner', 3);
  for (let x = 9; x <= 11; x++) {
    add(x, 4.5, 6, 'dark', 'eaveSlope', 3);
    add(x, 4.5, 4, 'dark', 'eaveSlope', 1);
    add(x, 4.5, 5, 'dark', 'cube');
    add(x, 5.5, 5, 'gold', 'tile'); // 鰹木（かつおぎ）アクセント
  }
  add(12, 4.5, 5, 'dark', 'eaveSlope', 0);
  add(8,  4.5, 5, 'dark', 'eaveSlope', 2);

  // 7. 西側の境内社（ミニ千本鳥居＋お稲荷さんの祠）
  [10, 9, 8].forEach(z => {
    add(2, 0.5, z, 'red', 'arch', 0);
  });
  add(2, 0.5, 6, 'gray', 'tile');
  add(2, 1.0, 6, 'red',  'cube');
  add(2, 2.0, 6, 'dark', 'pyramid');

  // 8. 鎮守の森（桜・松）
  const trees = [
    { x: 3,  z: 19, leaf: 'sakura' },
    { x: 14, z: 18, leaf: 'sakura' },
    { x: 3,  z: 3,  leaf: 'sakura' },
    { x: 17, z: 5,  leaf: 'sakura' },
    { x: 1,  z: 15, leaf: 'forest' },
    { x: 1,  z: 12, leaf: 'forest' },
    { x: 14, z: 12, leaf: 'forest' },
    { x: 19, z: 9,  leaf: 'forest' },
    { x: 6,  z: 1,  leaf: 'forest' },
    { x: 14, z: 1,  leaf: 'forest' }
  ];
  trees.forEach(t => {
    add(t.x, 0.5, t.z, 'darkWood', 'trunk');
    add(t.x, 1.5, t.z, 'darkWood', 'trunk');
    add(t.x, 2.5, t.z, t.leaf,     'leaf');
  });

  return list;
}

// 既存のプリセット切り替え関数に 'shrine' を追加
const _origApplyCastlePreset = applyCastlePreset;
applyCastlePreset = function(type) {
  if (type === 'shrine') {
    saveHistory();
    gridX = 22;
    gridZ = 22;
    blocks = buildShrineBlocks();
    document.getElementById('input-grid-x').value = gridX;
    document.getElementById('input-grid-z').value = gridZ;
    updateScale();
    resetView();
    return;
  }
  _origApplyCastlePreset(type);
};

// 「⛩️ 神社」プリセットボタンを自動生成して既存ボタンの隣に配置
(function ensureShrinePresetButton() {
  let btnShrine = document.getElementById('btn-preset-shrine');
  const anchorBtn = document.getElementById('btn-preset-house') || document.getElementById('btn-preset-eu');
  if (!btnShrine && anchorBtn && anchorBtn.parentElement) {
    btnShrine = document.createElement('button');
    btnShrine.id = 'btn-preset-shrine';
    btnShrine.type = 'button';
    btnShrine.className = anchorBtn.className;
    btnShrine.textContent = '⛩️ 神社';
    anchorBtn.insertAdjacentElement('afterend', btnShrine);
  }
  if (btnShrine) {
    btnShrine.addEventListener('click', () => applyCastlePreset('shrine'));
  }
})();


function applyCastlePreset(type) {
  saveHistory();

  if (type === 'jp') {
    gridX = 22;
    gridZ = 22;
    blocks = buildJapaneseCastleBlocks();
  } else if (type === 'house') {
    gridX = 18;
    gridZ = 18;
    blocks = buildJapaneseHouseBlocks();
  } else if (type === 'shrine') {
    gridX = 22;
    gridZ = 22;
    blocks = buildShrineBlocks();
  } else {
    gridX = 16;
    gridZ = 16;
    blocks = buildWesternCastleBlocks();
  }

  document.getElementById('input-grid-x').value = gridX;
  document.getElementById('input-grid-z').value = gridZ;
  updateScale();
  resetView();
}

document.getElementById('btn-preset-jp').addEventListener('click', () => applyCastlePreset('jp'));
document.getElementById('btn-preset-eu').addEventListener('click', () => applyCastlePreset('eu'));
document.getElementById('btn-preset-house').addEventListener('click', () => applyCastlePreset('house'));
document.getElementById('btn-preset-shrine').addEventListener('click', () => applyCastlePreset('shrine'));

// HTML側に「日本家屋」ボタンが未配置の場合でも自動でボタンを追加して連携
(function ensureJapaneseHousePresetButton() {
  let btnHouse = document.getElementById('btn-preset-house');
  const btnEu = document.getElementById('btn-preset-eu');
  if (!btnHouse && btnEu && btnEu.parentElement) {
    btnHouse = document.createElement('button');
    btnHouse.id = 'btn-preset-house';
    btnHouse.type = 'button';
    btnHouse.className = btnEu.className;
    btnHouse.textContent = '🏡 日本家屋';
    btnEu.insertAdjacentElement('afterend', btnHouse);
  }
  if (btnHouse) {
    btnHouse.addEventListener('click', () => applyCastlePreset('house'));
  }
})();

// ============================================================================
// ブロック配置・向き回転・マウス＆キーボード＆タッチイベント制御
// ============================================================================
function placeBlock(x, z, colorKey, shapeKey) {
  if (!shapeKey) return;
  saveHistory();
  const nextY = getStackHeight(x, z, shapeKey, selectedDir);
  blocks.push({
    x: x,
    y: nextY,
    z: z,
    colorKey: colorKey,
    shape: shapeKey,
    dir: selectedDir
  });
  render();
}

function rotateBlockDirection() {
  selectedDir = (selectedDir + 1) % 4;
  if (dirLabel) {
    dirLabel.textContent = `現在の向き: ${DIR_NAMES[selectedDir]}`;
  }
  if (isDragging && draggingShape) {
    updateDragGhost(parseFloat(dragGhost.style.left), parseFloat(dragGhost.style.top));
  }
  render();
}

if (btnBlockDir) btnBlockDir.addEventListener('click', rotateBlockDirection);
if (btnHudDir) btnHudDir.addEventListener('click', rotateBlockDirection);

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const { rawX, rawY } = getCanvasMousePos(e);
  const zoomFactor = e.deltaY < 0 ? 1.15 : (1 / 1.15);
  setZoomAtPoint(zoom * zoomFactor, rawX, rawY);
}, { passive: false });

canvas.addEventListener('mousemove', (e) => {
  if (isPanning || isTilting) return;
  const { mx, my } = getCanvasMousePos(e);
  const cell = screenToGrid(mx, my);

  if (
    (cell && !hoverCell) ||
    (!cell && hoverCell) ||
    (cell && hoverCell && (cell.x !== hoverCell.x || cell.z !== hoverCell.z))
  ) {
    hoverCell = cell;
    render();
  }
});

canvas.addEventListener('mouseleave', () => {
  if (!isDragging && !isPanning && !isTilting) {
    hoverCell = null;
    render();
  }
});

canvas.addEventListener('mousedown', (e) => {
  if (e.button === 0 && e.shiftKey) {
    e.preventDefault();
    isTilting = true;
    tiltStartClientX = e.clientX;
    tiltStartClientY = e.clientY;
    tiltStartYawDeg = cameraYawDeg;
    tiltStartPitchDeg = cameraPitchDeg;
    canvas.style.cursor = 'move';
    render();
    return;
  }

  if (e.button === 1 || (e.button === 0 && isSpacePressed)) {
    e.preventDefault();
    isPanning = true;
    panStartClient = { x: e.clientX, y: e.clientY };
    panStartOffset = { x: panX, y: panY };
    canvas.style.cursor = 'grabbing';
    render();
    return;
  }

  if (e.button === 0) {
    const { mx, my } = getCanvasMousePos(e);
    const cell = screenToGrid(mx, my);
    if (!cell) return;

    if (isDeleteMode) {
      deleteTopBlockAt(cell);
    } else if (selectedColor && selectedShape) {
      placeBlock(cell.x, cell.z, selectedColor, selectedShape);
    }
  }
});

// --- スマホタッチジェスチャー（1本指タップ配置/削除・1本指パン・2本指ピンチズーム/回転） ---
function getTouchDistance(t1, t2) {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
}

function getTouchMidpoint(t1, t2) {
  return {
    x: (t1.clientX + t2.clientX) / 2,
    y: (t1.clientY + t2.clientY) / 2
  };
}

canvas.addEventListener('touchstart', (e) => {
  e.preventDefault();
  hoverCell = null;

  if (e.touches.length === 1) {
    const t = e.touches[0];
    touchMode = 'single';
    touchStartClient = { x: t.clientX, y: t.clientY };
    touchMoved = false;
    touchPanStartOffset = { x: panX, y: panY };
  } else if (e.touches.length >= 2) {
    const t1 = e.touches[0];
    const t2 = e.touches[1];
    touchMode = 'pinch';
    touchMoved = true;
    pinchStartDist = Math.max(10, getTouchDistance(t1, t2));
    pinchStartZoom = zoom;
    pinchStartMidClient = getTouchMidpoint(t1, t2);
    pinchStartYawDeg = cameraYawDeg;
    pinchStartPitchDeg = cameraPitchDeg;
    render();
  }
}, { passive: false });

canvas.addEventListener('touchmove', (e) => {
  e.preventDefault();

  if (touchMode === 'single' && e.touches.length === 1) {
    const t = e.touches[0];
    const dx = t.clientX - touchStartClient.x;
    const dy = t.clientY - touchStartClient.y;

    if (Math.hypot(dx, dy) > 8) {
      touchMoved = true;
    }

    // ニュートラル（選択解除）状態での1本指スライドは視点移動（パン）
    if (touchMoved && !isDeleteMode && selectedShape === null) {
      panX = touchPanStartOffset.x + dx;
      panY = touchPanStartOffset.y + dy;
      render();
    }
  } else if (e.touches.length >= 2) {
    const t1 = e.touches[0];
    const t2 = e.touches[1];

    if (touchMode !== 'pinch') {
      touchMode = 'pinch';
      pinchStartDist = Math.max(10, getTouchDistance(t1, t2));
      pinchStartZoom = zoom;
      pinchStartMidClient = getTouchMidpoint(t1, t2);
      pinchStartYawDeg = cameraYawDeg;
      pinchStartPitchDeg = cameraPitchDeg;
      return;
    }

    const curDist = Math.max(10, getTouchDistance(t1, t2));
    const curMid = getTouchMidpoint(t1, t2);
    const rect = canvas.getBoundingClientRect();
    const targetZoom = pinchStartZoom * (curDist / pinchStartDist);
    setZoomAtPoint(targetZoom, curMid.x - rect.left, curMid.y - rect.top);

    const deltaMidX = curMid.x - pinchStartMidClient.x;
    const deltaMidY = curMid.y - pinchStartMidClient.y;
    setCameraYaw(pinchStartYawDeg + deltaMidX * 0.45);
    setCameraPitch(pinchStartPitchDeg + deltaMidY * 0.35);
  }
}, { passive: false });

canvas.addEventListener('touchend', (e) => {
  e.preventDefault();

  // 指をスライドせずタップした場合のみ配置・削除を実行
  if (touchMode === 'single' && !touchMoved && e.changedTouches.length > 0) {
    const t = e.changedTouches[0];
    const { mx, my } = clientToWorldPos(t.clientX, t.clientY);
    const cell = screenToGrid(mx, my);

    if (cell) {
      if (isDeleteMode) {
        deleteTopBlockAt(cell);
      } else if (selectedColor && selectedShape) {
        placeBlock(cell.x, cell.z, selectedColor, selectedShape);
      }
    }
  }

  if (e.touches.length === 0) {
    touchMode = 'none';
    touchMoved = false;
    render();
  }
}, { passive: false });

window.addEventListener('mousemove', (e) => {
  if (isTilting) {
    const deltaX = e.clientX - tiltStartClientX;
    const deltaY = e.clientY - tiltStartClientY;
    setCameraYaw(tiltStartYawDeg + deltaX * 0.45);
    setCameraPitch(tiltStartPitchDeg + deltaY * 0.35);
    return;
  }

  if (isPanning) {
    panX = panStartOffset.x + (e.clientX - panStartClient.x);
    panY = panStartOffset.y + (e.clientY - panStartClient.y);
    render();
    return;
  }

  if (!draggingShape || isDeleteMode) return;

  const dist = Math.hypot(e.clientX - dragStartPos.x, e.clientY - dragStartPos.y);
  if (dist > 5) {
    isDragging = true;
    updateDragGhost(e.clientX, e.clientY);
    dragGhost.style.display = 'block';

    const { mx, my } = getCanvasMousePos(e);
    hoverCell = screenToGrid(mx, my);
    render();
  }
});

window.addEventListener('mouseup', () => {
  if (isTilting) {
    isTilting = false;
    updateToolUIState();
    render();
    return;
  }

  if (isPanning) {
    isPanning = false;
    updateToolUIState();
    render();
    return;
  }

  if (!draggingShape) return;

  if (isDragging && hoverCell && !isDeleteMode) {
    placeBlock(hoverCell.x, hoverCell.z, selectedColor, draggingShape);
  }

  draggingShape = null;
  isDragging = false;
  dragGhost.style.display = 'none';
  render();
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

if (btnUndo) btnUndo.addEventListener('click', undo);
if (btnHudUndo) btnHudUndo.addEventListener('click', undo);

// キーボードショートカット（矢印キーで角度/回転、Rで向き、Dで削除、Escで選択解除、Ctrl/Cmd+ZでUndo）
window.addEventListener('keydown', (e) => {
  if (document.activeElement.tagName === 'INPUT') return;

  if (e.code === 'Space') {
    e.preventDefault();
    if (!isSpacePressed) {
      isSpacePressed = true;
      updateToolUIState();
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    setCameraPitch(cameraPitchDeg + 5);
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    setCameraPitch(cameraPitchDeg - 5);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    setCameraYaw(cameraYawDeg - 5);
  } else if (e.key === 'ArrowRight') {
    e.preventDefault();
    setCameraYaw(cameraYawDeg + 5);
  } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    undo();
  } else if (e.key.toLowerCase() === 'r') {
    e.preventDefault();
    rotateBlockDirection();
  } else if (e.key.toLowerCase() === 'd' || e.key.toLowerCase() === 'x') {
    e.preventDefault();
    setDeleteMode(!isDeleteMode);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    setNeutralMode();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') {
    isSpacePressed = false;
    updateToolUIState();
  }
});

window.addEventListener('resize', resizeCanvas);

// ============================================================================
// JSONセーブ／ロード・土台サイズ変更・全消去
// ============================================================================
document.getElementById('btn-save').addEventListener('click', () => {
  const saveData = {
    version: 50,
    savedAt: new Date().toISOString(),
    gridX: gridX,
    gridZ: gridZ,
    blocks: blocks
  };

  const jsonStr = JSON.stringify(saveData, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const now = new Date();
  const timestamp = now.getFullYear() +
    String(now.getMonth() + 1).padStart(2, '0') +
    String(now.getDate()).padStart(2, '0') + '-' +
    String(now.getHours()).padStart(2, '0') +
    String(now.getMinutes()).padStart(2, '0');

  const a = document.createElement('a');
  a.href = url;
  a.download = `castle-${timestamp}.json`;
  a.click();

  URL.revokeObjectURL(url);
});

const fileInput = document.getElementById('file-input');

document.getElementById('btn-load').addEventListener('click', () => {
  fileInput.value = '';
  fileInput.click();
});

fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const data = JSON.parse(event.target.result);
      if (!data || !Array.isArray(data.blocks)) {
        throw new Error('無効なJSONフォーマットです');
      }

      const loadedX = Math.min(64, Math.max(4, parseInt(data.gridX, 10) || 16));
      const loadedZ = Math.min(64, Math.max(4, parseInt(data.gridZ, 10) || 16));

      const validShapes = [...Object.keys(SHAPE_DEFS), 'shachihoko'];
      const validBlocks = data.blocks
        .map(b => ({
          ...b,
          colorKey: b.colorKey === 'brown' ? 'wood' : b.colorKey
        }))
        .filter(b =>
          typeof b.x === 'number' &&
          typeof b.y === 'number' &&
          typeof b.z === 'number' &&
          b.x >= 0 && b.x < loadedX &&
          b.z >= 0 && b.z < loadedZ &&
          b.y >= 0 &&
          PALETTE[b.colorKey]
        )
        .map(b => ({
          x: b.x,
          y: b.y,
          z: b.z,
          colorKey: b.colorKey,
          shape: validShapes.includes(b.shape) ? b.shape : 'cube',
          dir: (typeof b.dir === 'number' && b.dir >= 0 && b.dir <= 3) ? b.dir : 0
        }));

      saveHistory();
      gridX = loadedX;
      gridZ = loadedZ;
      document.getElementById('input-grid-x').value = gridX;
      document.getElementById('input-grid-z').value = gridZ;
      blocks = validBlocks;

      updateScale();
      resetView();
    } catch (err) {
      alert('ファイルの読み込みに失敗しました。\n正しいブロックデータ（JSON）か確認してください。');
      console.error(err);
    }
  };
  reader.readAsText(file);
});

document.getElementById('btn-apply-size').addEventListener('click', () => {
  const inputX = document.getElementById('input-grid-x');
  const inputZ = document.getElementById('input-grid-z');

  const newX = Math.min(64, Math.max(4, parseInt(inputX.value, 10) || 16));
  const newZ = Math.min(64, Math.max(4, parseInt(inputZ.value, 10) || 16));
  inputX.value = newX;
  inputZ.value = newZ;

  if (newX === gridX && newZ === gridZ) return;

  saveHistory();
  const offsetX = Math.floor((newX - gridX) / 2);
  const offsetZ = Math.floor((newZ - gridZ) / 2);

  blocks = blocks
    .map(b => ({
      ...b,
      x: b.x + offsetX,
      y: b.y,
      z: b.z + offsetZ
    }))
    .filter(b => b.x >= 0 && b.x < newX && b.z >= 0 && b.z < newZ);

  gridX = newX;
  gridZ = newZ;
  updateScale();
  resetView();
});

document.getElementById('btn-clear').addEventListener('click', () => {
  if (blocks.length === 0) return;
  if (!confirm('配置したブロックをすべてクリアしますか？')) return;

  saveHistory();
  blocks = [];
  render();
});

// ============================================================================
// 初期起動シーケンス
// ============================================================================
initPaletteUI();
document.getElementById('input-grid-x').value = gridX;
document.getElementById('input-grid-z').value = gridZ;
blocks = buildJapaneseCastleBlocks();
updatePitchHUD();
updateYawHUD();
updateZoomHUD();
resizeCanvas();
