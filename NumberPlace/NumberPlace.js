// ==================================================
// 定数・グローバル変数定義
// ==================================================
const OuterThickness = 1;               // マス外枠の線の太さ(px)
const DivisionThickness = 4;            // 3×3ブロック区切り線の太さ(px)
const NumberMojiSize = '40';            // 固定数字のフォントサイズ(px)
const IdSeparator = '#';                // セルIDの行・列区切り文字
const SuccessImageSrc = '../img/Success1.png'; // クリア時画像のパス

// 問題番号セレクトボックスと変更イベント設定
let dataNumber = document.getElementById("dataNumber");
dataNumber.addEventListener("change", drawingTable);

// 空き目安数セレクトボックスと変更イベント設定
let spaceNumber = document.getElementById("spaceNumber");
spaceNumber.addEventListener("change", setSpaceNumber);
let spaceNum = 30;

// 現在選択中の問題番号
let dataNo;

// 初期問題データ（最初から固定されているマスを判定するために保持）
let initialNumberData = [];

// 直前のヒントで埋まったマスの座標 { row, col }
let lastHintCell = null;

// 問題自動生成用のベース完成盤面
let numberBaseData = [];

// 各マスの候補数字を格納する2次元配列
let optionData = [];

// 画面表示のズーム倍率
let zoom = 1.0;

// クリア演出用のタイマーID・紙吹雪アニメーションID
let clearTimerId = null;
let confettiAnimationId = null;

// Webページのロード完了時に初期処理を実行
window.addEventListener("load", onLoad, false);


// ==================================================
// 基本ユーティリティ関数
// ==================================================

// セレクトボックスから空き目安数を取得して反映する
function setSpaceNumber(){
    spaceNum = parseFloat(spaceNumber.value);
}

// 乱数（min〜maxの整数）を返す
function getRandomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1) + min);
}

// 行・列のインデックス(0〜8)から3×3ブロック番号(0〜8)を返す
function getBoxNo(row, col){
    return Math.floor(row / 3) * 3 + Math.floor(col / 3);
}

// 問題生成中の誤操作を防ぐため、ボタンやセレクトボックスの有効／無効を切り替える
function setControlsDisabled(disabled){
    const ids = ['reset', 'hint', 'solver', 'generator', 'dataNumber', 'spaceNumber'];
    for(let i = 0; i < ids.length; i++){
        const el = document.getElementById(ids[i]);
        if(el) el.disabled = disabled;
    }
}


// ==================================================
// 問題自動生成（ジェネレーター）
// ==================================================

