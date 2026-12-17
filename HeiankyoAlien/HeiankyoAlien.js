// unshift：配列の先頭に追加する
// shift：配列の先頭から除外する
// push：配列末尾に追加する
// pop：配列末尾から除外する

// setTimeout：指定時間経過後、一度だけ関数を実行します。
// setInterval：各実行の間は指定した間隔で、定期的に関数を実行します。
// requestAnimationFrame：ブラウザの描画のタイミングに合わせて指定したコールバック関数を実行します。

const IdSeparator = '#';
const Root = '../img/';
const ClearImageSrc = Root + 'clear.png';
const GameoverImageSrc = Root + 'gameover.png';
const RengaImageSrc = Root + 'renga.png';
const ZombiDogImageSrc = Root + 'zombie_dog.png';
const HoleImageSrc = Root + 'hole.png';
const PlayerRightImageSrc = Root + 'dog_right.png';
const PlayerLeftImageSrc = Root + 'dog_left.png';
const PlayerUpImageSrc = Root + 'dog_back.png';
const PlayerDownImageSrc = Root + 'dog_front.png';
const KeyShift = 'Shift';
const Direction = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
// Direction（時計回り順）に対応する [行の増分, 列の増分]
const DirOffset = [
    [-1, 0],    // ArrowUp
    [0, 1],     // ArrowRight
    [1, 0],     // ArrowDown
    [0, -1]     // ArrowLeft
];
const StraightWeight = 3;   // 交差点での直進の重み（3なら十字路で直進60%・右20%・左20%）
const HoleStyle = [
        'width: 10px; height: 10px; top: 40%; left: 40%',
        'width: 20px; height: 20px; top: 30%; left: 30%',
        'width: 30px; height: 30px; top: 20%; left: 20%',
        'width: 40px; height: 40px; top: 10%; left: 10%',
        'width: 50px; height: 50px; top: 0%; left: 0%'
    ];
const GetOutTime = 10;      // 穴から脱出時間
const ExtinctionTime = 15;  // 穴自然消滅時間
const ZombiMovingTimer = 500;   // ゾンビ移動間隔
const PlayerReductionTimer = 200;    // プレーヤー縮小間隔
const StageClearWaitTimer = 2200;    // クリア演出表示後の次ステージ遷移待ち時間（ミリ秒）
const PlayerCount = 3;  // プレーヤー数

// 操作対象キー一覧（これら以外のブラウザ標準キー操作を妨げないため）
const ControlKeys = [
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'a', 'A', 's', 'S', 'x', 'X', 'z', 'Z'
];

//0:空間
//1:壁
//2:穴
//3:ゾンビ
//4:プレーヤー
//5:ゾンビ＋穴
// ゾンビ＋穴 時は、ゾンビ画像＋穴画像の二つを表示してそれぞれを縮小させる
const Space = 0;
const RengaWall = 1;
const Hole = 2;
const Zombi = 3;
const Player = 4;
const ZombiHole = Zombi + Hole; // 5

// 初期化用ゼロ
const Zero = 0;

// アニメーション管理用変数
let gameLoopRequestId = null;
let isGameRunning = false;      // ゲームループ実行中フラグ
let lastZombiTime = 0;
let lastPlayerDeadTime = 0;
let clearTimeoutId = null;      // ステージクリア後の待機タイマーID

// 掘れる穴の最大個数
const HoleMax = 10;

// holeIdArray[1] = #1#13  heiankyoDataの座標値から合成できる
// holeSizeArray[1] = 4    最大サイズ
// holeExtinctionTimerArray[1] = 25 初期値でExtinctionTimeを設定、カウントダウンさせて、0になったら穴消滅
// zombiCatchedArray[1] = zonbi2   ゾンビ2が落ちている
// zombiCatchedTimerArray[1] = 15   初期値でGetOutTimeを設定、カウントダウンさせて、0になったら抜けだし

// 穴（10px,20px,30px,40px,50px）
// holeIdArray、holeSizeArray、holeExtinctionTimerArray、zombiCatchedArray、zombiCatchedTimerArrayの配列は、indexで対応している
// 最大10個（0は穴ではない、holeIdを保存、holeIdはheiankyoDataの座標値がIDとなる（例：#1#13））
let holeIdArray = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// 穴サイズ（HoleStyleの引数（0～4）、最大4のときにゾンビを捕まえる）
let holeSizeArray = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// 穴自然消滅タイマー
let holeExtinctionTimerArray = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

// 捕まえたゾンビ（0は捕まえていない、zombiIdを保存、例：zomib1～）
let zombiCatchedArray = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// 捕まえたゾンビ抜けだしタイマー
let zombiCatchedTimerArray = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

// ゾンビ残数
let zombiCounter = 0;
// ゲーム開始時ゾンビ数
let zombiInitialvalue = 0;

// ゾンビが進んでいる方向（各ゾンビの直前の進行方向を保持）
let zombiDirection = [];

// プレーヤーがどっち向きか
let playerDirection = Direction[1];     // 'ArrowRight'

// プレーヤー縮小表示用（4から減算し、3→2→1→0の4段階で縮小表示してから-1で削除）
let playerReduction = HoleStyle.length - 1;
// 【変更】playerReductionId (setInterval) は requestAnimationFrame の統合ループ化により廃止
// 初期状態はSTARTボタン押下待ちのため操作ロック
let playerStop = true;

// 得点
let score = 0;

// プレーヤー数
let playerCounter = PlayerCount;

// 問題データ指定
let dataNumber = document.getElementById("dataNumber");

// 問題変更時のイベントリスナー
dataNumber.addEventListener("change", function(){
    // フォーカスを外し、キーボード操作で誤って問題が切り替わるのを防止
    dataNumber.blur();
    // ゲームオーバー後に問題を選び直した場合は残機と得点を初期化して待機
    if(playerCounter <= 0){
        playerCounter = PlayerCount;
        score = 0;
    }
    drawingTable();
});

// 問題番号
let dataNo;

// 迷路データの個数
let maxRow;
let maxCol;

// ズーム値
let zoom = 1.0;

// Webページのロードが完了した後に呼び出されるロードイベントを設定する
window.addEventListener("load", onLoad, false);

