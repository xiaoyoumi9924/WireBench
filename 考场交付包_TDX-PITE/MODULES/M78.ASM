; M78  采集 ADC0809 IN0 电压并查表输出 0..8 颗连续点亮的 LED 光柱条。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。配置 8255 输出 LED。
START:
    MOV AX, DGROUP
    MOV DS, AX
    MOV DX, 0646H
    MOV AL, 80H
    OUT DX, AL

; 大模块：主循环。采样后换算 0..8 档查光柱码表并写 B 口。
SAMPLE:
    MOV DX, 0600H
    XOR AL, AL
    OUT DX, AL
    MOV CX, 0300H
WAIT_ADC:
    LOOP WAIT_ADC
    IN  AL, DX
    XOR AH, AH
    ADD AX, 16
    MOV CL, 32
    DIV CL
    CMP AL, 8
    JBE OUT_BAR
    MOV AL, 8
OUT_BAR:
    XOR BX, BX
    MOV BL, AL
    MOV AL, BAR_CODES[BX]
    MOV DX, 0642H
    OUT DX, AL
    JMP SAMPLE

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
BAR_CODES DB 00H, 01H, 03H, 07H, 0FH, 1FH, 3FH, 7FH, 0FFH
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
