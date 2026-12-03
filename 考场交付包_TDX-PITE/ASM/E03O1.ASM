;====================================================
; E03O1  实验三选做：双中断控制LED循环左/右移
; 现象：初始D7亮；按KK1+(IR6)向右循环移，按KK2+(IR7)向左循环移
; 接线：KK1+->IR6，KK2+->IR7，8255 CS->IOY1，PB0~PB7->D0~D7
;====================================================

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 一、初始化8255及初始灯位
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL
    MOV AL, 80H            ; ★ 改编点：初始灯位（80H=D7亮；D0亮改01H，D3亮改08H，同时同步改底部LED_STATE）
    MOV CS:LED_STATE, AL
    MOV BYTE PTR CS:MOVE_DIR, 0 ; ★ 改编点：若要求上电就自动移灯，改为DIR_RIGHT或DIR_LEFT
    MOV BYTE PTR CS:MOVE_NOW, 0
    MOV DX, 0642H
    OUT DX, AL

    ; 二、安装IR6和IR7中断向量并放通屏蔽位
    CLI
    XOR AX, AX
    MOV ES, AX
    IN  AL, 21H
    MOV OLD_MASK, AL
    MOV AX, ES:[38H]
    MOV OLD_IRQ6_OFF, AX
    MOV AX, ES:[38H+2]
    MOV OLD_IRQ6_SEG, AX
    MOV WORD PTR ES:[38H], OFFSET HANDLE_IRQ6
    MOV WORD PTR ES:[38H+2], CS
    MOV AX, ES:[3CH]
    MOV OLD_IRQ7_OFF, AX
    MOV AX, ES:[3CH+2]
    MOV OLD_IRQ7_SEG, AX
    MOV WORD PTR ES:[3CH], OFFSET HANDLE_IRQ7
    MOV WORD PTR ES:[3CH+2], CS
    MOV AL, OLD_MASK
    AND AL, 03FH           ; 放通IR6、IR7，保留IR4
    OUT 21H, AL
    STI

    ; 三、主循环：按当前方向移位并延时，收到新中断立即切换方向
MAIN_LOOP:
    CLI
    MOV BL, CS:MOVE_DIR
    MOV BYTE PTR CS:MOVE_NOW, 0
    STI
    CMP BL, 0
    JE  IDLE_CHECK

    MOV AL, CS:LED_STATE
    CMP BL, 1
    JE  DO_RIGHT
    ROL AL, 1              ; ★ 改编点：左移1位；若要求每次移2位，写两行ROL AL,1（8086不支持ROL AL,2）
    JMP APPLY_LED
DO_RIGHT:
    ROR AL, 1              ; ★ 改编点：右移1位；若要求每次移2位，写两行ROR AL,1（8086不支持ROR AL,2）
APPLY_LED:
    CALL UPDATE_LED

    ; 步进延时（期间随时响应新方向中断或ESC）
    MOV BX, 80
WAIT_STEP:
    CMP BYTE PTR CS:MOVE_NOW, 0
    JNE MAIN_LOOP
    CALL CHECK_ESC
    JC  EXIT_PROG
    MOV CX, 4000
STEP_INNER:
    LOOP STEP_INNER
    DEC BX
    JNZ WAIT_STEP
    JMP MAIN_LOOP

IDLE_CHECK:
    CALL CHECK_ESC
    JC  EXIT_PROG
    JMP MAIN_LOOP

EXIT_PROG:
    CLI
    MOV AL, OLD_MASK
    OUT 21H, AL
    XOR AX, AX
    MOV ES, AX
    MOV AX, OLD_IRQ6_OFF
    MOV ES:[38H], AX
    MOV AX, OLD_IRQ6_SEG
    MOV ES:[38H+2], AX
    MOV AX, OLD_IRQ7_OFF
    MOV ES:[3CH], AX
    MOV AX, OLD_IRQ7_SEG
    MOV ES:[3CH+2], AX
    STI
    MOV AX, 4C00H
    INT 21H

CHECK_ESC PROC NEAR
    MOV AH, 01H
    INT 16H
    JZ  NO_ESC
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE NO_ESC
    STC
    RET
NO_ESC:
    CLC
    RET
CHECK_ESC ENDP

    ; 四、IR6（KK1+）：设为右移
HANDLE_IRQ6:
    PUSH AX
    MOV BYTE PTR CS:MOVE_DIR, 1 ; ★ 改编点：交换KK1/KK2方向时，把这里改DIR_LEFT，下方改DIR_RIGHT
    MOV BYTE PTR CS:MOVE_NOW, 1
    MOV AL, 66H
    OUT 20H, AL
    POP AX
    IRET

    ; 五、IR7（KK2+）：设为左移
HANDLE_IRQ7:
    PUSH AX
    MOV BYTE PTR CS:MOVE_DIR, 2  ; ★ 改编点：同上；若要求按KK2暂停，这里改为DIR_STOP
    MOV BYTE PTR CS:MOVE_NOW, 1
    MOV AL, 67H
    OUT 20H, AL
    POP AX
    IRET

UPDATE_LED PROC NEAR
    PUSH DX
    MOV CS:LED_STATE, AL
    MOV DX, 0642H
    OUT DX, AL
    POP DX
    RET
UPDATE_LED ENDP

LED_STATE DB 80H           ; ★ 改编点：与START中初始灯位保持一致
MOVE_DIR  DB 0
MOVE_NOW  DB 0

CODE ENDS

DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK DB 0
OLD_IRQ6_OFF DW 0
OLD_IRQ6_SEG DW 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
DATA_SEG ENDS

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