// キーが押されたときのリスナー
document.addEventListener('keydown', keyDown, false);

// 画面サイズ変更時・向き変更時にも倍率を再計算するよう追加
window.addEventListener('resize', zoomCalc);
// orientationchange直後は画面寸法の更新がわずかに遅れる端末があるため遅延実行
window.addEventListener('orientationchange', function(){
    setTimeout(zoomCalc, 100);
});

// requestAnimationFrame による統合メインゲームループ
function gameLoop(timestamp) {
    if (!isGameRunning) return;

    // 1. ゾンビの移動と穴カウントダウン (プレイヤー操作可能時、ZombiMovingTimer間隔で実行)
    if (!playerStop) {
        if (lastZombiTime === 0) lastZombiTime = timestamp;
        if (timestamp - lastZombiTime >= ZombiMovingTimer) {
            movingZombi();
            lastZombiTime = timestamp;
        }
    } else if (playerReduction >= 0) {
        // 2. プレイヤー捕獲時の縮小表示アニメーション (playerStop中、PlayerReductionTimer間隔で実行)
        if (lastPlayerDeadTime === 0) lastPlayerDeadTime = timestamp;
        if (timestamp - lastPlayerDeadTime >= PlayerReductionTimer) {
            playerDead();
            lastPlayerDeadTime = timestamp;
        }
    }

    // ループ実行中かつプレイヤーが残っていれば次フレームを予約
    if (isGameRunning && playerCounter > 0) {
        gameLoopRequestId = requestAnimationFrame(gameLoop);
    }
}

// ゲームループ開始
function startGameLoop() {
    stopGameLoop();
    isGameRunning = true;
    lastZombiTime = 0;
    lastPlayerDeadTime = 0;
    gameLoopRequestId = requestAnimationFrame(gameLoop);
}

// ゲームループ停止
function stopGameLoop() {
    isGameRunning = false;
    if (gameLoopRequestId !== null) {
        cancelAnimationFrame(gameLoopRequestId);
        gameLoopRequestId = null;
    }
}

