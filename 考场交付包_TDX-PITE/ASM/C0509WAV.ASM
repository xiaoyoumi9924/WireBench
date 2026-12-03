; C0509WAV  键盘选波形发生器（1 锯齿、2 方波、3 三角、4 正弦，数码管同步显示波形号）。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 81H，方式 0，A、B 口输出，C 口高四位输出、低四位输入。
    MOV DX, 0606H
    MOV AL, 81H
    OUT DX, AL
    CALL BLANK_DISPLAY
    MOV BYTE PTR DISPLAY_BUF[5], 06H

; 大模块：主循环。持续刷新数码管，处理读到的按键或运行状态。
MAIN_LOOP:
    CALL STEP_DAC
    CALL REFRESH_DISPLAY
    CALL GET_KEY_EVENT
    JC  MAIN_LOOP
    CMP AL, 0FH
    JE  QUIT
    CMP AL, 1
    JB  MAIN_LOOP
    CMP AL, 4
    JA  MAIN_LOOP
    MOV WAVE_MODE, AL
    MOV PHASE_IDX, 0
    XOR BX, BX
    MOV BL, AL
    MOV AL, SEG_CODES[BX]
    MOV DISPLAY_BUF[5], AL
    JMP MAIN_LOOP

; 退出路径：结束当前实验并返回运行环境。
QUIT:
    CALL BLANK_DISPLAY
    MOV AX, 4C00H
    INT 21H

STEP_DAC PROC NEAR
    MOV AL, PHASE_IDX
    MOV BL, WAVE_MODE
    CMP BL, 1
    JE  W_SAW
    CMP BL, 2
    JE  W_SQR
    CMP BL, 3
    JE  W_TRI

    XOR BX, BX
    MOV BL, AL
    MOV AL, SINE_TAB[BX]
    JMP W_OUT
W_SAW:
    SHL AL, 1
    SHL AL, 1
    JMP W_OUT
W_SQR:
    CMP AL, 32
    JB  W_SQR_LO
    MOV AL, 0FFH
    JMP W_OUT
W_SQR_LO:
    XOR AL, AL
    JMP W_OUT
W_TRI:
    CMP AL, 32
    JB  W_TRI_UP
    MOV AH, 63
    SUB AH, AL
    MOV AL, AH
W_TRI_UP:
    SHL AL, 1
    SHL AL, 1
    SHL AL, 1
W_OUT:
    MOV DX, 0640H
    OUT DX, AL
    INC PHASE_IDX
    AND PHASE_IDX, 3FH
    RET
STEP_DAC ENDP

; 子程序：依次刷新各位数码管，让缓冲区内容连续显示。
REFRESH_DISPLAY PROC NEAR
    XOR SI, SI
REFRESH_NEXT:
    MOV AL, DISPLAY_BUF[SI]
    MOV AH, DIGIT_MASKS[SI]
    CALL SHOW_DIGIT
    CALL HOLD_DIGIT
    INC SI
    CMP SI, 6
    JB  REFRESH_NEXT
    CALL BLANK_DISPLAY
    RET
REFRESH_DISPLAY ENDP

; 子程序：换位前先关显示，再送段码和位选，避免换位时串亮。
SHOW_DIGIT PROC NEAR
    MOV DX, 0602H
    XCHG AL, AH
    PUSH AX
    XOR AL, AL
    OUT DX, AL
    POP AX
    MOV DX, 0600H
    OUT DX, AL
    MOV DX, 0602H
    MOV AL, AH
    OUT DX, AL
    RET
SHOW_DIGIT ENDP

; 子程序：关闭所有位选，使数码管熄屏。
BLANK_DISPLAY PROC NEAR
    MOV AX, 0FF00H
    CALL SHOW_DIGIT
    RET
BLANK_DISPLAY ENDP

    ; 子程序：消耗指定的循环次数，等待信号稳定或保持输出。
HOLD_DIGIT PROC NEAR
    PUSH CX
    MOV CX, 400

