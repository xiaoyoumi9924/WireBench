;====================================================
; E06O1  实验六选做：8254定时1秒中断，LED每秒递增亮1盏（8秒全亮）
; 接线：8254 CS->IOY0，18.432KHz->CLK0，+5V->GATE0，OUT0->IR7
;       8255 CS->IOY1，PB0~PB7->D0~D7（按PC键盘ESC退出）
;====================================================

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 一、初始化8255并熄灭全部LED（★ 改编点：改单灯流水灯时，下面初值改 MOV AL, 01H 或 80H）
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL
    XOR AL, AL
    MOV CS:LED_STATE, AL
    MOV DX, 0642H
    OUT DX, AL

    ; 二、安装IR7中断并启动8254 1秒定时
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
    AND AL, 07FH           ; 放通IR7，保留IR4
    OUT 21H, AL
    STI

    ; 三、主循环等待ESC退出，定时刷新在IR7中完成
MAIN_LOOP:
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

    ; 四、IR7中断：每秒更新一次LED花样
HANDLE_IRQ7:
    PUSH AX
    PUSH DX

    CMP BYTE PTR CS:SKIP_EDGE, 0 ; 过滤初始化瞬间产生的首个伪边沿
    JE  TIMER_TICK
    MOV BYTE PTR CS:SKIP_EDGE, 0
    JMP TIMER_EOI

    ; ★ 改编点：当前为逐盏累加(01->03->07->...->FF)
    ;   改循环左移流水灯：SHL/OR两行换 ROL AL,1（且START初值改01H）
    ;   改全亮全灭闪烁：两行换 XOR AL,0FFH；改二进制递增：换 INC AL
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

    ; 五、配置8254通道0方式2（18.432KHz / 18432 = 1Hz即1秒）
    ; ★ 改编点：改定时间隔只改下面 MOV AX, 18432（0.5s改9216，2s改36864，3s改55296）
PROGRAM_SECOND_TIMER PROC NEAR
    MOV DX, 0606H
    MOV AL, 34H
    OUT DX, AL
    MOV DX, 0600H
    MOV AX, 18432
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    ; 读8259 IRR检测是否有挂起的首个假触发边沿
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
