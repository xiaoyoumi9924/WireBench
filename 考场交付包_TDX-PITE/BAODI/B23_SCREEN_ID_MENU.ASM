; B23_SCREEN_ID_MENU  零接线纯软件保底 — 屏幕打印学号提示 + 按键安全退出。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。
    MOV AX, DGROUP
    MOV DS, AX
    MOV DX, OFFSET MSG_ID
    MOV AH, 09H
    INT 21H

WAIT_Q:
    MOV AH, 01H
    INT 21H
    CMP AL, 'q'
    JE  DO_EXIT
    CMP AL, 'Q'
    JE  DO_EXIT
    JMP WAIT_Q

DO_EXIT:
    MOV DX, OFFSET MSG_BYE
    MOV AH, 09H
    INT 21H
    MOV AX, 4C00H
    INT 21H

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
MSG_ID  DB 'ID: 240101  Press Q to exit...', 0DH, 0AH, '$'
MSG_BYE DB 0DH, 0AH, 'Exit OK!', 0DH, 0AH, '$'
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START