// 完成ベース盤面をシャッフルして穴を空け、ソルバーで解ける問題を生成する
function generator(){
    // 前回のヒント強調とクリア演出をクリア
    lastHintCell = null;
    hideClearEffect();

    // 元となる完成盤面データ
    numberBaseData = [
        [ 7, 2, 9, 6, 1, 8, 3, 5, 4 ],
        [ 1, 6, 4, 7, 3, 5, 2, 9, 8 ],
        [ 3, 5, 8, 9, 4, 2, 1, 7, 6 ],
        [ 5, 4, 1, 3, 2, 7, 6, 8, 9 ],
        [ 6, 3, 7, 5, 8, 9, 4, 1, 2 ],
        [ 8, 9, 2, 1, 6, 4, 5, 3, 7 ],
        [ 4, 1, 3, 8, 7, 6, 9, 2, 5 ],
        [ 9, 8, 6, 2, 5, 1, 7, 4, 3 ],
        [ 2, 7, 5, 4, 9, 3, 8, 6, 1 ]
    ];

    // 1. 数字の入替（行ごとに入れ替えをする）
    let loop1 = getRandomInt(2, 8);
    for(let k = 0; k < loop1; k++){
        let no1 = getRandomInt(1, 9);
        let no2 = getRandomInt(1, 9);
        if(no1 == no2){
            k--;
            continue;
        }
        let indx1;
        let indx2;
        for(let i = 0; i < 9; i++){
            for(let j = 0; j < 9; j++){
                if(numberBaseData[i][j] == no1){
                    indx1 = j;
                }
                if(numberBaseData[i][j] == no2){
                    indx2 = j;
                }
            }
            let temp1 = numberBaseData[i][indx1];
            numberBaseData[i][indx1] = numberBaseData[i][indx2];
            numberBaseData[i][indx2] = temp1;
        }
    }

    // 2. 数字の入替（列ごとに入れ替えをする）
    let loop2 = getRandomInt(2, 8);
    for(let k = 0; k < loop2; k++){
        let no1 = getRandomInt(1, 9);
        let no2 = getRandomInt(1, 9);
        if(no1 == no2){
            k--;
            continue;
        }
        let indx1;
        let indx2;
        for(let j = 0; j < 9; j++){
            for(let i = 0; i < 9; i++){
                if(numberBaseData[i][j] == no1){
                    indx1 = i;
                }
                if(numberBaseData[i][j] == no2){
                    indx2 = i;
                }
            }
            let temp1 = numberBaseData[indx1][j];
            numberBaseData[indx1][j] = numberBaseData[indx2][j];
            numberBaseData[indx2][j] = temp1;
        }
    }

    // 3. 行の交換（上段・中段・下段の3ブロック帯すべてを対象にシャッフル）
    let loop3 = 3;
    let row1;
    let row2;
    for(let k = 0; k < loop3; k++){
        let m = -3;
        for(let l = 0; l < 3; l++){
            m = m + 3;
            while(true){
                row1 = getRandomInt(m, m + 2);
                row2 = getRandomInt(m, m + 2);
                if(row1 != row2) break;
            }
            let temp1 = JSON.parse(JSON.stringify(getRowBaseData(row1)));
            let temp2 = JSON.parse(JSON.stringify(getRowBaseData(row2)));
            numberBaseData[row1] = temp2;
            numberBaseData[row2] = temp1;
        }
    }

    // 4. 列の交換（左段・中段・右段の3ブロック帯すべてを対象にシャッフル）
    let loop4 = 3;
    let col1;
    let col2;
    for(let k = 0; k < loop4; k++){
        let m = -3;
        for(let l = 0; l < 3; l++){
            m = m + 3;
            while(true){
                col1 = getRandomInt(m, m + 2);
                col2 = getRandomInt(m, m + 2);
                if(col1 != col2) break;
            }
            let temp1 = JSON.parse(JSON.stringify(getColBaseData(col1)));
            let temp2 = JSON.parse(JSON.stringify(getColBaseData(col2)));
            for(let i = 0; i < 9; i++){
                numberBaseData[i][col1] = temp2[i];
                numberBaseData[i][col2] = temp1[i];
            }
        }
    }

    // 5. 指定された空き目安数だけランダムに穴を空け、ソルバーで解けるか検証する
    let copyTemp = [];
    while(true){
        numberData = JSON.parse(JSON.stringify(numberBaseData));
        for(let k = 0; k < spaceNum; k++){
            let row = getRandomInt(0, 8);
            let col = getRandomInt(0, 8);
            if(numberData[row][col] == 0){
                k--;
                continue;
            }
            numberData[row][col] = 0;
        }
        // ソルバーで最後まで解ける場合のみ採用
        copyTemp = JSON.parse(JSON.stringify(numberData));
        if(loopSolver()){
            break;
        }
    }

    // 生成した問題を現在の盤面および初期盤面として保存
    numberData = JSON.parse(JSON.stringify(copyTemp));
    initialNumberData = JSON.parse(JSON.stringify(numberData));

    // 盤面を再描画
    reDrawingTable();
}

// ベースデータの指定行(0〜8)の配列を返す
function getRowBaseData(row){
    let rowData = [];
    for(let j = 0; j < 9; j++){
        rowData.push(numberBaseData[row][j]);
    }
    return rowData;
}

// ベースデータの指定列(0〜8)の配列を返す
function getColBaseData(col){
    let colData = [];
    for(let i = 0; i < 9; i++){
        colData.push(numberBaseData[i][col]);
    }
    return colData;
}


// ==================================================
// ソルバー・ヒント解析ロジック
// ==================================================

// 確定できるマスがなくなるか全マス埋まるまで solver() を繰り返す
function loopSolver(){
    let fixed;
    while(true){
        fixed = solver();
        if(!fixed){
            break;
        }

        // 未入力(0)のマスが残っているかチェック
        let loop = false;
        for(let i = 0; i < 9; i++){
            for(let j = 0; j < 9; j++){
                if(numberData[i][j] == 0) loop = true;
            }
        }
        if(loop == false) break;
    }

    // 全自動解答時はヒント強調を消して再描画する
    lastHintCell = null;
    reDrawingTable();
    return fixed;
}

