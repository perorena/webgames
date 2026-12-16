const OuterThickness = 3;
const InnerThickness = 1;
const IdSeparator = '#';

// SVG文字列を img.src で使える形式に変換する関数
function svgToDataUrl(svg) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.trim());
}

// 地雷画像（外部ファイル不要のSVG描画）
const JiraiImageSrc = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <g stroke="#222" stroke-width="10" stroke-linecap="round">
    <line x1="50" y1="10" x2="50" y2="90"/>
    <line x1="10" y1="50" x2="90" y2="50"/>
    <line x1="22" y1="22" x2="78" y2="78"/>
    <line x1="78" y1="22" x2="22" y2="78"/>
  </g>
  <circle cx="50" cy="50" r="28" fill="#222"/>
  <circle cx="40" cy="39" r="7" fill="#fff" opacity="0.8"/>
</svg>
`);

// 虹色の旗画像（外部ファイル不要のSVG描画）
// 虹色の旗画像（黒い地雷と重なっても見やすい白フチ＋ゴールドポール版）
const FlagImageSrc = svgToDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <defs>
    <linearGradient id="rainbow" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ff3b30"/>
      <stop offset="20%" stop-color="#ff9500"/>
      <stop offset="40%" stop-color="#ffcc00"/>
      <stop offset="60%" stop-color="#34c759"/>
      <stop offset="80%" stop-color="#007aff"/>
      <stop offset="100%" stop-color="#af52de"/>
    </linearGradient>
  </defs>

  <!-- 背面：黒い地雷と重なってもクッキリ浮かび上がる白い縁取り -->
  <g fill="#ffffff" stroke="#ffffff" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">
    <rect x="38" y="78" width="46" height="9" rx="4"/>
    <rect x="48" y="71" width="26" height="9" rx="3"/>
    <rect x="58" y="14" width="7" height="62" rx="3"/>
    <polygon points="60,15 18,35 60,55"/>
  </g>

  <!-- 前面：ゴールドの土台とポール -->
  <g fill="#f5b000" stroke="#7a5200" stroke-width="1.5">
    <rect x="38" y="78" width="46" height="9" rx="4"/>
    <rect x="48" y="71" width="26" height="9" rx="3"/>
    <rect x="58" y="14" width="7" height="62" rx="3"/>
  </g>

  <!-- 前面：虹色の旗 -->
  <polygon points="60,15 18,35 60,55" fill="url(#rainbow)" stroke="#7a5200" stroke-width="1.5" stroke-linejoin="round"/>
</svg>
`);

// 色の設定（白背景でもハッキリ読めるように数字1〜8専用の色を設定）
const colorGray = 'gray';
const colorBlack = 'black';
const colorWhite = 'white';
const colorRed = '#ff6b6b'; // 踏んでしまった地雷の強調色
const colorName = [
    '',          // 0（未使用）
    '#0000FF',   // 1: 青
    '#008000',   // 2: 緑
    '#FF0000',   // 3: 赤
    '#000080',   // 4: 紺
    '#800000',   // 5: えんじ
    '#008080',   // 6: 青緑
    '#000000',   // 7: 黒
    '#555555'    // 8: 濃い灰
];

// 1回目クリックフラグ
let firstClick = true;

// ゲームオーバー（またはクリア終了）フラグ
let gameOver = false;

// 踏んで爆発した地雷の座標
let explodedPos = null;

// 旗の設置状態を管理する2次元配列（true: 旗あり / false: 旗なし）
let flagData = [];

// セル要素（td）を保持する2次元配列（高速描画用）
let cellElements = [];

// 問題データ指定
let dataNumber = document.getElementById("dataNumber");

// 問題変更時のイベントリスナー
dataNumber.addEventListener("change", drawingTable);

// 画面リサイズ時にもセルサイズを再計算
window.addEventListener("resize", zoomCalc);

// 問題番号
let dataNo;

// データ個数
let maxRow;   // 行数
let maxCol;   // 列数

// Webページのロードが完了した後に呼び出されるロードイベントを設定する
window.addEventListener("load", onLoad, false);

// スマホ用長押し制御
let longPushTimer = null;
let touchStartX = 0;
let touchStartY = 0;
let touchMoved = false;
let longPushFired = false;
const LongPushDelay = 450; // 長押し判定時間（ミリ秒）
const MoveThreshold = 10;  // スクロールとみなす指の移動距離（px）

