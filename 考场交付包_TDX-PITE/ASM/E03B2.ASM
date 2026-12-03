;====================================================
; E03B2  实验三基础题二：8259双中断优先级嵌套（红绿灯）
; 现象：平时LED全亮；KK1+(IR6)亮绿灯，KK2+(IR7)亮红灯，IR6可抢占IR7
; 接线：KK1+->IR6，KK2+->IR7，8255 CS->IOY1，PB0~PB7->D0~D7
;====================================================

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 一、初始化8255并点亮全部LED
    MOV DX, 0646H
    MOV AL, 90H            ; 方式0，PA输入，PB输出
    OUT DX, AL
    MOV AL, 0FFH           ; ★ 改编点：初始默认灯态（0FFH全亮；若要求初始全灭改00H）
    MOV CS:LED_STATE, AL
    MOV DX, 0642H
    OUT DX, AL

    ; 二、保存旧向量/旧掩码，安装IR6与IR7中断服务程序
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
    AND AL, 03FH           ; 03FH=00111111B，同时放通IR6和IR7，保留系统IR4
    OUT 21H, AL
    STI

    ; 三、主循环：等待中断响应，按ESC退出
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

    ; 四、IR6（高优先级）：亮绿灯并延时，可打断IR7
HANDLE_IRQ6:
    PUSH AX
    MOV AL, 01H
    CALL SHOW_LED
    MOV AL, 66H            ; IR6特殊EOI
    OUT 20H, AL
    POP AX
    IRET

    ; 五、IR7（低优先级）：亮红灯并延时，延时期间允许IR6抢占
HANDLE_IRQ7:
    PUSH AX
    MOV AL, 02H
    CALL SHOW_LED
    MOV AL, 67H            ; IR7特殊EOI
    OUT 20H, AL
    POP AX
    IRET

    ; 六、LED显示与可抢占延时子程序（返回后自动恢复中断前的灯态）
SHOW_LED PROC NEAR
    PUSH BX
    PUSH CX
    PUSH DX
    MOV BL, CS:LED_STATE   ; 保存被中断前的灯态（嵌套时可逐层恢复）
    MOV CS:LED_STATE, AL
    MOV DX, 0642H
    OUT DX, AL

    STI                    ; ★ 关键：延时前开中断，允许高优先级IR6抢占IR7
    MOV BH, 120            ; ★ 改编点：改亮灯持续时间调外层BH（越大延时越长）
DELAY_OUTER:
    MOV CX, 30000          ; 内层计数
DELAY_INNER:
    LOOP DELAY_INNER
    DEC BH
    JNZ DELAY_OUTER
    CLI                    ; 恢复灯态前关中断防止竞态

    MOV AL, BL             ; 恢复进入本中断前的LED状态
    MOV CS:LED_STATE, AL
    OUT DX, AL
    POP DX
    POP CX
    POP BX
    RET
SHOW_LED ENDP

LED_STATE DB 0FFH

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