// 盤面をスキャンし、論理的に確定できるマスを「1箇所だけ」埋めて再描画する（HINTボタン兼用）
function solver(){
    let fixed = false;

    // 全空きマスの候補値を計算（矛盾があれば false を返す）
    if(resetOptionData() == false) return false;

    // STEP1（裸のシングル）: そのマスに入る候補が1つしかないマスを確定する
    for(let i = 0; i < 9; i++){
        for(let j = 0; j < 9; j++){
            if(numberData[i][j] !== 0) continue;
            let temp = optionData[i][j].toString().replace(/^,+|,+$/g,'').replace(/,+/g,',');
            optionData[i][j] = temp;
            let op = temp.split(',');
            if(op.length == 1 && op[0] !== ""){
                numberData[i][j] = Number(op[0]);
                lastHintCell = { row: i, col: j }; // ヒント確定位置を記録
                fixed = true;
                reDrawingTable();
                return fixed;
            }
        }
    }

    // STEP2（隠れたシングル）: 行・列・ボックス内で「そこにしか入らない」数値を確定する
    for(let i = 0; i < 9; i++){
        for(let j = 0; j < 9; j++){
            if(numberData[i][j] !== 0) continue;
            let temp = optionData[i][j].toString().replace(/^,+|,+$/g,'').replace(/,+/g,',');
            optionData[i][j] = temp;
            let op = temp.split(',');
            if(op.length != 1){
                for(let k = 0; k < op.length; k++){
                    if(existRowOptionData(i, j, op[k]) == false || 
                       existColOptionData(i, j, op[k]) == false || 
                       existBoxOptionData(i, j, op[k]) == false){
                        numberData[i][j] = Number(op[k]);
                        lastHintCell = { row: i, col: j }; // ヒント確定位置を記録
                        fixed = true;
                        reDrawingTable();
                        return fixed;
                    }
                }
            }
        }
    }

    // 確定できなかった場合も再描画して終了
    reDrawingTable();
    return fixed;
}

// 全空きマスについて、同じ行・列・ボックスに存在しない数字を候補値として算出する
function resetOptionData(){
    optionData = Array.from({length: 9}, () => Array(9).fill(0));

    for(let i = 0; i < 9; i++){
        for(let j = 0; j < 9; j++){
            if(numberData[i][j] == 0){
                let rowData = getRowData(i);
                let rowNothingData = getNothingNum([1,2,3,4,5,6,7,8,9], rowData);
                let colData = getColData(j);
                let colNothingData = getNothingNum(rowNothingData, colData);
                let boxData = getBoxData(getBoxNo(i, j));
                let boxNothingData = getNothingNum(colNothingData, boxData);
                
                // 入れる候補が1つも残っていない場合は矛盾盤面と判定
                let validCheck = boxNothingData.filter(v => v !== undefined && v !== null);
                if(validCheck.length === 0){
                    return false;
                }
                optionData[i][j] = boxNothingData;
            } else {
                optionData[i][j] = numberData[i][j];
            }
        }
    }
    return true;
}

// 指定した行の他のマスに、候補値 num が存在するか判定する
function existRowOptionData(row, col, num){
    let bool = false;
    for(let j = 0; j < 9; j++){
        let op = optionData[row][j].toString().split(',');
        if(j == col) continue;
        for(let k = 0; k < op.length; k++){
            if(num == op[k]) bool = true;
        }
    }
    return bool;
}

// 指定した列の他のマスに、候補値 num が存在するか判定する
function existColOptionData(row, col, num){
    let bool = false;
    for(let i = 0; i < 9; i++){
        let op = optionData[i][col].toString().split(',');
        if(i == row) continue;
        for(let k = 0; k < op.length; k++){
            if(num == op[k]) bool = true;
        }
    }
    return bool;
}

// 指定した3×3ボックス内の他の空きマスに、候補値 num が存在するか判定する
function existBoxOptionData(row, col, num){
    let box = getBoxNo(row, col);
    let startRow = Math.floor(box / 3) * 3;
    let startCol = (box % 3) * 3;

    for(let i = startRow; i < startRow + 3; i++){
        for(let j = startCol; j < startCol + 3; j++){
            if(i == row && j == col) continue;
            if(numberData[i][j] !== 0) continue;
            let op = optionData[i][j].toString().split(',');
            if(op.includes(num.toString())) return true;
        }
    }
    return false;
}