// 地雷グリッドの動的作成
function makeTable(parentId){
    // 地雷グリッドの作成開始
    let table = document.createElement('table');
    table.setAttribute('id', 'jiraiGrid');
    cellElements = [];

    // 地雷グリッドのセル作成
    for(let i = 0; i < maxRow; i++){
        let row = table.insertRow(-1);
        cellElements[i] = [];

        for(let j = 0; j < maxCol; j++){
            let cell = row.insertCell(-1);
            // 地雷グリッドの設定
            cell.style.backgroundColor = colorGray;
            cell.style.borderStyle = 'solid';
            cell.style.borderLeftWidth = (j == 0 ? OuterThickness : InnerThickness) + 'px';
            cell.style.borderTopWidth = (i == 0 ? OuterThickness : InnerThickness) + 'px';
            cell.style.borderRightWidth = (j == maxCol - 1 ? OuterThickness : InnerThickness) + 'px';
            cell.style.borderBottomWidth = (i == maxRow - 1 ? OuterThickness : InnerThickness) + 'px';
            cell.style.borderColor = colorBlack;

            // 地雷グリッドのセル（tdタグ）にidと座標データを割り振る
            let idString = i.toString() + IdSeparator + j.toString();
            cell.setAttribute('id', 'cell-' + idString);
            cell.dataset.row = i;
            cell.dataset.col = j;

            cellElements[i][j] = cell;
        }
    }

    // --- イベント委譲（テーブル全体で1回だけイベントを受け取るため100×100でも高速） ---

    // PC用：マウスの左クリックでセルを開く
    table.addEventListener('click', function(event){
        let cell = event.target.closest('td');
        if (!cell) return;
        event.preventDefault();
        jiraiClick(cell);
    });

    // PC用：マウスの右クリックで旗を立てる
    table.addEventListener('contextmenu', function(event){
        let cell = event.target.closest('td');
        if (!cell) return;
        event.preventDefault();
        jiraiLongClick(cell);
    });

    // スマホ用：タッチ開始（スクロールを妨げないようここではpreventDefaultしない）
    table.addEventListener('touchstart', function(event){
        if (event.touches.length !== 1) return;
        let cell = event.target.closest('td');
        if (!cell) return;

        touchStartX = event.touches[0].clientX;
        touchStartY = event.touches[0].clientY;
        touchMoved = false;
        longPushFired = false;

        clearTimeout(longPushTimer);
        longPushTimer = setTimeout(function(){
            if (!touchMoved) {
                longPushFired = true;
                jiraiLongClick(cell);
            }
        }, LongPushDelay);
    }, { passive: true });

    // スマホ用：指が動いたらスクロール操作とみなして長押しをキャンセル
    table.addEventListener('touchmove', function(event){
        if (touchMoved || event.touches.length !== 1) return;
        let dx = Math.abs(event.touches[0].clientX - touchStartX);
        let dy = Math.abs(event.touches[0].clientY - touchStartY);
        if (dx > MoveThreshold || dy > MoveThreshold) {
            touchMoved = true;
            clearTimeout(longPushTimer);
        }
    }, { passive: true });

    // スマホ用：指を離したとき（短押しならセルを開く）
    table.addEventListener('touchend', function(event){
        clearTimeout(longPushTimer);
        let cell = event.target.closest('td');
        if (!cell) return;

        // スクロールしておらず、かつ長押し（旗）が発動していなければタップとして開く
        if (!touchMoved && !longPushFired) {
            event.preventDefault(); // 直後の擬似clickイベントによる二重実行を防止
            jiraiClick(cell);
        }
    });

    // スマホ用：タッチキャンセル時のタイマー解除
    table.addEventListener('touchcancel', function(){
        clearTimeout(longPushTimer);
    });

    // 指定したdiv要素にグリッドを加える
    document.getElementById(parentId).appendChild(table);
}

// 地雷グリッドクリック（マスを開く）
function jiraiClick(cell){
    // ゲーム終了後は操作不可
    if (gameOver) return;

    let i = parseInt(cell.dataset.row);
    let j = parseInt(cell.dataset.col);
    let cellValue = gridData[i][j];

    // すでに開いている、または旗が立っている場合は何もしない
    if (cellValue < 0 || flagData[i][j]) return;

    if(cellValue == 0){
        if(firstClick == true){
            // 1回目のクリック時に地雷を作成（最初は絶対に踏まない）
            makeJirai(i, j);
            firstClick = false;
            let answerButton = document.getElementById('answer');
            answerButton.disabled = false;

            // 1回目のクリックセル表示
            cellValue = gridData[i][j];
            if(cellValue == 0){
                gridData[i][j] = -9;
                // 一気に開く
                openSafetyCell(i, j);
            } else if(1 <= cellValue && cellValue <= 8){
                gridData[i][j] = -1 * cellValue;
            }
        } else {
            gridData[i][j] = -9;
            // 一気に開く
            openSafetyCell(i, j);
        }
    } else if(1 <= cellValue && cellValue <= 8){
        gridData[i][j] = -1 * cellValue;
    } else if(cellValue == 9){
        // 地雷を踏んでゲームオーバー
        gameOver = true;
        explodedPos = { i: i, j: j };
    }

    // 地雷グリッド表示
    jiraiGridView();

    // クリア判定
    checkClear();
}

