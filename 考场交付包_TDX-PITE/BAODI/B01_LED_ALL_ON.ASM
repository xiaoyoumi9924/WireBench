; B01_LED_ALL_ON  3秒验硬件 — 8255 初始化 + LED 交替闪烁。

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。
    MOV DX, 0646H
    MOV AL, 80H
    OUT DX, AL

    MOV BL, 0F0H

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LP:
    MOV DX, 0642H
    MOV AL, BL
    OUT DX, AL
    CALL DELAY
    NOT BL
    JMP MAIN_LP

    ; 子程序：消耗指定的循环次数，等待信号稳定或保持输出。
DELAY PROC NEAR
    PUSH CX
    MOV CX, 0FFFFH
DL_1: NOP
    LOOP DL_1
    POP CX
    RET
DELAY ENDP

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START