// 矢印キーアクション
function arrowAction(action){
    // プレーヤー操作不可（START待ち・縮小中・クリア中など）の場合は何もしない
    if(playerStop) return;

    // 現在のプレーヤーを取得
    let player = document.getElementById('player');
    if(player != null){
        // 現在のプレーヤー位置を取得
        let pTd = player.parentNode;
        let colInx = pTd.cellIndex;
        let pTr = pTd.parentNode;
        let rowInx = pTr.rowIndex;
        let intTarget;
        let intRow;
        let intCol;

        if(action == 'ArrowRight' || action == 'ArrowLeft' || action == 'ArrowUp' || action == 'ArrowDown'){
            // プレーヤー移動処理
            [intRow, intCol, pTr, pTd] = rowcolPosition(action, rowInx, colInx, pTr, pTd);
            // プレーヤー再描画
            if( intRow != -1 && intCol != -1){
                intTarget = heiankyoData[intRow][intCol];
                if(intTarget == Space || intTarget == Zombi){
                    // プレーヤー画像削除
                    player.parentNode.removeChild(player);
                    // 現在のプレーヤー位置を空白にする
                    heiankyoData[rowInx][colInx] = Space;
                    // プレーヤー位置を進める
                    heiankyoData[intRow][intCol] = Player;
                    // プレーヤー再描画
                    let playerImg = document.createElement('img');
                    playerImg.setAttribute('id', 'player');
                    playerImg.setAttribute('class', 'playersg');
                    playerImg.src = actionImage(action);
                    pTd.appendChild(playerImg);
                    playerDirection = action;
                    if(intTarget == Zombi){
                        // 捕まったので、位置はゾンビにする
                        // プレーヤー移動不許可 (rAFループが自動的に playerDead アニメーションへ切り替わります)
                        playerStop = true;
                        // 捕まったゾンビ位置を保持
                        heiankyoData[intRow][intCol] = Zombi;
                        // 次フレームのtimestampを基準に縮小アニメーションを開始
                        lastPlayerDeadTime = 0;
                    }
                }
            }
        } else if(action == 'a' || action == 'A' || action == 's' || action == 'S'){
            // プレーヤー向き処理（Directionは時計回り順: 上→右→下→左）
            let playerRotation = Direction.indexOf(playerDirection);
            // Aキー・右回りボタン：時計回り（右回り）
            if(action == 'a' || action == 'A'){
                playerRotation = playerRotation + 1;
                if(playerRotation > 3) playerRotation = 0;
            }
            // Sキー・左回りボタン：反時計回り（左回り）
            if(action == 's' || action == 'S'){
                playerRotation = playerRotation - 1;
                if(playerRotation < 0) playerRotation = 3;
            }
            // プレーヤー画像削除
            player.parentNode.removeChild(player);
            // プレーヤー再描画
            let playerImg = document.createElement('img');
            playerImg.setAttribute('id', 'player');
            playerImg.setAttribute('class', 'playersg');
            playerImg.src = actionImage(Direction[playerRotation]);
            pTd.appendChild(playerImg);
            playerDirection = Direction[playerRotation];
        } else if(action == 'x' || action == 'X'){
            // 穴掘り処理
            let holeId;
            let pTdHole;
            [intRow, intCol, pTr, pTdHole] = rowcolPosition(playerDirection, rowInx, colInx, pTr, pTd);
            // 新規穴、継続穴処理
            if( intRow != -1 && intCol != -1){
                intTarget = heiankyoData[intRow][intCol];
                holeId = IdSeparator + intRow.toString() + IdSeparator + intCol.toString();
                if(intTarget == Space){
                    // 穴数は10個まで、11個以上は掘らせない（空きスロットがある場合のみ新規作成）
                    let activeHoleCount = holeIdArray.filter(function(id){ return id !== Zero; }).length;
                    if(activeHoleCount >= HoleMax) return;
                    // 穴が掘れる
                    let newHole = false;
                    for(let i = 0; i < holeIdArray.length; i++){
                        if(holeIdArray[i] == Zero){
                            holeIdArray[i] = holeId;
                            holeSizeArray[i] = Zero;
                            newHole = true;
                            holeExtinctionTimerArray[i] = ExtinctionTime;
                            break;
                        }
                    }
                    if(newHole){
                        heiankyoData[intRow][intCol] = Hole;
                        let holeImg = document.createElement('img');
                        holeImg.setAttribute('id', holeId);
                        holeImg.setAttribute('class', 'holesg');
                        holeImg.setAttribute('style', HoleStyle[0]);
                        holeImg.src = HoleImageSrc;
                        pTdHole.appendChild(holeImg);
                    }
                } else if(intTarget == Hole){
                    // 前の穴だけ掘る
                    for(let i = 0; i < holeIdArray.length; i++){
                        if(holeIdArray[i] == holeId){
                            let size = holeSizeArray[i];
                            if(size < 4){
                                size = size + 1;
                                holeSizeArray[i] = size;
                                // 掘り進めたタイミングで自然消滅タイマーをリフレッシュ
                                holeExtinctionTimerArray[i] = ExtinctionTime;
                                let holeImg = document.getElementById(holeId);
                                if (holeImg) holeImg.setAttribute('style', HoleStyle[size]);
                            }
                            break;
                        }
                    }
                }
            }
        } else if(action == 'z' || action == 'Z'){
            // 穴埋め処理
            let holeId;
            let pTdHole;
            [intRow, intCol, pTr, pTdHole] = rowcolPosition(playerDirection, rowInx, colInx, pTr, pTd);
            // 穴を埋め処理
            if( intRow != -1 && intCol != -1){
                intTarget = heiankyoData[intRow][intCol];
                holeId = IdSeparator + intRow.toString() + IdSeparator + intCol.toString();
                if(intTarget == ZombiHole){
                    // ゾンビ穴を埋める
                    for(let i = 0; i < holeIdArray.length; i++){
                        if(holeIdArray[i] == holeId){
                            let zombiId = zombiCatchedArray[i];
                            let size = holeSizeArray[i];
                            if(size > 0){
                                size = size - 1;
                                holeSizeArray[i] = size;
                                let holeImg = document.getElementById(holeId);
                                if (holeImg) holeImg.setAttribute('style', HoleStyle[size]);
                                let zombi = document.getElementById(zombiId);
                                if (zombi) zombi.setAttribute('style', HoleStyle[size]);
                            } else {
                                // 埋め終わった
                                // 穴画像の削除
                                let holeImg = document.getElementById(holeId);
                                if (holeImg) holeImg.parentNode.removeChild(holeImg);
                                // ゾンビ画像削除
                                let zombi = document.getElementById(zombiId);
                                if (zombi) zombi.parentNode.removeChild(zombi);
                                // 得点
                                score = score + zombiCatchedTimerArray[i] * 10;
                                let scoreDisplay = document.getElementById('scoreText');
                                scoreDisplay.innerText = " 得点：" + score;
                                // ゾンビ犬減
                                zombiCounter = zombiCounter - 1;
                                let counter = document.getElementById('playerCountText');
                                counter.innerText = "守り犬数：" + playerCounter + " ゾンビ犬数：" + zombiCounter;
                                holeIdArray[i] = Zero;
                                holeSizeArray[i] = Zero;
                                holeExtinctionTimerArray[i] = Zero;
                                zombiCatchedArray[i] = Zero;
                                zombiCatchedTimerArray[i] = Zero;
                                heiankyoData[intRow][intCol] = Space;
                                if(zombiCounter <= 0){
                                    // ゾンビ移動停止
                                    stopGameLoop();
                                    // プレーヤー移動不許可
                                    playerStop = true;

                                    // 次のステージがあるか判定してクリア演出を表示（最終ステージオーバーフロー防止チェック付き）
                                    let nextStage = Number(dataNumber.value) + 1;
                                    let isAllClear = (nextStage > heiankyoDataArray.length);
                                    showClearEffect(dataNo, isAllClear);

                                    if (!isAllClear) {
                                        // クリア演出を一定時間見せてから次ステージへ進む
                                        clearTimeoutId = setTimeout(function(){
                                            clearTimeoutId = null;
                                            dataNumber.value = nextStage;
                                            // プレーヤー残数が0ならゲームを開始しない
                                            if(playerCounter > 0){
                                                drawingTable();
                                                // 次ステージはそのままシームレスに開始
                                                playerStop = false;
                                                let startButton = document.getElementById('start');
                                                startButton.disabled = true;
                                                startGameLoop();
                                            }
                                        }, StageClearWaitTimer);
                                    } else {
                                        // 全ステージクリア時はSTARTボタンを再有効化し、フィナーレ演出を維持
                                        let startButton = document.getElementById('start');
                                        startButton.disabled = false;
                                    }
                                }
                            }
                            break;
                        }
                    }
                } else if(intTarget == Hole){
                    // 穴を埋める
                    for(let i = 0; i < holeIdArray.length; i++){
                        if(holeIdArray[i] == holeId){
                            let size = holeSizeArray[i];
                            if(size > 0){
                                size = size - 1;
                                holeSizeArray[i] = size;
                                let holeImg = document.getElementById(holeId);
                                if (holeImg) holeImg.setAttribute('style', HoleStyle[size]);
                            } else {    // size = 0
                                holeIdArray[i] = Zero;
                                holeSizeArray[i] = Zero;
                                holeExtinctionTimerArray[i] = Zero;
                                heiankyoData[intRow][intCol] = Space;
                                // 穴画像の削除
                                let holeImg = document.getElementById(holeId);
                                if (holeImg) holeImg.parentNode.removeChild(holeImg);
                            }
                            break;
                        }
                    }
                }
            }
        }
    }
}

// プレーヤーの画像向き
function actionImage(action){
    let src = "";
    if(action == 'ArrowRight') src = PlayerRightImageSrc;
    if(action == 'ArrowLeft') src = PlayerLeftImageSrc;
    if(action == 'ArrowUp') src = PlayerUpImageSrc;
    if(action == 'ArrowDown') src = PlayerDownImageSrc;
    return src;
}

