; E03B2  主程序让八盏灯全亮。IRQ6 短时显示绿灯，IRQ7 短时显示红灯。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL
    MOV AL, 0FFH
    MOV LED_STATE, AL
    MOV DX, 0642H
    OUT DX, AL
    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。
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
    ; 以旧掩码为基准，放通 IRQ6、IRQ7，保留系统原有中断位。
    AND AL, 03FH
    OUT 21H, AL
    STI

; 大模块：主循环。查询键盘处理退出，硬件中断在后台响应。
MAIN_LOOP:
    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

    ; 退出清理：关中断后恢复原掩码与向量，避免影响下一次运行。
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

; 大模块：IRQ6 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
HANDLE_IRQ6:
    PUSH AX
    PUSH DS
    MOV AX, DGROUP
    MOV DS, AX
    MOV AL, 01H
    CALL SHOW_LED
    ; 给主 8259 发送 EOI（66H），结束 IRQ6。
    MOV AL, 66H
    OUT 20H, AL
    POP DS
    POP AX
    IRET

; 大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
HANDLE_IRQ7:
    PUSH AX
    PUSH DS
    MOV AX, DGROUP
    MOV DS, AX
    MOV AL, 02H
    CALL SHOW_LED
    ; 给主 8259 发送 EOI（67H），结束 IRQ7。
    MOV AL, 67H
    OUT 20H, AL
    POP DS
    POP AX
    IRET

    ; 子程序：更新段码与位选，驱动数码管显示。
SHOW_LED PROC NEAR
    PUSH BX
    PUSH CX
    PUSH DX
    MOV BL, LED_STATE
    MOV LED_STATE, AL
    MOV DX, 0642H
    OUT DX, AL

    ; IR6 可以抢占正在延时的 IR7。
    STI
    MOV BH, 120
DELAY_OUTER:
    MOV CX, 30000
DELAY_INNER:
    LOOP DELAY_INNER
    DEC BH
    JNZ DELAY_OUTER
    CLI

    MOV AL, BL
    MOV LED_STATE, AL
    OUT DX, AL
    POP DX
    POP CX
    POP BX
    RET
SHOW_LED ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK DB 0
OLD_IRQ6_OFF DW 0
OLD_IRQ6_SEG DW 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0

LED_STATE DB 0FFH
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
