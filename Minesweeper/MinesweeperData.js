//0：クリック前、安全地帯、背景灰色
//1～8：クリック前、周りの地雷数表示しない、背景灰色
//9：地雷、画像はめ込み、背景灰色
//-1～-8：クリック後、周りの地雷数表示する、数字ごとに色を変える、背景白色
//-9：クリック後、安全地帯、背景白色
//gridDataを毎回再表示する
/*
gridData = [
    [0,1,9,1,1,1,1,0,0],
    [0,2,2,2,1,9,1,0,0],
    [0,1,9,2,2,1,1,0,0],
    [0,1,-2,9,2,1,0,0,0],
    [0,0,2,-3,9,1,0,1,1],
    [0,0,1,9,3,2,1,1,9],
    [0,0,1,1,2,9,2,2,2],
    [0,1,1,-1,-1,1,2,9,1],
    [0,1,9,1,-9,-9,1,1,1]
];
*/

let gridRowColArray = [];
let gridDataArray = [];
let jiraiNumberArray = [];
let gridRowCol;
let gridData = [];
let jiraiNumber;

// ステージ設定一覧（マス数と地雷数）
const stageSettings = [
    { size: 4,   mines: 2 },    // No.1（4 x 4マス、地雷2個）
    { size: 5,   mines: 3 },    // No.2（5 x 5マス、地雷3個）
    { size: 6,   mines: 5 },    // No.3（6 x 6マス、地雷5個）
    { size: 7,   mines: 7 },    // No.4（7 x 7マス、地雷7個）
    { size: 8,   mines: 8 },    // No.5（8 x 8マス、地雷8個）
    { size: 9,   mines: 10 },   // No.6（9 x 9マス、地雷10個）
    { size: 16,  mines: 40 },   // No.7（16 x 16マス、地雷40個）
    { size: 22,  mines: 99 },   // No.8（22 x 22マス、地雷99個）
    { size: 50,  mines: 500 },  // No.9（50 x 50マス、地雷500個）
    { size: 100, mines: 2000 }  // No.10（100 x 100マス、地雷2000個）
];

// 各ステージの初期データを配列に登録
for (let stage of stageSettings) {
    gridRowCol = stage.size;
    gridData = [];
    for (let i = 0; i < gridRowCol; i++) {
        gridData[i] = [];
        for (let j = 0; j < gridRowCol; j++) {
            gridData[i][j] = 0;
        }
    }
    jiraiNumber = stage.mines;

    gridRowColArray.push(gridRowCol);
    gridDataArray.push(gridData);
    jiraiNumberArray.push(jiraiNumber);
}
