; B19_DAC_SAWTOOTH  DAC7528 输出标准锯齿波（配示波器秒出波形）。

CODE SEGMENT
ASSUME CS:CODE

START:
    XOR AL, AL
    MOV DX, 0600H

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LP:
    OUT DX, AL
    INC AL
    MOV CX, 20H
D1: LOOP D1
    JMP MAIN_LP

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START