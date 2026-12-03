; B11_IRQ7_SCREEN_7  单根线验 8259 中断 — 按 KK1+ 屏幕打印 "7"。

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 安装中断：关中断后保存旧向量和原 8259 掩码，再写入本程序的入口。
    CLI
    XOR AX, AX
    MOV ES, AX
    MOV WORD PTR ES:[0FH*4], OFFSET ISR7
    MOV ES:[0FH*4+2], CS
    IN  AL, 21H
    AND AL, 7FH
    OUT 21H, AL
    STI
WAIT_LP:
    JMP WAIT_LP

; 子程序：大模块：IRQ7 中断处理。保护用到的寄存器，处理事件后发送 EOI 并返回。
ISR7 PROC FAR
    PUSH AX
    PUSH DX
    MOV DL, '7'
    MOV AH, 02H
    INT 21H
    ; 给主 8259 发送 EOI（20H），结束本次中断。
    MOV AL, 20H
    OUT 20H, AL
    POP DX
    POP AX
    IRET
ISR7 ENDP

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START