// 捕まったときのプレーヤー縮小表示
function playerDead(){
    playerReduction = playerReduction - 1;
    let player = document.getElementById('player');
    if (playerReduction >= 0) {
        // 40px(3) → 30px(2) → 20px(1) → 10px(0) の順で縮小表示
        if (player) player.setAttribute('style', HoleStyle[playerReduction]);
        return;
    }

    // 縮小完了（playerReduction < 0）でプレーヤー画像削除
    if (player) player.parentNode.removeChild(player);
    // プレーヤー数減
    playerCounter = playerCounter - 1;
    // 残プレーヤー数
    let counter = document.getElementById('playerCountText');
    counter.innerText = "守り犬数：" + playerCounter + " ゾンビ犬数：" + zombiCounter;
    if(playerCounter <= 0){
        // ゲームオーバー
        stopGameLoop();
        // ゲームオーバー演出を表示
        showGameOverEffect(dataNo);
        // ゲームオーバー後もSTARTボタンからリトライできるよう有効化
        let startButton = document.getElementById('start');
        startButton.disabled = false;
        return;
    }

    // 新しいプレーヤーをどこかに設定する
    // どこかの空白にプレーヤー配置
    let totalSpace = spaceCounter();
    if (totalSpace <= 0) {
        // 万が一空白マスが無い場合は安全にループ停止
        stopGameLoop();
        return;
    }
    let k = getRandomInt(1, totalSpace);
    for(let i = 0; i < maxRow; i++){
        for(let j = 0; j < maxCol; j++){
            if(heiankyoData[i][j] == Space){
                k = k - 1;
                if(k == 0){
                    heiankyoData[i][j] = Player;
                    let idString = i.toString() + IdSeparator + j.toString();
                    let cell = document.getElementById(idString);
                    let playerImg = document.createElement('img');
                    playerImg.setAttribute('id', 'player');
                    playerImg.setAttribute('class', 'playersg');
                    playerImg.src = PlayerRightImageSrc;    // 右向き
                    cell.appendChild(playerImg);
                    // プレーヤーがどっち向きか
                    playerDirection = Direction[1];     // 'ArrowRight'

                    // プレーヤー移動許可 (rAFループが自動的にゾンビ移動へ戻ります)
                    playerStop = false;
                    playerReduction = HoleStyle.length - 1;
                    // 次フレームのtimestampを基準にゾンビ移動カウントを再開
                    lastZombiTime = 0;
                    return;
                }
            }
        }
    }
}

// 穴自然消滅、ゾンビ移動
function movingZombi(){
    // 穴自然消滅処理（ゾンビが落ちている穴は脱出タイマーで管理するため、空き穴のみ自然消滅対象）
    for(let i = 0; i < maxRow; i++){
        for(let j = 0; j < maxCol; j++){
            let holeId = IdSeparator + i.toString() + IdSeparator + j.toString();
            let holeIndex = holeIdArray.indexOf(holeId);
            if(holeIndex > -1 && heiankyoData[i][j] == Hole){
                holeExtinctionTimerArray[holeIndex] = holeExtinctionTimerArray[holeIndex] - 1;
                if(holeExtinctionTimerArray[holeIndex] <= Zero){
                    holeIdArray[holeIndex] = Zero;
                    holeSizeArray[holeIndex] = Zero;
                    // 【修正】ループ変数 i ではなく穴の配列インデックス holeIndex のタイマーを初期化
                    holeExtinctionTimerArray[holeIndex] = Zero;
                    heiankyoData[i][j] = Space;
                    // 穴画像の削除
                    let holeImg = document.getElementById(holeId);
                    if (holeImg) holeImg.parentNode.removeChild(holeImg);
                }
            }
        }
    }
    // ゾンビ移動処理
    for(let k = 1; k <= zombiInitialvalue; k++){
        let zombiId = 'zombi' + k;
        let zombi = document.getElementById(zombiId);   // 無ければnullを返す

        if(zombi != null){
            let pTd = zombi.parentNode;
            let colInx = pTd.cellIndex;
            let pTr = pTd.parentNode;
            let rowInx = pTr.rowIndex;
            let intTarget;
            let intRow;
            let intCol;

            // ゾンビが穴に落ちていたら動かさない
            let zombiIndex = zombiCatchedArray.indexOf(zombiId);
            if(zombiIndex > -1){
                // 制限時間で穴から抜け出す処理
                zombiCatchedTimerArray[zombiIndex] = zombiCatchedTimerArray[zombiIndex] - 1;
                if(zombiCatchedTimerArray[zombiIndex] <= Zero){
                    let holeId = IdSeparator + rowInx.toString() + IdSeparator + colInx.toString();
                    holeIdArray[zombiIndex] = Zero;
                    holeSizeArray[zombiIndex] = Zero;
                    holeExtinctionTimerArray[zombiIndex] = Zero;
                    zombiCatchedArray[zombiIndex] = Zero;
                    zombiCatchedTimerArray[zombiIndex] = Zero;
                    heiankyoData[rowInx][colInx] = Zombi;
                    // 穴画像の削除
                    let holeImg = document.getElementById(holeId);
                    if (holeImg) holeImg.parentNode.removeChild(holeImg);
                    // ゾンビ大きさを元に戻す
                    zombi.setAttribute('style', HoleStyle[4]);
                } else {
                    continue;
                }
            }

            // ゾンビ移動処理（本家式：直進優先＋Uターン禁止）
            let action = whereZombi(zombi, k);     // 予め動ける方向を決める、動かない場合もあるけど。。。
            if(!action) continue;  // 移動できないゾンビは飛ばす

            let holeId;
            let pTdZombi;
            [intRow, intCol, pTr, pTdZombi] = rowcolPosition(action, rowInx, colInx, pTr, pTd);
            // ゾンビの移動先がプレーヤー、穴
            if( intRow != -1 && intCol != -1){
                intTarget = heiankyoData[intRow][intCol];
                if(intTarget == Space || intTarget == Player || intTarget == Hole){
                    // 現在のゾンビ位置を空白にする
                    heiankyoData[rowInx][colInx] = Space;
                    // 移動後ゾンビ位置を保存
                    heiankyoData[intRow][intCol] = Zombi;
                    // ゾンビ画像削除
                    zombi.parentNode.removeChild(zombi);
                    // ゾンビ移動可能
                    let zombiImg = document.createElement('img');
                    zombiImg.setAttribute('id', zombiId);
                    zombiImg.setAttribute('class', 'zombisg');
                    zombiImg.src = ZombiDogImageSrc;
                    pTdZombi.appendChild(zombiImg);
                    if(intTarget == Player){
                        // プレーヤー移動不許可 (rAFループが自動的に playerDead アニメーションへ切り替わります)
                        playerStop = true;
                        // 捕まったゾンビ位置を保持
                        heiankyoData[intRow][intCol] = Zombi;
                        // 次フレームのtimestampを基準に縮小アニメーションを開始
                        lastPlayerDeadTime = 0;
                        // 捕獲されたターンに残りのゾンビが動かないようループを抜ける
                        break;
                    } else if(intTarget == Hole){
                        holeId = IdSeparator + intRow.toString() + IdSeparator + intCol.toString();
                        for(let i = 0; i < holeIdArray.length; i++){
                            if(holeIdArray[i] == holeId){
                                let size = holeSizeArray[i];
                                if(size < 4){
                                    holeIdArray[i] = Zero;
                                    holeSizeArray[i] = Zero;
                                    holeExtinctionTimerArray[i] = Zero;
                                    // 穴画像削除
                                    let holeImg = document.getElementById(holeId);
                                    if (holeImg) holeImg.parentNode.removeChild(holeImg);
                                    break;
                                } else {
                                    zombiCatchedArray[i] = zombiId;
                                    zombiCatchedTimerArray[i] = GetOutTime;
                                    heiankyoData[intRow][intCol] = ZombiHole;
                                    break;
                                }
                            }
                        }
                    }
                } else if(intTarget == ZombiHole){
                    // ゾンビ救出
                    // ゾンビが進む方向にゾンビ穴があった場合には、穴を消滅させる
                    // 助けた（移動しようとしてる）ゾンビは進ませない
                    holeId = IdSeparator + intRow.toString() + IdSeparator + intCol.toString();
                    for(let i = 0; i < holeIdArray.length; i++){
                        if(holeIdArray[i] == holeId){
                            // 配列クリア前に、穴に落ちていた側のゾンビを取得して大きさを元に戻す
                            let trappedZombi = document.getElementById(zombiCatchedArray[i]);
                            if (trappedZombi) trappedZombi.setAttribute('style', HoleStyle[4]);

                            holeIdArray[i] = Zero;
                            holeSizeArray[i] = Zero;
                            holeExtinctionTimerArray[i] = Zero;
                            zombiCatchedArray[i] = Zero;
                            zombiCatchedTimerArray[i] = Zero;
                            heiankyoData[intRow][intCol] = Zombi;
                            // 穴画像削除
                            let holeImg = document.getElementById(holeId);
                            if (holeImg) holeImg.parentNode.removeChild(holeImg);
                            break;
                        }
                    }
                }
            }
        }
    }
}

