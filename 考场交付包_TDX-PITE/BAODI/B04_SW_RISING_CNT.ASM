; B04_SW_RISING_CNT  拨动开关 K0 上升沿计数并在 LED 显示。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LP:
    MOV DX, 0640H
    IN  AL, DX
    AND AL, 01H
    MOV AH, AL
    MOV BL, PREV_SW
    NOT BL
    AND AL, BL
    MOV PREV_SW, AH
    JZ  SHOW_LED
    INC CNT_VAL
SHOW_LED:
    MOV DX, 0642H
    MOV AL, CNT_VAL
    OUT DX, AL
    MOV CX, 2000H
DB_LP: LOOP DB_LP
    JMP MAIN_LP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
PREV_SW DB 0
CNT_VAL DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START