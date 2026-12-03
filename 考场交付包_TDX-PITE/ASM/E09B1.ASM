;====================================================
; E09B1  实验九基础题：4x4矩阵键盘扫描，新键值从最右端补入并左移
; 接线：8255 CS->IOY0，PA0~PA5->位选(其中PA0~PA3兼键盘列X1~X4)
;       PB0~PB7->段码，PC0~PC3<-键盘行Y1~Y4
;====================================================

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 一、初始化8255：81H=10000001B（PA/PB输出，PC低4位输入）
    MOV DX, 0606H
    MOV AL, 81H
    OUT DX, AL
    CALL BLANK_DISPLAY

    CALL CLEAR_BUFFER

    ; 二、主循环：刷新显示 -> 检测单次新按键 -> 左移缓冲并在最右端填入新键
MAIN_LOOP:
    CALL REFRESH_DISPLAY
    CALL GET_KEY_EVENT     ; CF=0表示有新键按下，AL=键值(0~0FH)
    JC  MAIN_LOOP

    XOR BX, BX             ; ★ 改编点：若要求按F键清屏或退出，在此处加 CMP AL,0FH 分支
    MOV BL, AL
    ; 缓冲区整体左移1位（[1..5] -> [0..4]）
    MOV AX, WORD PTR DISPLAY_BUF[1]
    MOV WORD PTR DISPLAY_BUF[0], AX
    MOV AX, WORD PTR DISPLAY_BUF[3]
    MOV WORD PTR DISPLAY_BUF[2], AX
    MOV AL, DISPLAY_BUF[5]
    MOV DISPLAY_BUF[4], AL
    MOV AL, SEG_CODES[BX]  ; 取新键段码
    MOV DISPLAY_BUF[5], AL ; ★ 改编点：放入最右位[5]；若要只显示单键在最右位，删掉上面6行移位代码即可
    JMP MAIN_LOOP

CLEAR_BUFFER PROC NEAR
    XOR AX, AX
    MOV WORD PTR DISPLAY_BUF[0], AX
    MOV WORD PTR DISPLAY_BUF[2], AX
    MOV WORD PTR DISPLAY_BUF[4], AX
    RET
CLEAR_BUFFER ENDP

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

BLANK_DISPLAY PROC NEAR
    MOV AX, 0FF00H
    CALL SHOW_DIGIT
    RET
BLANK_DISPLAY ENDP

HOLD_DIGIT PROC NEAR
    PUSH CX
    MOV CX, 2400
DISPLAY_DELAY:
    LOOP DISPLAY_DELAY
    POP CX
    RET
HOLD_DIGIT ENDP

    ; 三、按键消抖与边沿检测（连续3次采样一致且从抬起->按下才返回CF=0）
GET_KEY_EVENT PROC NEAR
    CALL SCAN_KEYS
    CMP AL, KEY_CANDIDATE
    JE  SAME_SAMPLE
    MOV KEY_CANDIDATE, AL
    MOV KEY_STREAK, 1
    JMP NO_KEY_EVENT

SAME_SAMPLE:
    CMP KEY_STREAK, 3      ; 消抖阈值：连续3次相同
    JAE NO_KEY_EVENT
    INC KEY_STREAK
    CMP KEY_STREAK, 3
    JB  NO_KEY_EVENT

    CMP AL, 0FFH           ; 0FFH=无键按下，清除按住锁存标志
    JNE CHECK_PRESS
    MOV KEY_HELD, 0
    JMP NO_KEY_EVENT

CHECK_PRESS:
    CMP AL, 0FEH           ; 0FEH=多键同时按下，忽略
    JE  NO_KEY_EVENT
    CMP KEY_HELD, 0
    JNE NO_KEY_EVENT
    MOV KEY_HELD, 1
    CLC                    ; CF=0：返回有效单键AL(0~15)
    RET
NO_KEY_EVENT:
    STC                    ; CF=1：无新按键事件
    RET
GET_KEY_EVENT ENDP

    ; 四、4x4矩阵键盘逐列扫描（返回：0~15键值 / 0FFH无键 / 0FEH多键）
SCAN_KEYS PROC NEAR
    CALL BLANK_DISPLAY
    XOR SI, SI             ; SI = 列号(0~3)
    MOV DI, 0FFH

SCAN_COLUMN:
    MOV AL, DIGIT_MASKS[SI] ; 依次拉低PA0~PA3（X1~X4）
    MOV DX, 0600H
    OUT DX, AL
    MOV CX, 20
SETTLE_COLUMN:
    LOOP SETTLE_COLUMN
    MOV DX, 0604H
    IN  AL, DX             ; 读行线Y1~Y4（按下为低电平）
    NOT AL                 ; 取反后1表示有键按下
    AND AL, 0FH
    JZ  NEXT_COLUMN

    XOR BX, BX
    MOV BL, AL
    MOV AL, ROW_BASE[BX]   ; 查行基址（0/4/8/12，多行按返回0FEH）
    CMP AL, 0FEH
    JE  MULTIPLE_KEYS
    CMP DI, 0FFH
    JNE MULTIPLE_KEYS
    XOR AH, AH
    ADD AX, SI             ; 键值 = 行基址 + 列号（0~F）
    MOV DI, AX
NEXT_COLUMN:
    INC SI
    CMP SI, 4
    JB  SCAN_COLUMN
    JMP KEYS_SCANNED

MULTIPLE_KEYS:
    MOV DI, 0FEH
KEYS_SCANNED:
    CALL BLANK_DISPLAY
    MOV AX, DI
    RET
SCAN_KEYS ENDP

CODE ENDS

DATA_SEG SEGMENT WORD PUBLIC 'DATA'
DIGIT_MASKS DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH
SEG_CODES   DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H
            DB 7FH, 6FH, 77H, 7CH, 39H, 5EH, 79H, 71H

ROW_BASE DB 0FFH, 0, 4, 0FEH, 8, 0FEH, 0FEH, 0FEH
         DB 12, 0FEH, 0FEH, 0FEH, 0FEH, 0FEH, 0FEH, 0FEH
KEY_CANDIDATE DB 0FFH
KEY_STREAK    DB 0
KEY_HELD      DB 0
DISPLAY_BUF   DB 6 DUP(0)
DATA_SEG ENDS

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
