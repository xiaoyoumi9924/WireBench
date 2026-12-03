; M75  KK1+ 接 MIR7，每按一次单脉冲按键在屏幕输出大写字母 A，按 Esc 退出。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。保存并替换 IRQ7 中断向量，放通 IR7。
START:
    MOV AX, DGROUP
    MOV DS, AX
    CLI
    XOR AX, AX
    MOV ES, AX
    IN  AL, 21H
    MOV OLD_MASK, AL
    MOV AX, ES:[3CH]
    MOV OLD_OFF, AX
    MOV AX, ES:[3CH+2]
    MOV OLD_SEG, AX
    MOV WORD PTR ES:[3CH], OFFSET HANDLE_IRQ7
    MOV WORD PTR ES:[3CH+2], CS
    MOV AL, OLD_MASK
    AND AL, 07FH
    OUT 21H, AL
    STI

; 大模块：主循环。查询 Esc 退出，按键中断在后台打印字符。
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
    MOV AX, OLD_OFF
    MOV ES:[3CH], AX
    MOV AX, OLD_SEG
    MOV ES:[3CH+2], AX
    STI
    MOV AX, 4C00H
    INT 21H

; 大模块：IRQ7 中断处理。打印自定义字母 A 后发送特定 EOI 67H。
HANDLE_IRQ7:
    PUSH AX
    MOV AL, 'A'
    MOV AH, 01H
    INT 10H
    MOV AL, 67H
    OUT 20H, AL
    POP AX
    IRET

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
OLD_MASK DB 0
OLD_OFF  DW 0
OLD_SEG  DW 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