// 地雷グリッド長押し（または右クリック）で旗設置と旗削除
function jiraiLongClick(cell){
    // ゲーム終了後は操作不可
    if (gameOver) return;

    let i = parseInt(cell.dataset.row);
    let j = parseInt(cell.dataset.col);
    let cellValue = gridData[i][j];

    // すでに開かれているマスには旗を立てられない
    if (cellValue < 0) return;

    // 旗の状態を反転（なければ立てる、あれば消す）
    flagData[i][j] = !flagData[i][j];

    // 地雷グリッド表示
    jiraiGridView();
}

// 地雷作成
function makeJirai(fi, fj){
    // 盤面に十分な余裕がある場合は、初回クリックの周囲8マスも安全地帯にする
    let protectAround = (maxRow * maxCol - 9) >= jiraiNumber;

    // 地雷の配置
    let counter = jiraiNumber;
    while(counter > 0){
        let i = getRandomInt(maxRow);
        let j = getRandomInt(maxCol);

        if (protectAround) {
            if (Math.abs(fi - i) <= 1 && Math.abs(fj - j) <= 1) continue;
        } else {
            if (fi == i && fj == j) continue;
        }

        if(gridData[i][j] != 9){
            gridData[i][j] = 9;
            counter = counter - 1;
        }
    }

    // 周辺8方向のオフセット定義
    const directions = [
        [-1, 0], [1, 0], [0, -1], [0, 1],   // 上下左右
        [-1, -1], [-1, 1], [1, -1], [1, 1]  // 斜め4方向
    ];

    // 地雷周辺情報作成
    for(let i = 0; i < maxRow; i++){
        for(let j = 0; j < maxCol; j++){
            if(gridData[i][j] == 9){
                for (let [di, dj] of directions) {
                    let ni = i + di;
                    let nj = j + dj;
                    if (ni >= 0 && ni < maxRow && nj >= 0 && nj < maxCol) {
                        if (gridData[ni][nj] != 9) {
                            gridData[ni][nj] += 1;
                        }
                    }
                }
            }
        }
    }
}

// 乱数
function getRandomInt(max) {
    return Math.floor(Math.random() * max);
}

// 地雷グリッド表示
function jiraiGridView(){
    for(let i = 0; i < maxRow; i++){
        for(let j = 0; j < maxCol; j++){
            let cell = cellElements[i][j];
            let cellValue = gridData[i][j];
            let hasFlag = flagData[i][j];

            if(cellValue >= 0 && cellValue <= 8){
                // 未開放の安全マス（0〜8）
                cell.style.backgroundColor = colorGray;
                updateFlagView(cell, hasFlag);

            } else if(cellValue == 9){
                // 地雷マス（9）
                if(gameOver){
                    // 踏んで爆発したマスだけ赤背景、それ以外は白背景
                    let isExploded = explodedPos && explodedPos.i === i && explodedPos.j === j;
                    cell.style.backgroundColor = isExploded ? colorRed : colorWhite;
                    cell.setAttribute('class', 'psg');

                    // 地雷画像がまだなければ挿入
                    let hasJirai = false;
                    for(let child of cell.children) {
                        if(child.src === JiraiImageSrc) {
                            hasJirai = true;
                            break;
                        }
                    }

                    if(!hasJirai) {
                        let jiraiImg = document.createElement('img');
                        jiraiImg.setAttribute('class', 'sg');
                        jiraiImg.src = JiraiImageSrc;
                        jiraiImg.style.zIndex = 1; // 旗(zIndex=2)より下に配置

                        if(cell.firstChild) {
                            cell.insertBefore(jiraiImg, cell.firstChild);
                        } else {
                            cell.appendChild(jiraiImg);
                        }
                    }
                } else {
                    cell.style.backgroundColor = colorGray;
                    updateFlagView(cell, hasFlag);
                }

            } else if(-8 <= cellValue && cellValue <= -1){
                // 開放済み・周囲に地雷があるマス（-1〜-8）
                flagData[i][j] = false;
                cell.removeAttribute('class');
                cell.style.backgroundColor = colorWhite;
                cell.style.color = colorName[Math.abs(cellValue)];
                cell.textContent = Math.abs(cellValue);

            } else if(cellValue == -9){
                // 開放済み・周囲に地雷がない安全地帯（-9）
                flagData[i][j] = false;
                cell.removeAttribute('class');
                cell.style.backgroundColor = colorWhite;
                cell.textContent = "";
            }
        }
    }
}

