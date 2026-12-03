; C0301CNT  双中断 8 位二进制 LED 加减计数器：KK1+(MIR6)加一，KK2+(MIR7)减一，Esc 退出。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。配置 8255 B 口输出并安装双中断。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL
    MOV BYTE PTR CS:CNT_VAL, 0
    MOV DX, 0642H
    XOR AL, AL
    OUT DX, AL

    CLI
    XOR AX, AX
    MOV ES, AX
    IN  AL, 21H
    MOV OLD_MASK, AL
    MOV AX, ES:[38H]
    MOV OLD_IRQ6_OFF, AX
    MOV AX, ES:[38H+2]
    MOV OLD_IRQ6_SEG, AX
    MOV AX, ES:[3CH]
    MOV OLD_IRQ7_OFF, AX
    MOV AX, ES:[3CH+2]
    MOV OLD_IRQ7_SEG, AX
    MOV WORD PTR ES:[38H], OFFSET HANDLE_IRQ6
    MOV WORD PTR ES:[38H+2], CS
    MOV WORD PTR ES:[3CH], OFFSET HANDLE_IRQ7
    MOV WORD PTR ES:[3CH+2], CS
    MOV AL, OLD_MASK
    AND AL, 03FH
    OUT 21H, AL
    STI

; 大模块：主循环。查询 Esc 退出，加减计数由双中断驱动。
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
    MOV AX, OLD_IRQ6_OFF
    MOV ES:[38H], AX
    MOV AX, OLD_IRQ6_SEG
    MOV ES:[38H+2], AX
    MOV AX, OLD_IRQ7_OFF
    MOV ES:[3CH], AX
    MOV AX, OLD_IRQ7_SEG
    MOV ES:[3CH+2], AX
    MOV DX, 0642H
    XOR AL, AL
    OUT DX, AL
    STI
    MOV AX, 4C00H
    INT 21H

; 大模块：IRQ6 中断处理（加 1 并输出到 LED）。
HANDLE_IRQ6:
    PUSH AX
    PUSH DX
    INC BYTE PTR CS:CNT_VAL
    MOV AL, CS:CNT_VAL
    MOV DX, 0642H
    OUT DX, AL
    MOV AL, 66H
    OUT 20H, AL
    POP DX
    POP AX
    IRET

; 大模块：IRQ7 中断处理（减 1 并输出到 LED）。
HANDLE_IRQ7:
    PUSH AX
    PUSH DX
    DEC BYTE PTR CS:CNT_VAL
    MOV AL, CS:CNT_VAL
    MOV DX, 0642H
    OUT DX, AL
    MOV AL, 67H
    OUT 20H, AL
    POP DX
    POP AX
    IRET

CNT_VAL DB 0

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK     DB 0
OLD_IRQ6_OFF DW 0
OLD_IRQ6_SEG DW 0
OLD_IRQ7_OFF DW 0
OLD_IRQ7_SEG DW 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