// 候補配列 array から、すでに盤面にある数字配列 check の要素を除外して返す
function getNothingNum(array, check){
    let currentArray = [...array];
    for(let i = 0; i < check.length; i++){
        let targetNum = check[i];
        if (targetNum > 0) {
            let index = currentArray.indexOf(targetNum);
            if (index !== -1) {
                currentArray[index] = "";
            }
        }
    }
    return currentArray;
}

// 現在の盤面から指定行(0〜8)の配列を返す
function getRowData(row){
    let rowData = [];
    for(let j = 0; j < 9; j++){
        rowData.push(numberData[row][j]);
    }
    return rowData;
}

// 現在の盤面から指定列(0〜8)の配列を返す
function getColData(col){
    let colData = [];
    for(let i = 0; i < 9; i++){
        colData.push(numberData[i][col]);
    }
    return colData;
}

// 現在の盤面から指定ボックス(0〜8)の9マス分の配列を返す
function getBoxData(box){
    let boxData = [];
    let startRow = Math.floor(box / 3) * 3;
    let startCol = (box % 3) * 3;
    for(let i = startRow; i < startRow + 3; i++){
        for(let j = startCol; j < startCol + 3; j++){
            boxData.push(numberData[i][j]);
        }
    }
    return boxData;
}


// ==================================================
// 画面描画・ユーザー操作・判定処理
// ==================================================

// 現在の盤面データをもとにテーブルを再描画する
function reDrawingTable(){
    resetData();

    let parent = document.getElementById('mainScreen');
    while(parent.firstChild){
        parent.removeChild(parent.firstChild);
    }
    makeTable('mainScreen');
}

// 9×9のナンプレ盤面テーブルを動的に生成する
function makeTable(parentId){
    let rows = [];
    let table = document.createElement('table');
    table.setAttribute('id', 'numberplaceGrid');

    for(let i = 0; i < 9; i++){
        rows.push(table.insertRow(-1));
        for(let j = 0; j < 9; j++){
            let cell = rows[i].insertCell(-1);
            let idString = i.toString() + IdSeparator + j.toString();

            // セルの枠線と背景色の設定（3×3ブロック境界は太線）
            cell.style.borderStyle = 'solid';
            cell.style.backgroundColor = 'palegreen';
            cell.style.borderLeftWidth = OuterThickness.toString() + 'px';
            if(j == 0 || j == 3 || j == 6) cell.style.borderLeftWidth = DivisionThickness.toString() + 'px';
            cell.style.borderTopWidth = OuterThickness.toString() + 'px';
            if(i == 0 || i == 3 || i == 6) cell.style.borderTopWidth = DivisionThickness.toString() + 'px';
            cell.style.borderRightWidth = OuterThickness.toString() + 'px';
            if(j == 2 || j == 5 || j == 8) cell.style.borderRightWidth = DivisionThickness.toString() + 'px';
            cell.style.borderBottomWidth = OuterThickness.toString() + 'px';
            if(i == 2 || i == 5 || i == 8) cell.style.borderBottomWidth = DivisionThickness.toString() + 'px';
            cell.style.fontSize = NumberMojiSize.toString() + 'px';
            cell.setAttribute('id', idString);

            // 直前のヒントで埋まったマスなら強調表示クラスを付与
            if(lastHintCell && lastHintCell.row === i && lastHintCell.col === j){
                cell.classList.add('hint-cell');
            }

            let strData = numberData[i][j].toString();
            let intNum = parseInt(strData);
            let numpl = document.createElement('div');

            // 初期問題で空きマスだった場所は、入力後も select のまま維持して修正可能にする
            // （文字サイズは CSS の .input で指定しているため、インライン指定は行わない）
            if(initialNumberData[i][j] == 0){
                let selectId = 'inp' + idString;
                let select = document.createElement('select');
                select.setAttribute('id', selectId);
                select.setAttribute('class', 'input');

                // 未選択（空白）の選択肢
                let blankOption = document.createElement('option');
                blankOption.value = '';
                blankOption.textContent = '';
                select.appendChild(blankOption);

                // 1〜9の選択肢
                for(let val = 1; val <= 9; val++){
                    let option = document.createElement('option');
                    option.value = val;
                    option.textContent = val;
                    select.appendChild(option);
                }

                // すでに手入力やヒントで値が入っている場合は選択状態を復元
                if(intNum != 0){
                    select.value = strData;
                }

                // 値変更時のイベントを登録
                select.addEventListener('change', changeSelect);
                numpl.appendChild(select);
            } else {
                // 初期問題から入っている固定数字を表示
                numpl.textContent = numberData[i][j];
            }
            cell.appendChild(numpl);
        }
    }

    // 親要素にテーブルを追加し、重複エラーチェックを実行
    document.getElementById(parentId).appendChild(table);
    checkDuplicateCells();
}

