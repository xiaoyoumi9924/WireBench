; B15_8254_1S_CASC_LED  8254 两级 1MHz(1000×1000) 定时 1 秒 → LED 翻转。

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

    ; 设置 8254：通道 0 设为方式 3，初值按低、高字节顺序写入。
    MOV DX, 0606H
    MOV AL, 36H
    OUT DX, AL
    MOV DX, 0600H
    MOV AX, 1000
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    ; 设置 8254：通道 1 设为方式 3，初值按低、高字节顺序写入。
    MOV DX, 0606H
    MOV AL, 76H
    OUT DX, AL
    MOV DX, 0602H
    MOV AX, 1000
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。
    CLI
    XOR AX, AX
    MOV ES, AX
    MOV WORD PTR ES:[0FH*4], OFFSET ISR_1S
    MOV ES:[0FH*4+2], CS
    IN  AL, 21H
    AND AL, 7FH
    OUT 21H, AL
    STI
LP: JMP LP
ISR_1S PROC FAR
    PUSH AX
    PUSH DX
    PUSH DS
    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。
    MOV AX, DGROUP
    MOV DS, AX
    NOT LED_ST
    MOV DX, 0642H
    MOV AL, LED_ST
    OUT DX, AL
    ; 给主 8259 发送 EOI（20H），结束本次中断。
    MOV AL, 20H
    OUT 20H, AL
    POP DS
    POP DX
    POP AX
    IRET
ISR_1S ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
LED_ST DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START