; B20_DAC_SQUARE_TRI  DAC7528 输出标准方波（可调占空比/幅值）。

CODE SEGMENT
ASSUME CS:CODE

START:
    MOV DX, 0600H

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LP:
    MOV AL, 0FFH
    OUT DX, AL
    MOV CX, 200H
H1: LOOP H1
    MOV AL, 00H
    OUT DX, AL
    MOV CX, 200H
L1: LOOP L1
    JMP MAIN_LP

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START