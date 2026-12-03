; E06B1  KK1 按 5 次打印 M。
;====================================================
; 实验六基础题一：8254单脉冲计数，每按KK1+ 5次打印'M'
; 接线：8254 CS->IOY0，KK1+->CLK0，+5V->GATE0，OUT0->主片IR7（ESC退出）
;====================================================

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX
    MOV WORD PTR CS:PENDING, 0
    CALL REARM_COUNTER     ; 装入8254通道0初值

    ; 一、保存旧向量/掩码并安装IR7中断
    CLI
    XOR AX, AX
    MOV ES, AX
    IN  AL, 21H
    MOV OLD_MASK, AL
    MOV AX, ES:[3CH]
    MOV OLD_IRQ7_OFF, AX
    MOV AX, ES:[3CH+2]
    MOV OLD_IRQ7_SEG, AX
    MOV WORD PTR ES:[3CH], OFFSET HANDLE_IRQ7
    MOV WORD PTR ES:[3CH+2], CS
    MOV AL, OLD_MASK
    AND AL, 07FH           ; 放通IR7，保留系统IR4
    OUT 21H, AL
    STI

    ; 二、主循环：检测到计满事件则显示字符，并轮询ESC退出
MAIN_LOOP:
    CLI
    CMP WORD PTR CS:PENDING, 0
    JE  NO_EVENT
    DEC WORD PTR CS:PENDING
    STI
    ; ★ 改编点：改显示字符只改下面 MOV AL, 'M'（如 'A' 或 '5'）
    MOV AH, 01H
    MOV AL, 'M'
    INT 10H
    JMP CHECK_ESCAPE

NO_EVENT:
    STI

CHECK_ESCAPE:
    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

    ; 退出恢复现场
    CLI
    MOV AL, OLD_MASK
    OUT 21H, AL
    XOR AX, AX
    MOV ES, AX
    MOV AX, OLD_IRQ7_OFF
    MOV ES:[3CH], AX
    MOV AX, OLD_IRQ7_SEG
    MOV ES:[3CH+2], AX
    STI
    MOV AX, 4C00H
    INT 21H

    ; 三、重装8254通道0（方式0计满后需重装才能继续下一轮计数）
REARM_COUNTER PROC NEAR
    MOV DX, 0606H
    MOV AL, 10H            ; 10H=00010000B：通道0，只写低字节，方式0，二进制
    OUT DX, AL
    ; ★ 注意：方式0首拍装载，计N次须写N-1（实测按N次时按讲义调）
    MOV DX, 0600H
    MOV AL, 4
    OUT DX, AL
    RET
REARM_COUNTER ENDP

    ; 四、IR7中断：记录事件、重装计数器并发EOI
HANDLE_IRQ7:
    INC WORD PTR CS:PENDING
    PUSH AX
    PUSH DX
    CALL REARM_COUNTER
    POP DX
    MOV AL, 67H            ; IR7特殊EOI
    OUT 20H, AL
    POP AX
    IRET

PENDING DW 0

CODE ENDS

DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK DB 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
DATA_SEG ENDS

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
