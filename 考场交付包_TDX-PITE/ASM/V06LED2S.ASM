;====================================================
; V06LED2S  实验六高频变形：8254定时2秒中断，LED每2秒增亮1盏
; 现象：2s->01H，4s->03H，6s->07H... 16s全亮（接线与E06O1完全相同）
; 接线：8254 CS->IOY0，18.432KHz->CLK0，+5V->GATE0，OUT0->IR7；8255 CS->IOY1
;====================================================

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 一、初始化8255并全灭LED（★ 改编点：改流水灯时下面初值改为 MOV AL, 01H 或 80H）
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL
    XOR AL, AL
    MOV CS:LED_STATE, AL
    MOV DX, 0642H
    OUT DX, AL

    ; 二、安装IR7中断并启动2秒定时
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
    CALL PROGRAM_SECOND_TIMER
    MOV AL, OLD_MASK
    AND AL, 07FH
    OUT 21H, AL
    STI

    ; 三、主循环等待ESC退出
MAIN_LOOP:
    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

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

    ; 四、IR7中断：每2秒递增亮1盏灯
HANDLE_IRQ7:
    PUSH AX
    PUSH DX

    CMP BYTE PTR CS:SKIP_EDGE, 0
    JE  TIMER_TICK
    MOV BYTE PTR CS:SKIP_EDGE, 0
    JMP TIMER_EOI

    ; ★ 改编点：左移累加；改流水灯换ROL AL,1，改全闪换XOR AL,0FFH
TIMER_TICK:
    MOV AL, CS:LED_STATE
    SHL AL, 1
    OR  AL, 01H
    MOV CS:LED_STATE, AL
    MOV DX, 0642H
    OUT DX, AL

TIMER_EOI:
    MOV AL, 67H
    OUT 20H, AL
    POP DX
    POP AX
    IRET

LED_STATE DB 0

    ; 五、8254通道0方式2（18.432KHz / 36864 = 0.5Hz即2秒）
    ; ★ 改编点：初值 = 18432 * 秒数（1s=18432，2s=36864，3s=55296，0.5s=9216）
PROGRAM_SECOND_TIMER PROC NEAR
    MOV DX, 0606H
    MOV AL, 34H
    OUT DX, AL
    MOV DX, 0600H
    MOV AX, 36864
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    MOV AL, 0AH
    OUT 20H, AL
    IN  AL, 20H
    AND AL, 80H
    MOV CS:SKIP_EDGE, AL
    RET
PROGRAM_SECOND_TIMER ENDP

SKIP_EDGE DB 0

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