; 延时保持当前位亮起，也给按键扫描留出稳定时间。
DISPLAY_DELAY:
    LOOP DISPLAY_DELAY
    POP CX
    RET
HOLD_DIGIT ENDP

; 子程序：检测按键是否稳定，确认一次新按下才交给主程序。
GET_KEY_EVENT PROC NEAR
    CALL SCAN_KEYS
    CMP AL, KEY_CANDIDATE
    JE  SAME_SAMPLE
    MOV KEY_CANDIDATE, AL
    MOV KEY_STREAK, 1
    JMP NO_KEY_EVENT

; 原始按键值保持一致时继续确认，避免将抖动当成新键。
SAME_SAMPLE:
    CMP KEY_STREAK, 3
    JAE NO_KEY_EVENT
    INC KEY_STREAK
    CMP KEY_STREAK, 3
    JB  NO_KEY_EVENT
    CMP AL, 0FFH
    JNE CHECK_PRESS
    MOV KEY_HELD, 0
    JMP NO_KEY_EVENT

; 判断稳定键值是否属于一次新按下。
CHECK_PRESS:
    CMP AL, 0FEH
    JE  NO_KEY_EVENT
    CMP KEY_HELD, 0
    JNE NO_KEY_EVENT
    MOV KEY_HELD, 1
    CLC
    RET
NO_KEY_EVENT:
    STC
    RET
GET_KEY_EVENT ENDP

; 子程序：逐列输出扫描码、读取行输入，仅把有效单键换成键值。
SCAN_KEYS PROC NEAR
    CALL BLANK_DISPLAY
    XOR SI, SI
    MOV DI, 0FFH

; 逐列选通键盘并采样行线，换到下一列前保存结果。
SCAN_COLUMN:
    MOV AL, DIGIT_MASKS[SI]
    MOV DX, 0600H
    OUT DX, AL
    MOV CX, 20
SETTLE_COLUMN:
    LOOP SETTLE_COLUMN
    MOV DX, 0604H
    IN  AL, DX
    NOT AL
    AND AL, 0FH
    JZ  NEXT_COLUMN
    XOR BX, BX
    MOV BL, AL
    MOV AL, ROW_BASE[BX]
    CMP AL, 0FEH
    JE  MULTIPLE_KEYS
    CMP DI, 0FFH
    JNE MULTIPLE_KEYS
    XOR AH, AH
    ADD AX, SI
    MOV DI, AX
NEXT_COLUMN:
    INC SI
    CMP SI, 4
    JB  SCAN_COLUMN
    JMP KEYS_SCANNED

; 多键同时按下时不给出单键事件。
MULTIPLE_KEYS:
    MOV DI, 0FEH
KEYS_SCANNED:
    CALL BLANK_DISPLAY
    MOV AX, DI
    RET
SCAN_KEYS ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
DIGIT_MASKS   DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH
SEG_CODES     DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H
              DB 7FH, 6FH, 77H, 7CH, 39H, 5EH, 79H, 71H
ROW_BASE      DB 0FFH, 0, 4, 0FEH, 8, 0FEH, 0FEH, 0FEH
              DB 12, 0FEH, 0FEH, 0FEH, 0FEH, 0FEH, 0FEH, 0FEH

SINE_TAB      DB 128,140,152,165,176,188,199,209,218,226,234,240,245,250,253,254
              DB 255,254,253,250,245,240,234,226,218,209,199,188,176,165,152,140
              DB 128,115,103, 90, 79, 67, 56, 46, 37, 29, 21, 15, 10,  5,  2,  1
              DB   0,  1,  2,  5, 10, 15, 21, 29, 37, 46, 56, 67, 79, 90,103,115
KEY_CANDIDATE DB 0FFH
KEY_STREAK    DB 0
KEY_HELD      DB 0
DISPLAY_BUF   DB 6 DUP(0)
WAVE_MODE     DB 1
PHASE_IDX     DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
