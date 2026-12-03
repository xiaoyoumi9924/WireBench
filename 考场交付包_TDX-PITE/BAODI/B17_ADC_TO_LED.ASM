; B17_ADC_TO_LED  ADC0809 采电压直接送 LED（拧电位器灯跟着变）。

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。
    MOV DX, 0646H
    MOV AL, 80H
    OUT DX, AL

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LP:
    MOV DX, 0600H
    OUT DX, AL
    MOV CX, 300H
W1: LOOP W1
    IN  AL, DX
    ; 输出到 B 口：换成 LED 端口地址，AL 中仍是刚读到的开关数据。
    MOV DX, 0642H
    OUT DX, AL
    JMP MAIN_LP

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START