// ユーザーがセレクトボックスの値を変更したときの処理
function changeSelect(event){
    let idString = event.target.id.substr(3);
    let id = idString.split(IdSeparator);
    numberData[id[0]][id[1]] = Number(event.target.value);

    // 手動操作したら前回のヒント強調を解除する
    if(lastHintCell){
        let prevCell = document.getElementById(lastHintCell.row + IdSeparator + lastHintCell.col);
        if(prevCell) prevCell.classList.remove('hint-cell');
        lastHintCell = null;
    }

    // 重複エラーのハイライトを更新
    checkDuplicateCells();

    // 完成チェック（完成ならクリア演出を表示、未完成・修正時は非表示にする）
    if(isBoardComplete()){
        showClearEffect();
    } else {
        hideClearEffect();
    }
}

// 盤面全体の重複（行・列・3×3ボックス）をチェックして赤色クラスを付け外しする
function checkDuplicateCells(){
    for(let i = 0; i < 9; i++){
        for(let j = 0; j < 9; j++){
            let cell = document.getElementById(i.toString() + IdSeparator + j.toString());
            if(!cell) continue;

            let val = numberData[i][j];
            if(val === 0){
                cell.classList.remove('error-cell');
                continue;
            }

            let isDuplicate = false;

            // 同じ行の重複チェック
            for(let c = 0; c < 9; c++){
                if(c !== j && numberData[i][c] === val){
                    isDuplicate = true;
                    break;
                }
            }

            // 同じ列の重複チェック
            if(!isDuplicate){
                for(let r = 0; r < 9; r++){
                    if(r !== i && numberData[r][j] === val){
                        isDuplicate = true;
                        break;
                    }
                }
            }

            // 同じ3×3ボックスの重複チェック
            if(!isDuplicate){
                let box = getBoxNo(i, j);
                let startRow = Math.floor(box / 3) * 3;
                let startCol = (box % 3) * 3;
                for(let r = startRow; r < startRow + 3; r++){
                    for(let c = startCol; c < startCol + 3; c++){
                        if((r !== i || c !== j) && numberData[r][c] === val){
                            isDuplicate = true;
                            break;
                        }
                    }
                    if(isDuplicate) break;
                }
            }

            if(isDuplicate){
                cell.classList.add('error-cell');
            } else {
                cell.classList.remove('error-cell');
            }
        }
    }
}

// 盤面が完成しているか（空きマス0個 かつ 重複エラー0個）を返す
function isBoardComplete(){
    for(let i = 0; i < 9; i++){
        for(let j = 0; j < 9; j++){
            if(numberData[i][j] === 0){
                return false;
            }
        }
    }
    return document.querySelectorAll('#numberplaceGrid .error-cell').length === 0;
}


// ==================================================
// クリア演出（ウェーブ・カード・紙吹雪）
// ==================================================

// クリア演出（盤面ウェーブ → カード表示＋紙吹雪）を開始する
function showClearEffect(){
    // すでに予約中・表示中なら二重実行を防ぐ
    const overlay = document.getElementById('clearOverlay');
    if(!overlay || overlay.classList.contains('is-show') || clearTimerId !== null) return;

    // 1. 盤面全体を左上から右下へ斜めに光らせる
    const grid = document.getElementById('numberplaceGrid');
    if(grid){
        grid.classList.add('is-cleared');
        for(let i = 0; i < 9; i++){
            for(let j = 0; j < 9; j++){
                const cell = document.getElementById(i.toString() + IdSeparator + j.toString());
                if(cell){
                    cell.style.animationDelay = ((i + j) * 0.04).toString() + 's';
                }
            }
        }
    }

    // 2. ウェーブが見終わった頃にクリアカードと紙吹雪を表示する
    clearTimerId = setTimeout(function(){
        clearTimerId = null;
        overlay.classList.add('is-show');
        overlay.setAttribute('aria-hidden', 'false');
        startConfetti();
    }, 650);
}