// 乱数（min～maxの整数）
function getRandomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1) + min);
}

// ゾンビの移動先決定（本家式：直進優先＋行き止まり以外はUターン禁止）
// zombiDirection   k：zombi ID（1始まり）
function whereZombi(zombi, k){
    let pTd = zombi.parentNode;
    let colInx = pTd.cellIndex;
    let pTr = pTd.parentNode;
    let rowInx = pTr.rowIndex;

    // kが未指定でもzombi.id（"zombi1"など）から安全にインデックスを取得
    let idx = (typeof k === 'number') ? (k - 1) : (parseInt(zombi.id.replace('zombi', ''), 10) - 1);
    let dir = zombiDirection[idx];
    let dirIdx = Direction.indexOf(dir);
    let action = '';

    // 1. 初回移動（方向未定：null / undefined）のときは、進める方向からランダムに決定
    if(dirIdx === -1){
        let candidates = [];
        for(let i = 0; i < Direction.length; i++){
            if(movingCheck(rowInx, colInx, DirOffset[i][0], DirOffset[i][1])){
                candidates.push(Direction[i]);
            }
        }
        if(candidates.length === 0) return '';  // 四方を囲まれて動けない
        action = candidates[getRandomInt(0, candidates.length - 1)];
        zombiDirection[idx] = action;
        return action;
    }

    // 2. 現在の進行方向から「直進・右折・左折・逆方向（Uターン）」のインデックスを算出
    let rightIdx = (dirIdx + 1) % 4;    // 右折
    let backIdx  = (dirIdx + 2) % 4;    // Uターン（逆方向）
    let leftIdx  = (dirIdx + 3) % 4;    // 左折

    let candidates = [];

    // 直進できるなら、直進優先の重み（StraightWeight個）だけ候補に追加
    if(movingCheck(rowInx, colInx, DirOffset[dirIdx][0], DirOffset[dirIdx][1])){
        for(let w = 0; w < StraightWeight; w++){
            candidates.push(Direction[dirIdx]);
        }
    }
    // 右折できるなら候補に追加
    if(movingCheck(rowInx, colInx, DirOffset[rightIdx][0], DirOffset[rightIdx][1])){
        candidates.push(Direction[rightIdx]);
    }
    // 左折できるなら候補に追加
    if(movingCheck(rowInx, colInx, DirOffset[leftIdx][0], DirOffset[leftIdx][1])){
        candidates.push(Direction[leftIdx]);
    }

    // 3. 前・右・左のいずれかに進める場合はそこから抽選（Uターン禁止）
    if(candidates.length > 0){
        action = candidates[getRandomInt(0, candidates.length - 1)];
        zombiDirection[idx] = action;
        return action;
    }

    // 4. 前・右・左すべて塞がっているときだけUターンを許可
    if(movingCheck(rowInx, colInx, DirOffset[backIdx][0], DirOffset[backIdx][1])){
        action = Direction[backIdx];
        zombiDirection[idx] = action;
        return action;
    }

    // 四方を完全に囲まれて動けない場合（向きは維持して待機）
    return '';
}

