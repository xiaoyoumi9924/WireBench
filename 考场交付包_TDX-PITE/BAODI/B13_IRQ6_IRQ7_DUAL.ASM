; B13_IRQ6_IRQ7_DUAL  双中断 MIR6(KK2+) & MIR7(KK1+) 分别控高/低4位灯。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。
    MOV DX, 0646H
    MOV AL, 80H
    OUT DX, AL

    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。
    CLI
    XOR AX, AX
    MOV ES, AX
    MOV WORD PTR ES:[0EH*4], OFFSET ISR6
    MOV ES:[0EH*4+2], CS
    MOV WORD PTR ES:[0FH*4], OFFSET ISR7
    MOV ES:[0FH*4+2], CS
    IN  AL, 21H
    AND AL, 3FH
    OUT 21H, AL
    STI
LP: JMP LP

; 子程序：大模块：IRQ6 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
ISR6 PROC FAR
    PUSH AX
    PUSH DX
    PUSH DS
    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。
    MOV AX, DGROUP
    MOV DS, AX
    XOR LED_VAL, 0F0H
    MOV DX, 0642H
    MOV AL, LED_VAL
    OUT DX, AL
    ; 给主 8259 发送 EOI（20H），结束本次中断。
    MOV AL, 20H
    OUT 20H, AL
    POP DS
    POP DX
    POP AX
    IRET
ISR6 ENDP

; 子程序：大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
ISR7 PROC FAR
    PUSH AX
    PUSH DX
    PUSH DS
    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。
    MOV AX, DGROUP
    MOV DS, AX
    XOR LED_VAL, 0FH
    MOV DX, 0642H
    MOV AL, LED_VAL
    OUT DX, AL
    ; 给主 8259 发送 EOI（20H），结束本次中断。
    MOV AL, 20H
    OUT 20H, AL
    POP DS
    POP DX
    POP AX
    IRET
ISR7 ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
LED_VAL DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START