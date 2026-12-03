; E03O1  B 口初值为 80H，只点亮 D7，初始静止。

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
    MOV AL, 80H
    MOV LED_STATE, AL
    MOV BYTE PTR MOVE_DIR, 0
    MOV BYTE PTR MOVE_NOW, 0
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

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LOOP:
    CLI
    MOV BL, MOVE_DIR
    MOV BYTE PTR MOVE_NOW, 0
    STI
    CMP BL, 0
    JE  IDLE_CHECK

    MOV AL, LED_STATE
    CMP BL, 1
    JE  DO_RIGHT
    ROL AL, 1
    JMP APPLY_LED
DO_RIGHT:
    ROR AL, 1
APPLY_LED:
    CALL UPDATE_LED

    MOV BX, 80
WAIT_STEP:
    CMP BYTE PTR MOVE_NOW, 0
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

; 子程序：检查是否按下 Esc，决定继续运行还是退出。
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

; 大模块：IRQ6 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
HANDLE_IRQ6:
    PUSH AX
    PUSH DS
    MOV AX, DGROUP
    MOV DS, AX
    MOV BYTE PTR MOVE_DIR, 1
    MOV BYTE PTR MOVE_NOW, 1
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
    MOV BYTE PTR MOVE_DIR, 2
    MOV BYTE PTR MOVE_NOW, 1
    ; 给主 8259 发送 EOI（67H），结束 IRQ7。
    MOV AL, 67H
    OUT 20H, AL
    POP DS
    POP AX
    IRET

    ; 子程序：把最新状态同步到供主循环使用的变量。
UPDATE_LED PROC NEAR
    PUSH DX
    MOV LED_STATE, AL
    MOV DX, 0642H
    OUT DX, AL
    POP DX
    RET
UPDATE_LED ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK DB 0
OLD_IRQ6_OFF DW 0
OLD_IRQ6_SEG DW 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0

LED_STATE DB 80H
MOVE_DIR  DB 0
MOVE_NOW  DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