// true:移動可能 false:移動不可
function movingCheck(rowInx, colInx, r, c){
    let intRow = rowInx + r;
    let intCol = colInx + c;
    if(intRow < 0 || intRow >= maxRow || intCol < 0 || intCol >= maxCol){
        return false;
    }
    let intTarget = heiankyoData[intRow][intCol];
    if(intTarget == Space || intTarget == Player || intTarget == Hole || intTarget == ZombiHole){
        return true;
    }
    return false;
}

// プレーヤー、ゾンビの移動先位置取得
// ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']
function rowcolPosition(arrow, rowInx, colInx, pTr, pTd){
    let intRow = -1;
    let intCol = -1;
    if(arrow == 'ArrowRight'){
        intRow = rowInx;
        intCol = colInx + 1;
        pTd = pTd.nextSibling;
    }
    if(arrow == 'ArrowLeft'){
        intRow = rowInx;
        intCol = colInx - 1;
        pTd = pTd.previousSibling;
    }
    if(arrow == 'ArrowUp'){
        intRow = rowInx - 1;
        intCol = colInx;
        pTr = pTr.previousSibling;
        if(!pTr) return [-1, -1, pTr, pTd];
        pTd = pTr.firstChild;
        for(let i = 0; i < colInx; i++){
            pTd = pTd.nextSibling;
        }
    }
    if(arrow == 'ArrowDown'){
        intRow = rowInx + 1;
        intCol = colInx;
        pTr = pTr.nextSibling;
        if(!pTr) return [-1, -1, pTr, pTd];
        pTd = pTr.firstChild;
        for(let i = 0; i < colInx; i++){
            pTd = pTd.nextSibling;
        }
    }
    return [intRow, intCol, pTr, pTd];
}

// キーが押されたとき
function keyDown(event){
    let strArrow = event.key;
    // ゲーム操作キーのときだけ標準動作（スクロール等）を抑制し、F5等のブラウザ操作は妨げない
    if(ControlKeys.indexOf(strArrow) > -1){
        event.preventDefault();
        arrowAction(strArrow);
    }
}

// ボタンアクション設定
function makeButtonAction(){
    // スタート（待機中からゲーム開始。ゲームオーバー／全クリア後は残機・得点を初期化して再スタート）
    let startButton = document.getElementById('start');
    startButton.addEventListener('click', function(event){
        startButton.blur();
        if(playerCounter <= 0 || zombiCounter <= 0){
            // 全ステージクリア後ならステージ1へ戻す
            if(zombiCounter <= 0 && Number(dataNumber.value) >= heiankyoDataArray.length){
                dataNumber.value = "1";
            }
            playerCounter = PlayerCount;
            score = 0;
            drawingTable();
        }
        playerStop = false;
        startButton.disabled = true;
        startGameLoop();
    });

    // やり直す（残機・得点を初期値に戻し、選択中の問題を初期配置でSTART待ちにする）
    let resetButton = document.getElementById('reset');
    resetButton.addEventListener('click', function(event){
        resetButton.blur();
        playerCounter = PlayerCount;
        score = 0;
        drawingTable();
    });

    // イベント取得用ボタンオブジェクト取得
    let leftButton = document.getElementById('lbtn');
    let upButton = document.getElementById('ubtn');
    let downButton = document.getElementById('dbtn');
    let rightButton = document.getElementById('rbtn');

    // 左
    leftButton.addEventListener('click', function(event){
        arrowAction('ArrowLeft');
    });
    // 上
    upButton.addEventListener('click', function(event){
        arrowAction('ArrowUp');
    });
    // 下
    downButton.addEventListener('click', function(event){
        arrowAction('ArrowDown');
    });
    // 右
    rightButton.addEventListener('click', function(event){
        arrowAction('ArrowRight');
    });

    let digButton = document.getElementById('dig');
    let buryButton = document.getElementById('bury');
    let turnrightButton = document.getElementById('turnright');
    let turnleftButton = document.getElementById('turnleft');

    // 掘る
    digButton.addEventListener('click', function(event){
        arrowAction('X');
    });
    // 埋める
    buryButton.addEventListener('click', function(event){
        arrowAction('Z');
    });
    // 向きを変える（右回り：時計回り＋1）
    turnrightButton.addEventListener('click', function(event){
        arrowAction('A');
    });
    // 向きを変える（左回り：反時計回り－1）
    turnleftButton.addEventListener('click', function(event){
        arrowAction('S');
    });
}

// 平安京の動的作成
function makeTable(parentId){
    // 平安京の作成開始
    let rows = [];
    let table = document.createElement('table');
    table.setAttribute('id', 'heiankyo');

    // 平安京に2次元配列の要素を格納
    let k = 0;
    for(let i = 0; i < maxRow; i++){
        rows.push(table.insertRow(-1));
        for(let j = 0; j < maxCol; j++){
            let cell = rows[i].insertCell(-1);
            // 空間の設定
            let idString = i.toString() + IdSeparator + j.toString();
            cell.setAttribute('id', idString);
            cell.style.backgroundColor = 'lightgray';
            cell.setAttribute('class', 'psg');  // 画像表示のため、すべてのセルに設定する

            let intTarget = heiankyoData[i][j];
            // レンガ壁
            if( intTarget == RengaWall){
                let wallImg = document.createElement('img');
                wallImg.setAttribute('class', 'wallsg');
                wallImg.src = RengaImageSrc;
                cell.appendChild(wallImg);
            }
            // ゾンビ
            if( intTarget == Zombi){
                k = k + 1;  // 1から始まる
                let zombiImg = document.createElement('img');
                zombiImg.setAttribute('id', 'zombi' + k.toString());    // zombiId設定
                zombiImg.setAttribute('class', 'zombisg');
                zombiImg.src = ZombiDogImageSrc;
                cell.appendChild(zombiImg);
                zombiCounter = k;     // ゾンビ残数
                zombiInitialvalue = zombiCounter;   // 開始時ゾンビ数
                zombiDirection.push(null);          // 初期進行方向は未定
            }
            // プレーヤー
            if( intTarget == Player){
                let playerImg = document.createElement('img');
                playerImg.setAttribute('id', 'player');
                playerImg.setAttribute('class', 'playersg');
                playerImg.src = PlayerRightImageSrc;    // 右向き
                cell.appendChild(playerImg);
                // プレーヤーがどっち向きか
                playerDirection = Direction[1];     // 'ArrowRight'
            }
        }
    }
    // 指定したdiv要素に迷路を加える
    document.getElementById(parentId).appendChild(table);

    // 得点
    let scoreDisplay = document.getElementById('scoreText');
    scoreDisplay.innerText = " 得点：" + score;
    // プレーヤー数
    let counter = document.getElementById('playerCountText');
    counter.innerText = "守り犬数：" + playerCounter + " ゾンビ犬数：" + zombiCounter;
}