// クリア演出を閉じて紙吹雪・ウェーブをリセットする
function hideClearEffect(){
    if(clearTimerId !== null){
        clearTimeout(clearTimerId);
        clearTimerId = null;
    }

    const overlay = document.getElementById('clearOverlay');
    if(overlay){
        overlay.classList.remove('is-show');
        overlay.setAttribute('aria-hidden', 'true');
    }

    const grid = document.getElementById('numberplaceGrid');
    if(grid){
        grid.classList.remove('is-cleared');
    }

    stopConfetti();
}

// 紙吹雪アニメーションを開始する（canvas使用・外部ライブラリ不要）
function startConfetti(){
    const canvas = document.getElementById('confettiCanvas');
    if(!canvas) return;

    // 既存アニメーションが残っていれば停止してから作り直す
    stopConfetti();
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#f59e0b', '#fbbf24', '#ec4899', '#6366f1', '#10b981', '#38bdf8'];
    const particles = [];
    const count = 90;

    // 各紙吹雪の初期位置・サイズ・色・速度・回転をランダム設定
    for(let i = 0; i < count; i++){
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * -canvas.height,
            w: 6 + Math.random() * 6,
            h: 8 + Math.random() * 6,
            color: colors[Math.floor(Math.random() * colors.length)],
            speedY: 2.2 + Math.random() * 2.8,
            speedX: (Math.random() - 0.5) * 1.4,
            angle: Math.random() * 360,
            spin: (Math.random() - 0.5) * 8,
            swayPhase: Math.random() * Math.PI * 2
        });
    }

    // 毎フレームの描画ループ
    function animate(){
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        for(let i = 0; i < particles.length; i++){
            const p = particles[i];
            p.y += p.speedY;
            p.swayPhase += 0.04;
            p.x += p.speedX + Math.sin(p.swayPhase) * 0.7;
            p.angle += p.spin;

            // 画面下まで落ちたら上から再登場
            if(p.y > canvas.height + 20){
                p.y = -20;
                p.x = Math.random() * canvas.width;
            }

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate((p.angle * Math.PI) / 180);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            ctx.restore();
        }

        confettiAnimationId = requestAnimationFrame(animate);
    }

    confettiAnimationId = requestAnimationFrame(animate);
}

