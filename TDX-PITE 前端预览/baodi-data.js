/* 24 套 TDX-PITE 考场保底救命微程序（中文分块注释） */
var tdxBaodiData = {
  "categories": [
    {
      "id": "all",
      "label": "全部 24 套"
    },
    {
      "id": "io",
      "label": "8255 开关/LED (4)"
    },
    {
      "id": "seg",
      "label": "6位数码管 (4)"
    },
    {
      "id": "key",
      "label": "4×4 键盘 (2)"
    },
    {
      "id": "irq",
      "label": "8259 中断 (3)"
    },
    {
      "id": "pit",
      "label": "8254 定时/发声 (3)"
    },
    {
      "id": "ada",
      "label": "A/D 与 D/A (5)"
    },
    {
      "id": "misc",
      "label": "串口/SRAM/屏幕 (3)"
    }
  ],
  "rescueMatrix": [
    {
      "examType": "交通灯 / 跑马灯 / 彩灯综合题",
      "firstRun": "B01 + B03",
      "nextRun": "B14 (1秒定时) / B12 (按键切灯)",
      "gain": "稳拿接线+8255+流水灯+定时分"
    },
    {
      "examType": "数字电压表 / 超压超温报警题",
      "firstRun": "B17 (AD→LED) 或 B18 (AD→屏幕)",
      "nextRun": "B07 (3.25 HI显示) / B24 (查EOC)",
      "gain": "稳拿AD采样+显示格式分"
    },
    {
      "examType": "秒表 / 电子钟 / 倒计时大题",
      "firstRun": "B06 (6位亮屏) + B08 (00~99计数)",
      "nextRun": "B14 (18.432kHz精确1秒)",
      "gain": "稳拿数码管+计数+定时分"
    },
    {
      "examType": "密码锁 / 简易计算器 / 键盘设定题",
      "firstRun": "B09 (按哪键显0~F)",
      "nextRun": "B10 (连续6位输入+F清屏)",
      "gain": "稳拿8255+键盘扫描+多位数录入分"
    },
    {
      "examType": "波形发生器 / 电子琴 / 蜂鸣器题",
      "firstRun": "B19 (锯齿波) 或 B20 (方波)",
      "nextRun": "B16 (8254发声) / B09 (键盘)",
      "gain": "稳拿DAC/8254波形基础分"
    },
    {
      "examType": "8251 串口收发 / PC通信题",
      "firstRun": "B21 (9600bps自发自收)",
      "nextRun": "B23 (屏幕提示与退出)",
      "gain": "稳拿8251+8254波特率配置分"
    },
    {
      "examType": "SRAM 数据记录 / 中断采集题",
      "firstRun": "B22 (SRAM写入校验OK)",
      "nextRun": "B11/B12 (8259中断计数)",
      "gain": "稳拿SRAM+中断两大模块分"
    }
  ],
  "items": [
    {
      "id": "B01_LED_ALL_ON",
      "shortId": "B01",
      "cat": "io",
      "title": "B01：3秒验硬件 — 8255 初始化 + LED 交替闪烁",
      "scoreTag": "稳拿：接线分 + 8255初始化分",
      "whenToUse": "任何用到 8255 和 LED 灯的大题（交通灯/报警灯/彩灯），完全没思路时先跑它证明 8255 通了！",
      "wiring": [
        "系统总线 XD0~XD7 → 8255单元 D0~D7；XA1/XA2 → A0/A1；IOW#/IOR# → WR/RD",
        "系统总线 IOY1 → 8255单元 CS（如改片选，仅改开头 EQU 地址）",
        "8255单元 PB0~PB7 → 开关及LED显示单元 D0~D7"
      ],
      "demoTip": "运行后 8 颗 LED 会“高4位/低4位”交替闪烁，直接证明 8255 片选、数据总线和控制字 80H 全正确。",
      "modules": [
        2,
        3
      ],
      "code": "; B01_LED_ALL_ON  3秒验硬件 — 8255 初始化 + LED 交替闪烁。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nPORT_B  EQU 0642H\nCTRL_55 EQU 0646H\n\nDGROUP GROUP STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE\n\nSTART:\n    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。\n    MOV DX, CTRL_55\n    MOV AL, 80H\n    OUT DX, AL\n\n    MOV BL, 0F0H\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    MOV DX, PORT_B\n    MOV AL, BL\n    OUT DX, AL\n    CALL DELAY\n    NOT BL\n    JMP MAIN_LP\n\n    ; 子程序：消耗指定的循环次数，等待信号稳定或保持输出。\nDELAY PROC NEAR\n    PUSH CX\n    MOV CX, 0FFFFH\nDL_1: NOP\n    LOOP DL_1\n    POP CX\n    RET\nDELAY ENDP\n\nCODE ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B02_SW_TO_LED",
      "shortId": "B02",
      "cat": "io",
      "title": "B02：开关直控 LED（拨哪个开关亮哪个灯）",
      "scoreTag": "稳拿：8255 读写基础分",
      "whenToUse": "题目带拨码开关 K0~K7 和 LED，但组合逻辑太复杂写不出来，先交这个证明输入输出全通！",
      "wiring": [
        "系统总线 IOY1 → 8255单元 CS；XD0~XD7 → D0~D7；XA1/XA2 → A0/A1；IOW#/IOR# → WR/RD",
        "8255单元 PA0~PA7 → 开关及LED显示单元 K0~K7",
        "8255单元 PB0~PB7 → 开关及LED显示单元 D0~D7"
      ],
      "demoTip": "拨高 K0~K7 任意开关，对应 D0~D7 立刻点亮；若题目要反相，把 NOT AL 取消注释即可。",
      "modules": [
        2,
        3,
        8
      ],
      "code": "; B02_SW_TO_LED  开关直控 LED（拨哪个开关亮哪个灯）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nPORT_A  EQU 0640H\nPORT_B  EQU 0642H\nCTRL_55 EQU 0646H\n\nDGROUP GROUP STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE\n\nSTART:\n    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。\n    MOV DX, CTRL_55\n    MOV AL, 90H\n    OUT DX, AL\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    MOV DX, PORT_A\n    IN  AL, DX\n\n    ; 输出到 B 口：换成 LED 端口地址，AL 中仍是刚读到的开关数据。\n    MOV DX, PORT_B\n    OUT DX, AL\n    JMP MAIN_LP\n\nCODE ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B03_LED_FLOW_LR",
      "shortId": "B03",
      "cat": "io",
      "title": "B03：8 位跑马流水灯（单灯循环左移）",
      "scoreTag": "稳拿：流水灯/彩灯/交通灯展示分",
      "whenToUse": "遇到跑马灯、方向切换流水灯、交通灯大题，中断/开关控制写不出来时，先让灯流起来拿一半以上分！",
      "wiring": [
        "系统总线 IOY1 → 8255单元 CS；总线正常接好",
        "8255单元 PB0~PB7 → 开关及LED显示单元 D0~D7"
      ],
      "demoTip": "运行后单灯从 D0 向 D7 依次循环流动；把 ROL BL, 1 改成 ROR BL, 1 就是右移。",
      "modules": [
        0,
        2,
        3,
        8
      ],
      "code": "; B03_LED_FLOW_LR  8 位跑马流水灯（单灯循环左移）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nPORT_B  EQU 0642H\nCTRL_55 EQU 0646H\n\nDGROUP GROUP STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE\n\nSTART:\n    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。\n    MOV DX, CTRL_55\n    MOV AL, 80H\n    OUT DX, AL\n    MOV BL, 01H\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    MOV DX, PORT_B\n    MOV AL, BL\n    OUT DX, AL\n    CALL DELAY\n    ROL BL, 1\n    JMP MAIN_LP\n\n    ; 子程序：消耗指定的循环次数，等待信号稳定或保持输出。\nDELAY PROC NEAR\n    PUSH CX\n    MOV CX, 0C000H\nDL_LP: NOP\n    LOOP DL_LP\n    POP CX\n    RET\nDELAY ENDP\n\nCODE ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B04_SW_RISING_CNT",
      "shortId": "B04",
      "cat": "io",
      "title": "B04：拨动开关 K0 上升沿计数并在 LED 显示",
      "scoreTag": "稳拿：边沿检测 + 状态计数分",
      "whenToUse": "题目要求“每拨动一次 K0 计数加 1 / 切换一次模式”，但不会写复杂状态机时直接交这个！",
      "wiring": [
        "系统总线 IOY1 → 8255单元 CS",
        "8255单元 PA0 → 开关 K0（或 PA0~PA7 接 K0~K7）",
        "8255单元 PB0~PB7 → 开关及LED显示单元 D0~D7"
      ],
      "demoTip": "每次把 K0 从 0 拨到 1，LED 显示的二进制计数值精准加 1（不会连加），演示效果极好。",
      "modules": [
        2,
        3,
        8
      ],
      "code": "; B04_SW_RISING_CNT  拨动开关 K0 上升沿计数并在 LED 显示。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nPORT_A  EQU 0640H\nPORT_B  EQU 0642H\nCTRL_55 EQU 0646H\n\nDGROUP GROUP DATA_SEG, STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE, DS:DGROUP, SS:DGROUP\n\nSTART:\n    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。\n    MOV AX, DGROUP\n    MOV DS, AX\n    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。\n    MOV DX, CTRL_55\n    MOV AL, 90H\n    OUT DX, AL\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    MOV DX, PORT_A\n    IN  AL, DX\n    AND AL, 01H\n    MOV AH, AL\n    MOV BL, PREV_SW\n    NOT BL\n    AND AL, BL\n    MOV PREV_SW, AH\n    JZ  SHOW_LED\n    INC CNT_VAL\nSHOW_LED:\n    MOV DX, PORT_B\n    MOV AL, CNT_VAL\n    OUT DX, AL\n    MOV CX, 2000H\nDB_LP: LOOP DB_LP\n    JMP MAIN_LP\n\nCODE ENDS\n\n; 数据段：保存运行状态、缓冲区和程序需要的查找表。\nDATA_SEG SEGMENT WORD PUBLIC 'DATA'\nPREV_SW DB 0\nCNT_VAL DB 0\nDATA_SEG ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B05_SEG_ONE_DIGIT",
      "shortId": "B05",
      "cat": "seg",
      "title": "B05：单个数码管静态点亮（最简 1 位显示）",
      "scoreTag": "稳拿：数码管硬件接通保底分",
      "whenToUse": "任何数码管大题如果动态扫描总是不亮或乱码，立刻跑这个 10 行静态显示程序验硬件！",
      "wiring": [
        "系统总线 IOY0 → 8255单元 CS（注意图3-8-3默认用IOY0）",
        "8255单元 PB0~PB7 → 数码管键盘及数码管显示单元 A~Dp",
        "8255单元 PA0 → 数码管键盘及数码管显示单元 X1（最左位，经7407低电平有效）"
      ],
      "demoTip": "运行后最左位 X1 稳定点亮数字 \"8\"（全亮可查有没有坏段），证明段码和位码没接反。",
      "modules": [
        2,
        6
      ],
      "code": "; B05_SEG_ONE_DIGIT  单个数码管静态点亮（最简 1 位显示）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nPORT_A  EQU 0600H\nPORT_B  EQU 0602H\nCTRL_55 EQU 0606H\n\nDGROUP GROUP STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE\n\nSTART:\n    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。\n    MOV DX, CTRL_55\n    MOV AL, 80H\n    OUT DX, AL\n\n    MOV DX, PORT_B\n    MOV AL, 7FH\n    OUT DX, AL\n\n    MOV DX, PORT_A\n    MOV AL, 0FEH\n    OUT DX, AL\nSTOP_LP:\n    JMP STOP_LP\n\nCODE ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B06_SEG_6DIGIT_ID",
      "shortId": "B06",
      "cat": "seg",
      "title": "B06：6 位数码管无重影动态扫描（显示学号/任意6位数）",
      "scoreTag": "稳拿：数码管动态扫描核心分",
      "whenToUse": "秒表、电子钟、密码锁、电压表、计算器只要用到 6 位数码管，核心功能写不出时先亮出 6 位数字稳拿显示分！",
      "wiring": [
        "系统总线 IOY0 → 8255单元 CS",
        "8255单元 PB0~PB7 → 数码管键盘及数码管显示单元 A~Dp",
        "8255单元 PA0~PA5 → 数码管键盘及数码管显示单元 X1~X6（X1在最左）"
      ],
      "demoTip": "改 DISP_BUF 的 6 个字节就能显示任意学号或题目指定的初始字符，带消隐绝无重影。",
      "modules": [
        2,
        6
      ],
      "code": "; B06_SEG_6DIGIT_ID  6 位数码管无重影动态扫描（显示学号/任意6位数）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nPORT_A  EQU 0600H\nPORT_B  EQU 0602H\nCTRL_55 EQU 0606H\n\nDGROUP GROUP DATA_SEG, STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE, DS:DGROUP, SS:DGROUP\n\nSTART:\n    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。\n    MOV AX, DGROUP\n    MOV DS, AX\n    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。\n    MOV DX, CTRL_55\n    MOV AL, 80H\n    OUT DX, AL\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    XOR SI, SI\nSCAN_6:\n    MOV DX, PORT_A\n    MOV AL, 0FFH\n    OUT DX, AL\n    MOV DX, PORT_B\n    MOV AL, DISP_BUF[SI]\n    OUT DX, AL\n    MOV DX, PORT_A\n    MOV AL, BIT_MASK[SI]\n    OUT DX, AL\n    MOV CX, 180H\nD1: LOOP D1\n    INC SI\n    CMP SI, 6\n    JB  SCAN_6\n    JMP MAIN_LP\n\nCODE ENDS\n\n; 数据段：保存运行状态、缓冲区和程序需要的查找表。\nDATA_SEG SEGMENT WORD PUBLIC 'DATA'\nDISP_BUF DB 06H, 5BH, 4FH, 66H, 6DH, 7DH\nBIT_MASK DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH\nDATA_SEG ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B07_SEG_VOLT_FMT",
      "shortId": "B07",
      "cat": "seg",
      "title": "B07：数码管带小数点与报警字样显示（如 3.25-H）",
      "scoreTag": "稳拿：电压表/报警格式显示分",
      "whenToUse": "遇到数字电压表、超压报警（显示 HI / LO / E / 小数点），AD 调不通时先交这个证明显示格式做出来了！",
      "wiring": [
        "系统总线 IOY0 → 8255单元 CS",
        "8255单元 PB0~PB7 → 键盘及数码管显示单元 A~Dp（特别注意 PB7 接 Dp 小数点）",
        "8255单元 PA0~PA5 → 键盘及数码管显示单元 X1~X6"
      ],
      "demoTip": "段码 OR 80H 即可点亮小数点！默认显示 \"3.25 HI\"，可一键改字符段码。",
      "modules": [
        2,
        6
      ],
      "code": "; B07_SEG_VOLT_FMT  数码管带小数点与报警字样显示（如 3.25-H）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nPORT_A  EQU 0600H\nPORT_B  EQU 0602H\nCTRL_55 EQU 0606H\n\nDGROUP GROUP DATA_SEG, STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE, DS:DGROUP, SS:DGROUP\n\nSTART:\n    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。\n    MOV AX, DGROUP\n    MOV DS, AX\n    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。\n    MOV DX, CTRL_55\n    MOV AL, 80H\n    OUT DX, AL\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    XOR SI, SI\nSCAN_LP:\n    MOV DX, PORT_A\n    MOV AL, 0FFH\n    OUT DX, AL\n    MOV DX, PORT_B\n    MOV AL, DISP_BUF[SI]\n    OUT DX, AL\n    MOV DX, PORT_A\n    MOV AL, BIT_MASK[SI]\n    OUT DX, AL\n    MOV CX, 180H\nD1: LOOP D1\n    INC SI\n    CMP SI, 6\n    JB  SCAN_LP\n    JMP MAIN_LP\n\nCODE ENDS\n\n; 数据段：保存运行状态、缓冲区和程序需要的查找表。\nDATA_SEG SEGMENT WORD PUBLIC 'DATA'\nDISP_BUF DB 0CFH, 5BH, 6DH, 00H, 76H, 06H\nBIT_MASK DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH\nDATA_SEG ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B08_SEG_COUNT_00_99",
      "shortId": "B08",
      "cat": "seg",
      "title": "B08：纯软件 00~99 自动加 1 计数显示（免 8254/8259）",
      "scoreTag": "稳拿：计时器/秒表/计数器大部分分",
      "whenToUse": "电子钟、秒表、倒计时题如果 8254 或 8259 怎么都调不通，立刻换这个纯 8255 计数版，数字照样每秒跳动！",
      "wiring": [
        "只需接 8255 (IOY0) + 数码管，完全不用接 8254 和 8259！",
        "8255单元 PB0~PB7 → 键盘及数码管显示单元 A~Dp；PA0~PA1 → 键盘及数码管显示单元 X1~X2"
      ],
      "demoTip": "X1~X2 稳定从 00 数到 99 循环；改 INC CNT 为 DEC CNT 就能秒变倒计时！",
      "modules": [
        0,
        1,
        2,
        6
      ],
      "code": "; B08_SEG_COUNT_00_99  纯软件 00~99 自动加 1 计数显示（免 8254/8259）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nPORT_A  EQU 0600H\nPORT_B  EQU 0602H\nCTRL_55 EQU 0606H\n\nDGROUP GROUP DATA_SEG, STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE, DS:DGROUP, SS:DGROUP\n\n; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。\nSTART:\n    MOV AX, DGROUP\n    MOV DS, AX\n    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。\n    MOV DX, CTRL_55\n    MOV AL, 80H\n    OUT DX, AL\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    MOV BX, 120\nHOLD_LP:\n    CALL DISP_2DIGIT\n    DEC BX\n    JNZ HOLD_LP\n    INC CNT\n    CMP CNT, 100\n    JB  MAIN_LP\n    MOV CNT, 0\n    JMP MAIN_LP\n\nDISP_2DIGIT PROC NEAR\n    PUSH BX\n    MOV AL, CNT\n    XOR AH, AH\n    MOV CL, 10\n    DIV CL\n    MOV CH, AH\n    MOV BX, OFFSET SEG_TAB\n    XLAT\n    MOV CL, AL\n    MOV DX, PORT_A\n    MOV AL, 0FFH\n    OUT DX, AL\n    MOV DX, PORT_B\n    MOV AL, CL\n    OUT DX, AL\n    MOV DX, PORT_A\n    MOV AL, 0FEH\n    OUT DX, AL\n    PUSH CX\n    MOV CX, 200H\nD1: LOOP D1\n    POP CX\n    MOV AL, CH\n    XLAT\n    MOV DX, PORT_A\n    MOV CL, AL\n    MOV AL, 0FFH\n    OUT DX, AL\n    MOV DX, PORT_B\n    MOV AL, CL\n    OUT DX, AL\n    MOV DX, PORT_A\n    MOV AL, 0FDH\n    OUT DX, AL\n    MOV CX, 200H\nD2: LOOP D2\n    POP BX\n    RET\nDISP_2DIGIT ENDP\n\nCODE ENDS\n\n; 数据段：保存运行状态、缓冲区和程序需要的查找表。\nDATA_SEG SEGMENT WORD PUBLIC 'DATA'\nSEG_TAB DB 3FH,06H,5BH,4FH,66H,6DH,7DH,07H,7FH,6FH\nCNT     DB 0\nDATA_SEG ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B09_KEY_TO_SEG",
      "shortId": "B09",
      "cat": "key",
      "title": "B09：4×4 键盘按哪键数码管显示 0~F（单键识别保底）",
      "scoreTag": "稳拿：键盘扫描 + 键值译码分",
      "whenToUse": "密码锁、简易计算器、电子琴、定时设定等带键盘的大题，业务逻辑写不出时先交这个证明键盘能精准识别 0~F！",
      "wiring": [
        "系统总线 IOY0 → 8255单元 CS",
        "8255单元 PB0~PB7 → 数码管键盘及数码管显示单元 A~Dp",
        "8255单元 PA0~PA3 → 键盘列线 X1~X4（同时接数码管键盘及数码管显示单元 X1~X4）",
        "8255单元 PC0~PC3 → 键盘行线 Y1~Y4"
      ],
      "demoTip": "控制字必须是 81H！按下 4×4 键盘任意键，最左位 X1 立刻稳定显示 0~F。",
      "modules": [
        0,
        2,
        6,
        7
      ],
      "code": "; B09_KEY_TO_SEG  4×4 键盘按哪键数码管显示 0~F（单键识别保底）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nPORT_A  EQU 0600H\nPORT_B  EQU 0602H\nPORT_C  EQU 0604H\nCTRL_55 EQU 0606H\n\nDGROUP GROUP DATA_SEG, STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE, DS:DGROUP, SS:DGROUP\n\n; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。\nSTART:\n    MOV AX, DGROUP\n    MOV DS, AX\n    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。\n    MOV DX, CTRL_55\n    MOV AL, 81H\n    OUT DX, AL\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    CALL SHOW_CUR\n    CALL SCAN_KEY\n    JC  MAIN_LP\n    MOV BX, OFFSET SEG_TAB\n    XLAT\n    MOV CUR_SEG, AL\n    JMP MAIN_LP\n\n    ; 子程序：更新段码与位选，驱动数码管显示。\nSHOW_CUR PROC NEAR\n    MOV DX, PORT_A\n    MOV AL, 0FFH\n    OUT DX, AL\n    MOV DX, PORT_B\n    MOV AL, CUR_SEG\n    OUT DX, AL\n    MOV DX, PORT_A\n    MOV AL, 0FEH\n    OUT DX, AL\n    MOV CX, 200H\nSC_D: LOOP SC_D\n    RET\nSHOW_CUR ENDP\n\nSCAN_KEY PROC NEAR\n    MOV DX, PORT_A\n    MOV AL, 0F0H\n    OUT DX, AL\n    MOV DX, PORT_C\n    IN  AL, DX\n    AND AL, 0FH\n    CMP AL, 0FH\n    JE  NO_KEY\n    MOV CX, 800H\nSK_DB: LOOP SK_DB\n    XOR SI, SI\nCOL_LP:\n    MOV DX, PORT_A\n    MOV AL, COL_PAT[SI]\n    OUT DX, AL\n    MOV DX, PORT_C\n    IN  AL, DX\n    AND AL, 0FH\n    CMP AL, 0FH\n    JNE FOUND_ROW\n    INC SI\n    CMP SI, 4\n    JB  COL_LP\nNO_KEY:\n    STC\n    RET\nFOUND_ROW:\n    XOR BL, BL\nROW_LP:\n    SHR AL, 1\n    JNC GOT_RC\n    INC BL\n    JMP ROW_LP\nGOT_RC:\n    SHL BL, 1\n    SHL BL, 1\n    MOV AX, SI\n    ADD AL, BL\n    CLC\n    RET\nSCAN_KEY ENDP\n\nCODE ENDS\n\n; 数据段：保存运行状态、缓冲区和程序需要的查找表。\nDATA_SEG SEGMENT WORD PUBLIC 'DATA'\nSEG_TAB DB 3FH,06H,5BH,4FH,66H,6DH,7DH,07H,7FH,6FH,77H,7CH,39H,5EH,79H,71H\nCOL_PAT DB 0FEH, 0FDH, 0FBH, 0F7H\nCUR_SEG DB 40H\nDATA_SEG ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B10_KEY_SHIFT_6",
      "shortId": "B10",
      "cat": "key",
      "title": "B10：4×4 键盘连续输入 6 位滚屏（按 F 键清屏）",
      "scoreTag": "稳拿：多位数录入交互分",
      "whenToUse": "密码锁、计算器、定时初值设定题的前半段都是“键盘连续输入多位数显示在数码管上”，跑通它直接拿一大半交互分！",
      "wiring": [
        "系统总线 IOY0 → 8255单元 CS；PB0~PB7 → 键盘及数码管显示单元 A~Dp",
        "PA0~PA5 → 键盘及数码管显示单元 X1~X6（PA0~PA3 兼键盘列 X1~X4）",
        "PC0~PC3 → 键盘及数码管显示单元 Y1~Y4"
      ],
      "demoTip": "依次按 0~E 数字会从右向左滚入 6 位数码管；按 F 键一键清空；松手时屏幕不闪烁。",
      "modules": [
        0,
        2,
        6,
        7
      ],
      "code": "; B10_KEY_SHIFT_6  4×4 键盘连续输入 6 位滚屏（按 F 键清屏）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nPORT_A  EQU 0600H\nPORT_B  EQU 0602H\nPORT_C  EQU 0604H\nCTRL_55 EQU 0606H\n\nDGROUP GROUP DATA_SEG, STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE, DS:DGROUP, SS:DGROUP\n\n; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。\nSTART:\n    MOV AX, DGROUP\n    MOV DS, AX\n    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。\n    MOV DX, CTRL_55\n    MOV AL, 81H\n    OUT DX, AL\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    CALL REFRESH_6\n    CALL GET_KEY\n    JC  MAIN_LP\n    CMP AL, 0FH\n    JE  DO_CLR\n    MOV BX, OFFSET SEG_TAB\n    XLAT\n    MOV AH, AL\n\n    MOV SI, 0\nSHF_LP:\n    MOV AL, DISP_BUF[SI+1]\n    MOV DISP_BUF[SI], AL\n    INC SI\n    CMP SI, 5\n    JB  SHF_LP\n    MOV DISP_BUF[5], AH\n    JMP WAIT_UP\nDO_CLR:\n    MOV SI, 0\nCLR_LP:\n    MOV DISP_BUF[SI], 0\n    INC SI\n    CMP SI, 6\n    JB  CLR_LP\nWAIT_UP:\n    CALL REFRESH_6\n    MOV DX, PORT_A\n    MOV AL, 0F0H\n    OUT DX, AL\n    MOV DX, PORT_C\n    IN  AL, DX\n    AND AL, 0FH\n    CMP AL, 0FH\n    JNE WAIT_UP\n    JMP MAIN_LP\n\n    ; 子程序：更新段码与位选，驱动数码管显示。\nREFRESH_6 PROC NEAR\n    PUSH SI\n    XOR SI, SI\nR6_LP:\n    MOV DX, PORT_A\n    MOV AL, 0FFH\n    OUT DX, AL\n    MOV DX, PORT_B\n    MOV AL, DISP_BUF[SI]\n    OUT DX, AL\n    MOV DX, PORT_A\n    MOV AL, BIT_MASK[SI]\n    OUT DX, AL\n    MOV CX, 120H\nR6_D: LOOP R6_D\n    INC SI\n    CMP SI, 6\n    JB  R6_LP\n    POP SI\n    RET\nREFRESH_6 ENDP\n\nGET_KEY PROC NEAR\n    MOV DX, PORT_A\n    MOV AL, 0F0H\n    OUT DX, AL\n    MOV DX, PORT_C\n    IN  AL, DX\n    AND AL, 0FH\n    CMP AL, 0FH\n    JE  GK_NO\n    CALL REFRESH_6\n    XOR SI, SI\nGK_COL:\n    MOV DX, PORT_A\n    MOV AL, COL_PAT[SI]\n    OUT DX, AL\n    MOV DX, PORT_C\n    IN  AL, DX\n    AND AL, 0FH\n    CMP AL, 0FH\n    JNE GK_ROW\n    INC SI\n    CMP SI, 4\n    JB  GK_COL\nGK_NO:\n    STC\n    RET\nGK_ROW:\n    XOR BL, BL\nGK_RLP:\n    SHR AL, 1\n    JNC GK_OK\n    INC BL\n    JMP GK_RLP\nGK_OK:\n    SHL BL, 1\n    SHL BL, 1\n    MOV AX, SI\n    ADD AL, BL\n    CLC\n    RET\nGET_KEY ENDP\n\nCODE ENDS\n\n; 数据段：保存运行状态、缓冲区和程序需要的查找表。\nDATA_SEG SEGMENT WORD PUBLIC 'DATA'\nSEG_TAB  DB 3FH,06H,5BH,4FH,66H,6DH,7DH,07H,7FH,6FH,77H,7CH,39H,5EH,79H,71H\nBIT_MASK DB 0FEH,0FDH,0FBH,0F7H,0EFH,0DFH\nCOL_PAT  DB 0FEH,0FDH,0FBH,0F7H\nDISP_BUF DB 0,0,0,0,0,0\nDATA_SEG ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B11_IRQ7_SCREEN_7",
      "shortId": "B11",
      "cat": "irq",
      "title": "B11：单根线验 8259 中断 — 按 KK1+ 屏幕打印 \"7\"",
      "scoreTag": "稳拿：8259 向量表/屏蔽字/EOI 分",
      "whenToUse": "任何用到 8259 中断的大题，先花 1 分钟跑通它！只接 1 根线就能证明你懂中断向量、屏蔽字和 EOI。",
      "wiring": [
        "单次脉冲单元 KK1+ → 系统总线 MIR7（只需这一根线！）"
      ],
      "demoTip": "每按一次 KK1+，屏幕上就会多打印一个字符 \"7\"，按 10 次不卡死说明 EOI 和 IRET 全对。",
      "modules": [
        1,
        9,
        11
      ],
      "code": "; B11_IRQ7_SCREEN_7  单根线验 8259 中断 — 按 KK1+ 屏幕打印 \"7\"。\n\nDGROUP GROUP STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE\n\nSTART:\n    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。\n    CLI\n    XOR AX, AX\n    MOV ES, AX\n    MOV WORD PTR ES:[0FH*4], OFFSET ISR7\n    MOV ES:[0FH*4+2], CS\n    IN  AL, 21H\n    AND AL, 7FH\n    OUT 21H, AL\n    STI\nWAIT_LP:\n    JMP WAIT_LP\n\n; 子程序：大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。\nISR7 PROC FAR\n    PUSH AX\n    PUSH DX\n    MOV DL, '7'\n    MOV AH, 02H\n    INT 21H\n    ; 给主 8259 发送 EOI（20H），结束本次中断。\n    MOV AL, 20H\n    OUT 20H, AL\n    POP DX\n    POP AX\n    IRET\nISR7 ENDP\n\nCODE ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B12_IRQ7_LED_CNT",
      "shortId": "B12",
      "cat": "irq",
      "title": "B12：按 KK1+ 触发 MIR7 中断，LED 二进制加 1 计数",
      "scoreTag": "稳拿：8259 + 8255 联动基础分",
      "whenToUse": "带中断计数、按键切灯、脉冲记录的综合题，复杂功能写不出时直接交这个！",
      "wiring": [
        "单次脉冲单元 KK1+ → 系统总线 MIR7",
        "系统总线 IOY1 → 8255单元 CS；8255单元 PB0~PB7 → 开关及LED显示单元 D0~D7"
      ],
      "demoTip": "每按一次 KK1+，8 颗 LED 以二进制加 1 亮起，现象极其明显。",
      "modules": [
        1,
        2,
        3,
        11
      ],
      "code": "; B12_IRQ7_LED_CNT  按 KK1+ 触发 MIR7 中断，LED 二进制加 1 计数。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nPORT_B  EQU 0642H\nCTRL_55 EQU 0646H\n\nDGROUP GROUP DATA_SEG, STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE, DS:DGROUP, SS:DGROUP\n\n; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。\nSTART:\n    MOV AX, DGROUP\n    MOV DS, AX\n    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。\n    MOV DX, CTRL_55\n    MOV AL, 80H\n    OUT DX, AL\n    MOV DX, PORT_B\n    MOV AL, 0\n    OUT DX, AL\n\n    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。\n    CLI\n    XOR AX, AX\n    MOV ES, AX\n    MOV WORD PTR ES:[0FH*4], OFFSET ISR7\n    MOV ES:[0FH*4+2], CS\n    IN  AL, 21H\n    AND AL, 7FH\n    OUT 21H, AL\n    STI\nLP: JMP LP\n\n; 子程序：大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。\nISR7 PROC FAR\n    PUSH AX\n    PUSH DX\n    PUSH DS\n    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。\n    MOV AX, DGROUP\n    MOV DS, AX\n    INC CNT\n    MOV DX, PORT_B\n    MOV AL, CNT\n    OUT DX, AL\n    ; 给主 8259 发送 EOI（20H），结束本次中断。\n    MOV AL, 20H\n    OUT 20H, AL\n    POP DS\n    POP DX\n    POP AX\n    IRET\nISR7 ENDP\n\nCODE ENDS\n\n; 数据段：保存运行状态、缓冲区和程序需要的查找表。\nDATA_SEG SEGMENT WORD PUBLIC 'DATA'\nCNT DB 0\nDATA_SEG ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B13_IRQ6_IRQ7_DUAL",
      "shortId": "B13",
      "cat": "irq",
      "title": "B13：双中断 MIR6(KK2+) & MIR7(KK1+) 分别控高/低4位灯",
      "scoreTag": "稳拿：双路 8259 中断嵌套/区分分",
      "whenToUse": "遇到同时用 MIR6 和 MIR7 的大题（如一路启停、一路清零/换方向），先跑通它稳拿双中断配置分！",
      "wiring": [
        "单次脉冲单元 KK1+ → 系统总线 MIR7（中断号 0FH）",
        "单次脉冲单元 KK2+ → 系统总线 MIR6（中断号 0EH）",
        "系统总线 IOY1 → 8255单元 CS；8255单元 PB0~PB7 → 开关及LED显示单元 D0~D7"
      ],
      "demoTip": "按 KK1+ 翻转低 4 位灯，按 KK2+ 翻转高 4 位灯，互不干扰。屏蔽字 AND AL, 3FH 是双中断关键！",
      "modules": [
        1,
        2,
        3,
        11
      ],
      "code": "; B13_IRQ6_IRQ7_DUAL  双中断 MIR6(KK2+) & MIR7(KK1+) 分别控高/低4位灯。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nPORT_B  EQU 0642H\nCTRL_55 EQU 0646H\n\nDGROUP GROUP DATA_SEG, STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE, DS:DGROUP, SS:DGROUP\n\n; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。\nSTART:\n    MOV AX, DGROUP\n    MOV DS, AX\n    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。\n    MOV DX, CTRL_55\n    MOV AL, 80H\n    OUT DX, AL\n\n    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。\n    CLI\n    XOR AX, AX\n    MOV ES, AX\n    MOV WORD PTR ES:[0EH*4], OFFSET ISR6\n    MOV ES:[0EH*4+2], CS\n    MOV WORD PTR ES:[0FH*4], OFFSET ISR7\n    MOV ES:[0FH*4+2], CS\n    IN  AL, 21H\n    AND AL, 3FH\n    OUT 21H, AL\n    STI\nLP: JMP LP\n\n; 子程序：大模块：IRQ6 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。\nISR6 PROC FAR\n    PUSH AX\n    PUSH DX\n    PUSH DS\n    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。\n    MOV AX, DGROUP\n    MOV DS, AX\n    XOR LED_VAL, 0F0H\n    MOV DX, PORT_B\n    MOV AL, LED_VAL\n    OUT DX, AL\n    ; 给主 8259 发送 EOI（20H），结束本次中断。\n    MOV AL, 20H\n    OUT 20H, AL\n    POP DS\n    POP DX\n    POP AX\n    IRET\nISR6 ENDP\n\n; 子程序：大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。\nISR7 PROC FAR\n    PUSH AX\n    PUSH DX\n    PUSH DS\n    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。\n    MOV AX, DGROUP\n    MOV DS, AX\n    XOR LED_VAL, 0FH\n    MOV DX, PORT_B\n    MOV AL, LED_VAL\n    OUT DX, AL\n    ; 给主 8259 发送 EOI（20H），结束本次中断。\n    MOV AL, 20H\n    OUT 20H, AL\n    POP DS\n    POP DX\n    POP AX\n    IRET\nISR7 ENDP\n\nCODE ENDS\n\n; 数据段：保存运行状态、缓冲区和程序需要的查找表。\nDATA_SEG SEGMENT WORD PUBLIC 'DATA'\nLED_VAL DB 0\nDATA_SEG ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B14_8254_1S_18K_LED",
      "shortId": "B14",
      "cat": "pit",
      "title": "B14：8254 单级 18.432kHz 精确 1 秒定时 → LED 翻转",
      "scoreTag": "稳拿：8254 + 8259 精确定时分（零级联坑）",
      "whenToUse": "凡是要求 1 秒/0.5 秒定时中断的大题，怕两级级联接错 GATE1？直接用 18.432kHz 单级方式 2，少接 3 根线一次必通！",
      "wiring": [
        "系统总线 IOY0 → 8254单元 CS；系统总线 IOY1 → 8255单元 CS",
        "时钟源 18.432K → 8254单元 CLK0（GATE0 板内已上拉，无需手接！）",
        "8254单元 OUT0 → 系统总线 MIR7；8255单元 PB0~PB7 → 开关及LED显示单元 D0~D7"
      ],
      "demoTip": "运行后 8 颗 LED 精准每 1 秒亮灭翻转一次；改 18432 为 9216 就是 0.5 秒，改 36864 就是 2 秒！",
      "modules": [
        0,
        1,
        2,
        3
      ],
      "code": "; B14_8254_1S_18K_LED  8254 单级 18.432kHz 精确 1 秒定时 → LED 翻转。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nT8254_C0   EQU 0600H\nT8254_CTRL EQU 0606H\nPORT_B     EQU 0642H\nCTRL_55    EQU 0646H\n\nDGROUP GROUP DATA_SEG, STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE, DS:DGROUP, SS:DGROUP\n\n; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。\nSTART:\n    MOV AX, DGROUP\n    MOV DS, AX\n    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。\n    MOV DX, CTRL_55\n    MOV AL, 80H\n    OUT DX, AL\n\n    ; 设置 8254：通道 0 设为方式 2，初值按低、高字节顺序写入。\n    MOV DX, T8254_CTRL\n    MOV AL, 34H\n    OUT DX, AL\n    MOV DX, T8254_C0\n    MOV AX, 18432\n    OUT DX, AL\n    MOV AL, AH\n    OUT DX, AL\n\n    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。\n    CLI\n    XOR AX, AX\n    MOV ES, AX\n    MOV WORD PTR ES:[0FH*4], OFFSET ISR_1S\n    MOV ES:[0FH*4+2], CS\n    IN  AL, 21H\n    AND AL, 7FH\n    OUT 21H, AL\n    STI\nLP: JMP LP\nISR_1S PROC FAR\n    PUSH AX\n    PUSH DX\n    PUSH DS\n    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。\n    MOV AX, DGROUP\n    MOV DS, AX\n    NOT LED_ST\n    MOV DX, PORT_B\n    MOV AL, LED_ST\n    OUT DX, AL\n    ; 给主 8259 发送 EOI（20H），结束本次中断。\n    MOV AL, 20H\n    OUT 20H, AL\n    POP DS\n    POP DX\n    POP AX\n    IRET\nISR_1S ENDP\n\nCODE ENDS\n\n; 数据段：保存运行状态、缓冲区和程序需要的查找表。\nDATA_SEG SEGMENT WORD PUBLIC 'DATA'\nLED_ST DB 0\nDATA_SEG ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B15_8254_1S_CASC_LED",
      "shortId": "B15",
      "cat": "pit",
      "title": "B15：8254 两级 1MHz(1000×1000) 定时 1 秒 → LED 翻转",
      "scoreTag": "稳拿：讲义标准两级级联定时分",
      "whenToUse": "如果题目明确规定必须用 1MHz 时钟做两级级联定时，用这个最简版验证级联和 GATE1 接线！",
      "wiring": [
        "系统总线 IOY0 → 8254单元 CS；系统总线 IOY1 → 8255单元 CS",
        "CLK(1MHz) → CLK0；OUT0 → CLK1；GATE1 → +5V（必接！）",
        "OUT1 → 系统总线 MIR7；8255单元 PB0~PB7 → 开关及LED显示单元 D0~D7"
      ],
      "demoTip": "如果灯不闪，99% 是忘了把 GATE1 接到 +5V！改第二级初值 1000 为 500 就是 0.5 秒。",
      "modules": [
        0,
        1,
        2,
        3,
        5
      ],
      "code": "; B15_8254_1S_CASC_LED  8254 两级 1MHz(1000×1000) 定时 1 秒 → LED 翻转。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nT8254_C0   EQU 0600H\nT8254_C1   EQU 0602H\nT8254_CTRL EQU 0606H\nPORT_B     EQU 0642H\nCTRL_55    EQU 0646H\n\nDGROUP GROUP DATA_SEG, STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE, DS:DGROUP, SS:DGROUP\n\n; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。\nSTART:\n    MOV AX, DGROUP\n    MOV DS, AX\n    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。\n    MOV DX, CTRL_55\n    MOV AL, 80H\n    OUT DX, AL\n\n    ; 设置 8254：通道 0 设为方式 3，初值按低、高字节顺序写入。\n    MOV DX, T8254_CTRL\n    MOV AL, 36H\n    OUT DX, AL\n    MOV DX, T8254_C0\n    MOV AX, 1000\n    OUT DX, AL\n    MOV AL, AH\n    OUT DX, AL\n\n    ; 设置 8254：通道 1 设为方式 3，初值按低、高字节顺序写入。\n    MOV DX, T8254_CTRL\n    MOV AL, 76H\n    OUT DX, AL\n    MOV DX, T8254_C1\n    MOV AX, 1000\n    OUT DX, AL\n    MOV AL, AH\n    OUT DX, AL\n\n    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。\n    CLI\n    XOR AX, AX\n    MOV ES, AX\n    MOV WORD PTR ES:[0FH*4], OFFSET ISR_1S\n    MOV ES:[0FH*4+2], CS\n    IN  AL, 21H\n    AND AL, 7FH\n    OUT 21H, AL\n    STI\nLP: JMP LP\nISR_1S PROC FAR\n    PUSH AX\n    PUSH DX\n    PUSH DS\n    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。\n    MOV AX, DGROUP\n    MOV DS, AX\n    NOT LED_ST\n    MOV DX, PORT_B\n    MOV AL, LED_ST\n    OUT DX, AL\n    ; 给主 8259 发送 EOI（20H），结束本次中断。\n    MOV AL, 20H\n    OUT 20H, AL\n    POP DS\n    POP DX\n    POP AX\n    IRET\nISR_1S ENDP\n\nCODE ENDS\n\n; 数据段：保存运行状态、缓冲区和程序需要的查找表。\nDATA_SEG SEGMENT WORD PUBLIC 'DATA'\nLED_ST DB 0\nDATA_SEG ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B16_8254_BEEP_TONE",
      "shortId": "B16",
      "cat": "pit",
      "title": "B16：8254 方式 3 产生音频方波（电子琴/报警发声保底）",
      "scoreTag": "稳拿：8254 方式 3 分频/发声分",
      "whenToUse": "遇到电子琴、超压蜂鸣报警、倒计时结束响铃题，键盘或阈值联动写不出时，先让喇叭/示波器出 440Hz 标准音！",
      "wiring": [
        "系统总线 IOY0 → 8254单元 CS；CLK(1MHz) → 8254单元 CLK0",
        "8254单元 OUT0 → 蜂鸣器/扬声器输入（或接 IOY3 示波器 IN0 看方波）"
      ],
      "demoTip": "1MHz 常用音阶初值：Do=3817, Re=3401, Mi=3030, Fa=2865, So=2551, La=2273, Si=2024。",
      "modules": [
        0,
        5,
        7
      ],
      "code": "; B16_8254_BEEP_TONE  8254 方式 3 产生音频方波（电子琴/报警发声保底）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nT8254_C0   EQU 0600H\nT8254_CTRL EQU 0606H\n\nDGROUP GROUP STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE\n\nSTART:\n    ; 设置 8254：通道 0 设为方式 3，初值按低、高字节顺序写入。\n    MOV DX, T8254_CTRL\n    MOV AL, 36H\n    OUT DX, AL\n    MOV DX, T8254_C0\n    MOV AX, 2273\n    OUT DX, AL\n    MOV AL, AH\n    OUT DX, AL\nHOLD:\n    JMP HOLD\n\nCODE ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B17_ADC_TO_LED",
      "shortId": "B17",
      "cat": "ada",
      "title": "B17：ADC0809 采电压直接送 LED（拧电位器灯跟着变）",
      "scoreTag": "稳拿：A/D 采样 + 可视化基础分",
      "whenToUse": "数字电压表、温控/超压报警题，如果数码管小数点换算太难写不出来，立刻用 LED 直观显示采样值拿一半以上分！",
      "wiring": [
        "系统总线 IOY0 → A/D转换单元 CS；系统总线 CLK → A/D转换单元 CLK；A/B/C 接 GND（选通道 IN0）",
        "电位器 ADJ → A/D转换单元 IN0",
        "系统总线 IOY1 → 8255单元 CS；8255单元 PB0~PB7 → 开关及LED显示单元 D0~D7"
      ],
      "demoTip": "拧动实验箱 0~5V 电位器，8 颗 LED 会随电压从全灭(00H)线性变化到全亮(FFH)，老师一眼认可！",
      "modules": [
        2,
        3,
        4,
        6
      ],
      "code": "; B17_ADC_TO_LED  ADC0809 采电压直接送 LED（拧电位器灯跟着变）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nAD_PORT EQU 0600H\nPORT_B  EQU 0642H\nCTRL_55 EQU 0646H\n\nDGROUP GROUP STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE\n\nSTART:\n    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。\n    MOV DX, CTRL_55\n    MOV AL, 80H\n    OUT DX, AL\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    MOV DX, AD_PORT\n    OUT DX, AL\n    MOV CX, 300H\nW1: LOOP W1\n    IN  AL, DX\n    ; 输出到 B 口：换成 LED 端口地址，AL 中仍是刚读到的开关数据。\n    MOV DX, PORT_B\n    OUT DX, AL\n    JMP MAIN_LP\n\nCODE ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B18_ADC_TO_SCREEN",
      "shortId": "B18",
      "cat": "ada",
      "title": "B18：ADC0809 采电压直接十六进制打印到屏幕（免 8255）",
      "scoreTag": "稳拿：极简 A/D 采样验收分",
      "whenToUse": "连 8255 都不想接？只要接好 ADC0809，直接把电压原码 00~FF 打印在电脑屏幕上给老师看！",
      "wiring": [
        "系统总线 IOY0 → A/D转换单元 CS；系统总线 CLK → A/D转换单元 CLK",
        "A/B/C → GND（选 IN0）；电位器 ADJ → IN0"
      ],
      "demoTip": "运行后屏幕每隔半秒打印一次当前 2 位十六进制值（如 00 4D 80 CC FF），拧电位器数值立刻变化。",
      "modules": [
        2,
        4
      ],
      "code": "; B18_ADC_TO_SCREEN  ADC0809 采电压直接十六进制打印到屏幕（免 8255）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nAD_PORT EQU 0600H\n\nDGROUP GROUP STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE\n\n; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。\nSTART:\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    MOV DX, AD_PORT\n    OUT DX, AL\n    MOV CX, 300H\nW1: LOOP W1\n    IN  AL, DX\n    CALL PRINT_HEX\n    MOV DL, ' '\n    MOV AH, 02H\n    INT 21H\n    MOV CX, 0FFFFH\nW2: NOP\n    LOOP W2\n    JMP MAIN_LP\n\n    ; 子程序：将当前字符或转换后的数值送到屏幕。\nPRINT_HEX PROC NEAR\n    PUSH AX\n    PUSH CX\n    PUSH DX\n    PUSH AX\n    MOV CL, 4\n    SHR AL, CL\n    CALL PRT_NIB\n    POP AX\n    AND AL, 0FH\n    CALL PRT_NIB\n    POP DX\n    POP CX\n    POP AX\n    RET\nPRT_NIB:\n    ADD AL, 30H\n    CMP AL, 39H\n    JBE PN_GO\n    ADD AL, 7\nPN_GO:\n    MOV DL, AL\n    MOV AH, 02H\n    INT 21H\n    RET\nPRINT_HEX ENDP\n\nCODE ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B19_DAC_SAWTOOTH",
      "shortId": "B19",
      "cat": "ada",
      "title": "B19：DAC7528 输出标准锯齿波（配示波器秒出波形）",
      "scoreTag": "稳拿：D/A 波形发生器保底分",
      "whenToUse": "任何波形发生器大题（键盘切波形/调频率/调幅值）写不出来时，先在示波器上拉出漂亮锯齿波稳拿基础分！",
      "wiring": [
        "系统总线 IOY0 → D/A转换单元 CS（如与8255冲突改 IOY2，同步改代码 EQU）",
        "D/A转换单元 OUT → A/D转换单元 IN0；A/D转换单元 CS → IOY3（示波器专用固定！）",
        "A/D转换单元 A/B/C → GND，CLK 接系统总线 CLK"
      ],
      "demoTip": "运行后在 TDX-PTE 打开“虚拟仪器 → 示波器”，点击运行即可看到连续锯齿波！",
      "modules": [
        5,
        7
      ],
      "code": "; B19_DAC_SAWTOOTH  DAC7528 输出标准锯齿波（配示波器秒出波形）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nDA_PORT EQU 0600H\n\nDGROUP GROUP STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE\n\nSTART:\n    XOR AL, AL\n    MOV DX, DA_PORT\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    OUT DX, AL\n    INC AL\n    MOV CX, 20H\nD1: LOOP D1\n    JMP MAIN_LP\n\nCODE ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B20_DAC_SQUARE_TRI",
      "shortId": "B20",
      "cat": "ada",
      "title": "B20：DAC7528 输出标准方波（可调占空比/幅值）",
      "scoreTag": "稳拿：方波/占空比变形基础分",
      "whenToUse": "题目考“25% 占空比方波”或“键盘切换方波/三角波”，先交这个调好高/低电平比例的独立方波！",
      "wiring": [
        "系统总线 IOY0 → D/A转换单元 CS；D/A转换单元 OUT → A/D转换单元 IN0",
        "A/D转换单元：CS → IOY3，A/B/C → GND，CLK 接系统总线 CLK"
      ],
      "demoTip": "示波器上应看到高低两个平台。调整 H1、L1 上方各自的 MOV CX 初值可改变两段时长。",
      "modules": [
        5,
        7
      ],
      "code": "; B20_DAC_SQUARE_TRI  DAC7528 输出标准方波（可调占空比/幅值）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nDA_PORT EQU 0600H\n\nDGROUP GROUP STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE\n\nSTART:\n    MOV DX, DA_PORT\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    MOV AL, 0FFH\n    OUT DX, AL\n    MOV CX, 200H\nH1: LOOP H1\n    MOV AL, 00H\n    OUT DX, AL\n    MOV CX, 200H\nL1: LOOP L1\n    JMP MAIN_LP\n\nCODE ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B24_ADC_EOC_POLL",
      "shortId": "B24",
      "cat": "ada",
      "title": "B24：ADC0809 查询 EOC 结束标志采样（带超时防死锁）",
      "scoreTag": "稳拿：高频考点“查 EOC 替代延时”分",
      "whenToUse": "模拟题和考场极爱考“不用固定延时，用 8255 PC0 查询 ADC 的 EOC 引脚”，背不住就直接抄这套！",
      "wiring": [
        "系统总线 IOY0 → A/D转换单元 CS；ADJ → IN0；A/B/C → GND；CLK 接系统总线 CLK",
        "系统总线 IOY1 → 8255单元 CS；A/D转换单元 EOC → 8255单元 PC0；8255单元 PB0~PB7 → 开关及LED显示单元 D0~D7"
      ],
      "demoTip": "先等 EOC 变低，再等 EOC 变高。任一阶段超时都让 LED 显示 80H，再继续尝试采样。",
      "modules": [
        2,
        3,
        4
      ],
      "code": "; B24_ADC_EOC_POLL  ADC0809 查询 EOC 结束标志采样（带超时防死锁）。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nAD_PORT EQU 0600H\nPORT_B  EQU 0642H\nPORT_C  EQU 0644H\nCTRL_55 EQU 0646H\n\nDGROUP GROUP STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE\n\n; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。\nSTART:\n    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。\n    MOV DX, CTRL_55\n    MOV AL, 81H\n    OUT DX, AL\n\n; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。\nMAIN_LP:\n    MOV DX, AD_PORT\n    OUT DX, AL\n\n    MOV CX, 1000H\nWAIT_LO:\n    MOV DX, PORT_C\n    IN  AL, DX\n    TEST AL, 01H\n    JZ  WAIT_HI_INIT\n    LOOP WAIT_LO\n    JMP SAMPLE_TIMEOUT\nWAIT_HI_INIT:\n    MOV CX, 2000H\nWAIT_HI:\n    MOV DX, PORT_C\n    IN  AL, DX\n    TEST AL, 01H\n    JNZ READ_RES\n    LOOP WAIT_HI\nSAMPLE_TIMEOUT:\n    MOV AL, 80H\n    JMP OUT_LED\nREAD_RES:\n    MOV DX, AD_PORT\n    IN  AL, DX\nOUT_LED:\n    MOV DX, PORT_B\n    OUT DX, AL\n    JMP MAIN_LP\n\nCODE ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B21_8251_LOOP_CHAR",
      "shortId": "B21",
      "cat": "misc",
      "title": "B21：8251 串口 9600bps 自发自收并屏幕回显",
      "scoreTag": "稳拿：8251 复位/方式字/波特率全套分",
      "whenToUse": "遇到串口通信、PC 联机收发题，协议或缓冲区写不出时，直接短接 TXD→RXD 跑通自发自收稳拿大半分数！",
      "wiring": [
        "系统总线 IOY0 → 8251单元 CS；XA1 → 8251 C/D(A0)；1.8432M → 8251单元 CLK",
        "系统总线 IOY1 → 8254单元 CS（CH2 时钟与输出板内已连 8251）",
        "8251单元 TXD → 8251单元 RXD（自环短接一根线！）"
      ],
      "demoTip": "程序以 9600 bps 回环收发，屏幕应回显 8 个 A 并结束。若改 4800 bps，将初值 12 改为 24。",
      "modules": [
        0,
        9
      ],
      "code": "; B21_8251_LOOP_CHAR  8251 串口 9600bps 自发自收并屏幕回显。\n\n; 端口与参数：片选地址和常量集中定义，改接线或题目参数时先核对这里。\nU_DATA  EQU 0600H\nU_CTRL  EQU 0602H\nT_C2    EQU 0644H\nT_CTRL  EQU 0646H\n\nDGROUP GROUP STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE\n\n; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。\nSTART:\n    MOV DX, T_CTRL\n    MOV AL, 0B6H\n    OUT DX, AL\n    MOV DX, T_C2\n    MOV AX, 12\n    OUT DX, AL\n    MOV AL, AH\n    OUT DX, AL\n\n    MOV DX, U_CTRL\n    XOR AL, AL\n    OUT DX, AL\n    OUT DX, AL\n    OUT DX, AL\n    ; 配置 8251：软件复位后写方式字和命令字，再进行串口收发。\n    MOV AL, 40H\n    OUT DX, AL\n    MOV AL, 4EH\n    OUT DX, AL\n    MOV AL, 27H\n    OUT DX, AL\n\n    MOV CX, 8\nSEND_LP:\n\n; 查询 TxRDY 位，发送端准备好后才写数据。\nWAIT_TX:\n    MOV DX, U_CTRL\n    IN  AL, DX\n    TEST AL, 01H\n    JZ  WAIT_TX\n    MOV DX, U_DATA\n    MOV AL, 'A'\n    OUT DX, AL\n\n; 查询 RxRDY 位，有数据可读后才读取串口。\nWAIT_RX:\n    MOV DX, U_CTRL\n    IN  AL, DX\n    TEST AL, 02H\n    JZ  WAIT_RX\n    MOV DX, U_DATA\n    IN  AL, DX\n    MOV DL, AL\n    MOV AH, 02H\n    INT 21H\n    LOOP SEND_LP\n\n    MOV AX, 4C00H\n    INT 21H\n\nCODE ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B22_SRAM_WRITE_VERIFY",
      "shortId": "B22",
      "cat": "misc",
      "title": "B22：SRAM 6264 写入 16 字节并自动回读校验（印 OK/ER）",
      "scoreTag": "稳拿：存储器扩展读写校验分",
      "whenToUse": "遇到 SRAM 存储器扩展、中断记录数据到 8000H:xxxx 的题目，先跑它证明 SRAM 接线和读写全正常！",
      "wiring": [
        "按讲义图 3-2-4 接好 SRAM 6264（MY0 片选对应段址 8000H）",
        "不占用 IOY0~IOY3 片选！"
      ],
      "demoTip": "向 8000H:0000H~000FH 写入 00H~0FH 后逐字节回读对比，全对屏幕印 \"OK\"，有错印 \"ER\"！",
      "modules": [
        10
      ],
      "code": "; B22_SRAM_WRITE_VERIFY  SRAM 6264 写入 16 字节并自动回读校验（印 OK/ER）。\n\nDGROUP GROUP STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE\n\n; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。\nSTART:\n    ; 外扩 SRAM 的段地址是 8000H，用 ES 配合偏移访问。\n    MOV AX, 8000H\n    MOV ES, AX\n    XOR SI, SI\n    MOV CX, 16\n    XOR AL, AL\nWR_LP:\n    MOV ES:[SI], AL\n    INC SI\n    INC AL\n    LOOP WR_LP\n\n    XOR SI, SI\n    MOV CX, 16\n    XOR AL, AL\nRD_LP:\n    CMP ES:[SI], AL\n    JNE FAIL_OUT\n    INC SI\n    INC AL\n    LOOP RD_LP\n\n    MOV DL, 'O'\n    MOV AH, 02H\n    INT 21H\n    MOV DL, 'K'\n    INT 21H\n    JMP EXIT_DOS\nFAIL_OUT:\n    MOV DL, 'E'\n    MOV AH, 02H\n    INT 21H\n    MOV DL, 'R'\n    INT 21H\nEXIT_DOS:\n    MOV AX, 4C00H\n    INT 21H\n\nCODE ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    },
    {
      "id": "B23_SCREEN_ID_MENU",
      "shortId": "B23",
      "cat": "misc",
      "title": "B23：零接线纯软件保底 — 屏幕打印学号提示 + 按键安全退出",
      "scoreTag": "稳拿：界面/学号打印/安全退出分",
      "whenToUse": "任何要求“程序启动在屏幕显示学号/菜单，按任意键或 Q 键退出”的题目，直接拿它当外壳框架！",
      "wiring": [
        "零接线！纯软件即可在 TDX-PTE 中直接编译运行验收。"
      ],
      "demoTip": "运行后先打印你的学号与提示语，等待按键；按下 Q/q 后干净返回 DOS（退出前可插入恢复 8259 掩码代码）。",
      "modules": [
        7
      ],
      "code": "; B23_SCREEN_ID_MENU  零接线纯软件保底 — 屏幕打印学号提示 + 按键安全退出。\n\nDGROUP GROUP DATA_SEG, STACK_SEG\n\nCODE SEGMENT WORD PUBLIC 'CODE'\nASSUME CS:CODE, DS:DGROUP, SS:DGROUP\n\nSTART:\n    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。\n    MOV AX, DGROUP\n    MOV DS, AX\n    MOV DX, OFFSET MSG_ID\n    MOV AH, 09H\n    INT 21H\n\nWAIT_Q:\n    MOV AH, 01H\n    INT 21H\n    CMP AL, 'q'\n    JE  DO_EXIT\n    CMP AL, 'Q'\n    JE  DO_EXIT\n    JMP WAIT_Q\n\nDO_EXIT:\n    MOV DX, OFFSET MSG_BYE\n    MOV AH, 09H\n    INT 21H\n    MOV AX, 4C00H\n    INT 21H\n\nCODE ENDS\n\n; 数据段：保存运行状态、缓冲区和程序需要的查找表。\nDATA_SEG SEGMENT WORD PUBLIC 'DATA'\nMSG_ID  DB 'ID: 240101  Press Q to exit...', 0DH, 0AH, '$'\nMSG_BYE DB 0DH, 0AH, 'Exit OK!', 0DH, 0AH, '$'\nDATA_SEG ENDS\n\n; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。\nSTACK_SEG SEGMENT PARA STACK 'STACK'\n    DB 100H DUP (?)\nSTACK_SEG ENDS\n\nEND START"
    }
  ]
};