// HTML読み込み後、自動実行
function onLoad(){
    // セレクトボックスの選択肢を全ステージ分動的生成
    dataNumber.innerHTML = '';
    for(let i = 0; i < heiankyoDataArray.length; i++){
        let option = document.createElement("option");
        option.text = (i + 1).toString();
        option.value = (i + 1).toString();
        // selectタグの子要素にoptionタグを追加する
        dataNumber.appendChild(option);
    }

    // ボタンアクション設定
    makeButtonAction();

    // 迷路の動的作成（STARTボタン押下待ち状態で表示）
    if(playerCounter > 0){
        drawingTable();
    }
}

// 問題表示
function drawingTable(){
    // ゲームオーバーイメージエリア削除
    let parent = document.getElementById('gameoverImage');
    while(parent.firstChild){
      parent.removeChild(parent.firstChild);
    }

    // クリアイメージエリア削除
    parent = document.getElementById('clearImage');
    while(parent.firstChild){
      parent.removeChild(parent.firstChild);
    }

    // 描画エリア削除
    parent = document.getElementById('mainScreen');
    while(parent.firstChild){
      parent.removeChild(parent.firstChild);
    }

    // 初期化
    resetData();

    // 問題設定
    dataNo = parseFloat(dataNumber.value);
    heiankyoData = JSON.parse(JSON.stringify(heiankyoDataArray[dataNo - 1]));
    maxRow = heiankyoData.length;
    maxCol = heiankyoData[0].length;

    // 問題の動的作成
    makeTable('mainScreen');

    // 表示サイズの計算
    zoomCalc();
}

// 空間の数
function spaceCounter(){
    let count = 0;
    for(let i = 0; i < maxRow; i++){
        for(let j = 0; j < maxCol; j++){
            if(heiankyoData[i][j] == Space) count = count + 1;
        }
    }
    return count;
}

// ゲームオーバー演出表示（赤いオーラ・舞い落ちる灰・重厚な落下画像・結果バッジを生成）
function showGameOverEffect(stageNo){
    let gi = document.getElementById('gameoverImage');
    while(gi.firstChild){
        gi.removeChild(gi.firstChild);
    }
    gi.classList.remove('show');

    // 背後に脈打つ深紅のオーラ
    let aura = document.createElement('div');
    aura.setAttribute('class', 'gameover_aura');
    gi.appendChild(aura);

    // 舞い落ちる灰・火の粉レイヤー
    let ashLayer = document.createElement('div');
    ashLayer.setAttribute('class', 'gameover_ash_layer');
    const ashColors = ['#ff2a4b', '#ff6b6b', '#b00020', '#888888', '#d9d9d9'];
    let ashCount = 26;
    for(let i = 0; i < ashCount; i++){
        let piece = document.createElement('span');
        piece.setAttribute('class', 'gameover_ash_piece');
        piece.style.left = (Math.random() * 100).toFixed(1) + '%';
        piece.style.backgroundColor = ashColors[i % ashColors.length];
        piece.style.animationDuration = (2.2 + Math.random() * 2.0).toFixed(2) + 's';
        piece.style.animationDelay = (-Math.random() * 2.0).toFixed(2) + 's';
        piece.style.setProperty('--drift', Math.round((Math.random() - 0.5) * 60) + 'px');
        ashLayer.appendChild(piece);
    }
    gi.appendChild(ashLayer);

    // 中央コンテンツ（ステージ表示＋ゲームオーバー画像＋スコア＋案内）
    let content = document.createElement('div');
    content.setAttribute('class', 'gameover_content');

    let banner = document.createElement('div');
    banner.setAttribute('class', 'gameover_banner');
    banner.innerText = 'STAGE ' + stageNo;
    content.appendChild(banner);

    let gimg = document.createElement('img');
    gimg.setAttribute('id', 'goimage');
    gimg.src = GameoverImageSrc;
    content.appendChild(gimg);

    let scoreBadge = document.createElement('div');
    scoreBadge.setAttribute('class', 'gameover_score');
    scoreBadge.innerText = 'SCORE : ' + score;
    content.appendChild(scoreBadge);

    let sub = document.createElement('div');
    sub.setAttribute('class', 'gameover_subtext');
    sub.innerText = 'STARTボタンでリトライできます';
    content.appendChild(sub);

    gi.appendChild(content);

    // 表示クラスを付与して演出を開始
    gi.classList.add('show');
}