// 紙吹雪アニメーションを停止してキャンバスを消去する
function stopConfetti(){
    if(confettiAnimationId !== null){
        cancelAnimationFrame(confettiAnimationId);
        confettiAnimationId = null;
    }
    const canvas = document.getElementById('confettiCanvas');
    if(canvas){
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}


// ==================================================
// ボタン設定・初期化・画面サイズ調整
// ==================================================

// 各メニューボタンおよびクリアオーバーレイのクリックイベントを設定する
function makeButtonAction(){
    // RESETボタン：選択中の問題を初期状態に戻す
    let resetButton = document.getElementById('reset');
    resetButton.addEventListener('click', function(event){
        drawingTable();
    });

    // HINTボタン：論理的に確定できるマスを1つだけ埋め、完成時はクリア演出を出す
    let hintButton = document.getElementById('hint');
    hintButton.addEventListener('click', function(event){
        event.preventDefault();
        solver();
        if(isBoardComplete()) showClearEffect();
    });

    // SOLVERボタン：解けるところまで自動で埋め、完成時はクリア演出を出す
    let solverButton = document.getElementById('solver');
    solverButton.addEventListener('click', function(event){
        event.preventDefault();
        loopSolver();
        if(isBoardComplete()) showClearEffect();
    });

    // GENERATORボタン：メッセージを表示して他操作を無効化したうえで新しい問題を自動生成する
    let generatorButton = document.getElementById('generator');
    generatorButton.addEventListener('click', function(event){
        event.preventDefault();

        let statusMessage = document.getElementById('statusMessage');

        // 1. 生成中メッセージの表示と操作の無効化
        statusMessage.style.display = 'block';
        setControlsDisabled(true);

        // 2. ブラウザに画面描画のタイミングを渡してから問題生成を実行
        setTimeout(function(){
            try {
                generator();
            } finally {
                // 3. 完了後（エラー発生時も含む）に操作を有効化しメッセージを非表示にする
                setControlsDisabled(false);
                statusMessage.style.display = 'none';
            }
        }, 30);
    });

    // クリアカードの「盤面を見る」ボタン
    let clearCloseBtn = document.getElementById('clearCloseBtn');
    if(clearCloseBtn){
        clearCloseBtn.addEventListener('click', function(){
            hideClearEffect();
        });
    }

    // クリアカードの「新しい問題へ」ボタン（既存のGENERATOR処理をそのまま流用）
    let clearNextBtn = document.getElementById('clearNextBtn');
    if(clearNextBtn){
        clearNextBtn.addEventListener('click', function(){
            hideClearEffect();
            document.getElementById('generator').click();
        });
    }

    // クリアオーバーレイの背景クリックでも閉じられるようにする
    let clearOverlay = document.getElementById('clearOverlay');
    if(clearOverlay){
        clearOverlay.addEventListener('click', function(event){
            if(event.target === clearOverlay){
                hideClearEffect();
            }
        });
    }
}

// ページ読み込み完了時の初期化処理
function onLoad(){
    // 問題番号セレクトボックスに問題数分の選択肢を追加
    for(let i = 1; i <= numberDataArray.length; i++){
        let option = document.createElement("option");
        option.text = i;
        option.value = i;
        dataNumber.appendChild(option);
    }

    // クリア演出カード内の成功画像のパスを設定
    let simage = document.getElementById('simage');
    if(simage) simage.src = SuccessImageSrc;

    // 初期盤面の描画
    drawingTable();

    // ボタンイベントの登録
    makeButtonAction();
}

// 選択された問題番号の盤面を読み込んで新規描画する
function drawingTable(){
    // ヒント強調位置をクリア
    lastHintCell = null;

    // 盤面描画エリアの子要素を削除
    let parent = document.getElementById('mainScreen');
    while(parent.firstChild){
        parent.removeChild(parent.firstChild);
    }

    // 表示状態（クリア演出）を初期化
    resetData();

    // 問題番号に応じた盤面データのディープコピー
    dataNo = parseFloat(dataNumber.value);
    if(isNaN(dataNo)){
        numberData = [
            [ 0, 0, 0, 0, 0, 0, 0, 0, 0 ],
            [ 0, 0, 0, 0, 0, 0, 0, 0, 0 ],
            [ 0, 0, 0, 0, 0, 0, 0, 0, 0 ],
            [ 0, 0, 0, 0, 0, 0, 0, 0, 0 ],
            [ 0, 0, 0, 0, 0, 0, 0, 0, 0 ],
            [ 0, 0, 0, 0, 0, 0, 0, 0, 0 ],
            [ 0, 0, 0, 0, 0, 0, 0, 0, 0 ],
            [ 0, 0, 0, 0, 0, 0, 0, 0, 0 ],
            [ 0, 0, 0, 0, 0, 0, 0, 0, 0 ]
        ];
    } else {
        numberData = JSON.parse(JSON.stringify(numberDataArray[dataNo - 1]));
    }

    // 初期問題データを保存（固定マス判定用）
    initialNumberData = JSON.parse(JSON.stringify(numberData));

    // 画面サイズに合わせたズーム倍率計算
    zoomCalc();

    // 盤面テーブルの生成
    makeTable('mainScreen');
}

// クリア演出を非表示にする
function resetData(){
    hideClearEffect();
}

// ウィンドウサイズに合わせて盤面の縮小率(zoom)を計算して適用する
function zoomCalc(){
    let mainScreen = document.getElementById('mainScreen');
    let bw = window.innerWidth;
    let bh = window.innerHeight - 240;
    let gridw = numberData[0].length * 110;
    let gridh = numberData.length * 110;

    for(let i = 2; i > 0; i = i - 0.01){
        if(gridw * i < bw && gridh * i < bh){
            zoom = i;
            break;
        }
    }
    if(zoom < 0 || zoom > 1) zoom = 1.0;

    mainScreen.style.transformOrigin = 'top left';
    mainScreen.style.transform = 'scale(' + zoom.toString() + ',' + zoom.toString() + ')';
}
