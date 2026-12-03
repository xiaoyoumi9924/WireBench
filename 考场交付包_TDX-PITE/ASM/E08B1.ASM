;====================================================
; E08B1  实验八基础题一：数码管逐个显示0~9，从右向左依次移动
; 接线：8255 CS->IOY0，PA0~PA5->位选X1~X6(低有效)，PB0~PB7->段码a~dp(共阴)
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

    ; 二、外层循环数字0~9，内层循环位选5->0（从右往左移动）
    XOR BX, BX             ; BX = 当前数字索引（0~9）
NEXT_CHARACTER:
    MOV SI, 5              ; ★ 改编点：改从左向右移：初值改0，下方DEC SI改INC SI，JNS改CMP SI,6 / JB
NEXT_POSITION:
    MOV AL, SEG_CODES[BX]  ; 取数字BX的共阴段码
    MOV AH, DIGIT_MASKS[SI] ; 取第SI位的位选码
    CALL SHOW_DIGIT
    MOV DI, 120            ; ★ 改编点：改移动速度调DI（改小变快，改大变慢）
POSITION_HOLD:
    CALL HOLD_DIGIT
    DEC DI
    JNZ POSITION_HOLD
    DEC SI                 ; 向左移动一位（5->4->3->2->1->0）
    JNS NEXT_POSITION

    INC BX
    CMP BX, 10             ; ★ 改编点：若要求显示0~F全部16个十六进制字符，改为 CMP BX, 16
    JB  NEXT_CHARACTER
    XOR BX, BX
    JMP NEXT_CHARACTER

    ; 三、送单管显示（先灭段码->送位选->送段码，彻底消除鬼影）
SHOW_DIGIT PROC NEAR
    MOV DX, 0602H
    XCHG AL, AH
    PUSH AX
    XOR AL, AL
    OUT DX, AL             ; 先消隐
    POP AX
    MOV DX, 0600H
    OUT DX, AL             ; 输出位选（低电平有效）
    MOV DX, 0602H
    MOV AL, AH
    OUT DX, AL             ; 输出段码
    RET
SHOW_DIGIT ENDP

BLANK_DISPLAY PROC NEAR
    MOV AX, 0FF00H         ; 位选全高(FFH)、段码全灭(00H)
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

CODE ENDS

DATA_SEG SEGMENT WORD PUBLIC 'DATA'
DIGIT_MASKS DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH ; 左1~右6位选码
SEG_CODES   DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H ; 0~7共阴段码
            DB 7FH, 6FH, 77H, 7CH, 39H, 5EH, 79H, 71H ; 8~F共阴段码
DATA_SEG ENDS

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