// 未開放マスの旗表示を更新するヘルパー
function updateFlagView(cell, hasFlag){
    if (hasFlag) {
        if (!cell.firstChild) {
            let img = document.createElement('img');
            img.setAttribute('class', 'sg');
            img.src = FlagImageSrc;
            img.style.zIndex = 2;
            cell.setAttribute('class', 'psg');
            cell.appendChild(img);
        }
    } else {
        if (cell.firstChild) {
            cell.removeChild(cell.firstChild);
            cell.removeAttribute('class');
        }
    }
}

// 一気に開く（100×100マスでもエラー落ちしないキュー方式）
function openSafetyCell(startI, startJ){
    // 周辺8方向のオフセット定義
    const directions = [
        [-1, 0], [1, 0], [0, -1], [0, 1],   // 上下左右
        [-1, -1], [-1, 1], [1, -1], [1, 1]  // 斜め4方向
    ];

    let queue = [[startI, startJ]];

    while (queue.length > 0) {
        let [i, j] = queue.shift();

        for (let [di, dj] of directions) {
            let ni = i + di;
            let nj = j + dj;

            // 盤面内かどうかのチェック
            if (ni >= 0 && ni < maxRow && nj >= 0 && nj < maxCol) {
                // 旗が立っているマスは保護して開かない
                if (flagData[ni][nj]) continue;

                let val = gridData[ni][nj];

                // まだ開いていない安全地帯(0)の場合
                if (val === 0) {
                    gridData[ni][nj] = -9;
                    queue.push([ni, nj]);
                }
                // 隣接する数字セル(1〜8)も1マスだけ一緒に開く
                else if (1 <= val && val <= 8) {
                    gridData[ni][nj] = -1 * val;
                }
            }
        }
    }
}

// ゲームクリア判定
function checkClear(){
    if (gameOver) return;

    for (let i = 0; i < maxRow; i++) {
        for (let j = 0; j < maxCol; j++) {
            // 地雷以外の未開放マス（0〜8）が1つでも残っていたら未クリア
            if (gridData[i][j] >= 0 && gridData[i][j] <= 8) {
                return;
            }
        }
    }

    // すべての安全マスを開いたらクリア
    gameOver = true;
    setTimeout(function(){
        alert("おめでとうございます！ゲームクリアです！");
    }, 100);
}

// ボタンアクション設定
function makeButtonAction(){
    // やり直す
    let resetButton = document.getElementById('reset');
    resetButton.addEventListener('click', function(){
        drawingTable();
    });
    // 回答
    let answerButton = document.getElementById('answer');
    answerButton.addEventListener('click', function(){
        gameOver = true;
        jiraiGridView();
    });
}

// HTML読み込み後、自動実行
function onLoad(){
    // 問題選択肢作成
    for(let i = 2; i <= jiraiNumberArray.length; i++){
        let option = document.createElement("option");
        option.text = i;
        option.value = i;
        dataNumber.appendChild(option);
    }

    // 問題の動的作成
    drawingTable();

    // ボタンアクション
    makeButtonAction();
}

// 問題表示
function drawingTable(){
    // 描画エリア削除
    let parent = document.getElementById('mainScreen');
    while(parent.firstChild){
        parent.removeChild(parent.firstChild);
    }

    // 初期化
    firstClick = true;
    gameOver = false;
    explodedPos = null;

    // 回答ボタン
    let answerButton = document.getElementById('answer');
    answerButton.disabled = true;

    // 問題設定
    dataNo = parseFloat(dataNumber.value);

    // 元の配列の大きさを取得し、新しく空の2次元配列として初期化（元データの破壊を防ぐ）
    let targetTemplate = gridDataArray[dataNo - 1];
    maxRow = targetTemplate.length;
    maxCol = targetTemplate[0].length;

    gridData = [];
    flagData = [];
    for(let i = 0; i < maxRow; i++){
        gridData[i] = [];
        flagData[i] = [];
        for(let j = 0; j < maxCol; j++){
            gridData[i][j] = 0;
            flagData[i][j] = false;
        }
    }

    jiraiNumber = jiraiNumberArray[dataNo - 1];

    // 表示サイズの計算
    zoomCalc();

    // 問題の動的作成
    makeTable('mainScreen');  
}

// 表示サイズ計算（画面幅に合わせて1マスの大きさを32px〜50pxの範囲で自動調整）
function zoomCalc(){
    if (!maxCol) return;
    let availableWidth = window.innerWidth - 20;
    let cellSize = Math.floor(availableWidth / maxCol);
    // 小さすぎて押せなくなるのを防ぐため最小32px、最大50pxに制限
    cellSize = Math.max(32, Math.min(50, cellSize));
    document.documentElement.style.setProperty('--cell-size', cellSize + 'px');
}