// クリア演出表示（後光・紙吹雪・ポップイン画像・スコアバッジを生成）
function showClearEffect(stageNo, isAllClear){
    let ci = document.getElementById('clearImage');
    while(ci.firstChild){
        ci.removeChild(ci.firstChild);
    }
    ci.classList.remove('show', 'all_clear');

    // 回転する後光
    let sunburst = document.createElement('div');
    sunburst.setAttribute('class', 'clear_sunburst');
    ci.appendChild(sunburst);

    // 紙吹雪レイヤー
    let confettiLayer = document.createElement('div');
    confettiLayer.setAttribute('class', 'confetti_layer');
    const confettiColors = ['#ffd700', '#ff4d6d', '#4cc9f0', '#80ed99', '#ff9f1c', '#ffffff'];
    let confettiCount = isAllClear ? 42 : 24;
    for(let i = 0; i < confettiCount; i++){
        let piece = document.createElement('span');
        piece.setAttribute('class', 'confetti_piece');
        piece.style.left = (Math.random() * 100).toFixed(1) + '%';
        piece.style.backgroundColor = confettiColors[i % confettiColors.length];
        piece.style.animationDuration = (1.6 + Math.random() * 1.6).toFixed(2) + 's';
        piece.style.animationDelay = (-Math.random() * 1.5).toFixed(2) + 's';
        piece.style.setProperty('--drift', Math.round((Math.random() - 0.5) * 80) + 'px');
        confettiLayer.appendChild(piece);
    }
    ci.appendChild(confettiLayer);

    // 中央コンテンツ（見出し＋クリア画像＋スコア）
    let content = document.createElement('div');
    content.setAttribute('class', 'clear_content');

    let banner = document.createElement('div');
    banner.setAttribute('class', 'clear_banner');
    banner.innerText = isAllClear
        ? '★ ALL STAGE CLEAR!! ★'
        : 'STAGE ' + stageNo + ' CLEAR!!';
    content.appendChild(banner);

    let cimg = document.createElement('img');
    cimg.setAttribute('id', 'cimage');
    cimg.src = ClearImageSrc;
    content.appendChild(cimg);

    let scoreBadge = document.createElement('div');
    scoreBadge.setAttribute('class', 'clear_score');
    scoreBadge.innerText = 'SCORE : ' + score;
    content.appendChild(scoreBadge);

    // 全ステージクリア時のみ再挑戦の案内テキストを表示
    if(isAllClear){
        let sub = document.createElement('div');
        sub.setAttribute('class', 'clear_subtext');
        sub.innerText = 'STARTボタンで最初からあそべます';
        content.appendChild(sub);
    }

    ci.appendChild(content);

    // 表示クラスを付与（全ステージクリア時は専用スタイルを追加）
    if(isAllClear){
        ci.classList.add('all_clear');
    }
    ci.classList.add('show');
}

// 初期化
function resetData(){
    // ゾンビ移動ループ停止
    stopGameLoop();

    // クリア待機タイマーが動いていればキャンセル
    if(clearTimeoutId !== null){
        clearTimeout(clearTimeoutId);
        clearTimeoutId = null;
    }

    // ゾンビ残数
    zombiCounter = 0;
    zombiInitialvalue = 0;

    // ゾンビが進んでいる方向をリセット
    zombiDirection = [];

    // プレーヤー縮小表示フラグリセット（START押下まで操作をロック）
    playerReduction = HoleStyle.length - 1;
    playerStop = true;

    // 穴関連初期化
    holeIdArray = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    holeSizeArray = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    holeExtinctionTimerArray = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    zombiCatchedArray = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    zombiCatchedTimerArray = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

    // ゲームオーバー画像非表示・演出リセット
    let gi = document.getElementById('gameoverImage');
    gi.classList.remove('show');
    gi.style.display = '';

    // クリア画像非表示・演出リセット
    let ci = document.getElementById('clearImage');
    ci.classList.remove('show', 'all_clear');
    ci.style.display = '';

    // ボタンの有効化
    let startButton = document.getElementById('start');
    startButton.disabled = false;
}

// 表示倍率計算（スマホ縦・横画面対応およびscale縮小後の余白・横スクロール解消）
function zoomCalc(){
    // データ未読み込み時のリサイズ発火をガード
    if(!heiankyoData || !heiankyoData.length || !heiankyoData[0]) return;

    let cellhaba = 50;
    let mainScreen = document.getElementById('mainScreen');
    let boardWrapper = document.getElementById('boardWrapper');
    let mainTable = document.getElementById('main_table');
    let fixedFooter = document.querySelector('.fixed_footer');

    // 実際のヘッダー・下部固定フッターの高さを取得して表示可能領域を計算
    let headerH = mainTable ? mainTable.offsetHeight : 0;
    let footerH = fixedFooter ? fixedFooter.offsetHeight : 130;

    // 表示サイズの計算（左右にわずかな余白を確保）
    let bw = Math.max(document.documentElement.clientWidth - 16, 160);
    // スマホ横画面など高さが極端に狭い場合でもマイナスにならないよう最小表示高さを確保
    let availableH = window.innerHeight - headerH - footerH - 16;
    let bh = availableH > 160 ? availableH : Math.max(window.innerHeight - footerH - 16, 160);

    let gridw = heiankyoData[0].length * cellhaba;
    let gridh = heiankyoData.length * cellhaba;

    // 縦横それぞれに収まる最大倍率を算出（等倍1.0を上限、極小化を防ぐため0.25を下限）
    zoom = Math.min(bw / gridw, bh / gridh, 1.0);
    if(zoom < 0.25) zoom = 0.25;

    // 元サイズを固定した上でscale縮小し、親ラッパーに縮小後の実サイズを設定して余白を解消
    mainScreen.style.width = gridw.toString() + 'px';
    mainScreen.style.height = gridh.toString() + 'px';
    mainScreen.style.transformOrigin = 'top left';
    mainScreen.style.transform = 'scale(' + zoom.toString() + ',' + zoom.toString() + ')';

    let scaledW = Math.ceil(gridw * zoom);
    let scaledH = Math.ceil(gridh * zoom);
    if (boardWrapper) {
        boardWrapper.style.width = scaledW.toString() + 'px';
        boardWrapper.style.height = scaledH.toString() + 'px';
    }

    // ゲームオーバーイメージ・クリアイメージはそれぞれshowGameOverEffect()/showClearEffect()と
    // CSSの割合指定で自動リサイズされるため、ここでの個別生成は不要
}

// 平安京エイリアンマップデータ表示(デバッグ用)
function checkData(){
    let si = document.getElementById('checkmap');
    while(si.firstChild){
        si.removeChild(si.firstChild);
    }
    for(let i = maxRow - 1; i >= 0; i--){
        si.insertAdjacentHTML("afterbegin", "<div>" + heiankyoData[i] + "</div>");
    }
    si.insertAdjacentHTML("beforeend", "<div>" + holeIdArray + "</div>");
    si.insertAdjacentHTML("beforeend", "<div>" + holeSizeArray + "</div>");
    si.insertAdjacentHTML("beforeend", "<div>" + holeExtinctionTimerArray + "</div>");
    si.insertAdjacentHTML("beforeend", "<div>" + zombiCatchedArray + "</div>");
    si.insertAdjacentHTML("beforeend", "<div>" + zombiCatchedTimerArray + "</div>");
}
