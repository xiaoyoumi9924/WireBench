; C0401BAR  ADC0809 八级光柱电压表：按模拟电压高低在 LED 上显示 0..8 颗连续亮灯进度条。
; 接线提示：ADJ 接 IN0。

PUBLIC VALUE

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。配置 8255 B 口为输出。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL

; 大模块：主循环。启动采样、查 9 档光柱表并输出到 LED。
MAIN_LOOP:
    MOV DX, 0600H
    XOR AL, AL
    OUT DX, AL
    MOV CX, 1500
WAIT_ADC:
    LOOP WAIT_ADC
    IN  AL, DX
    MOV VALUE, AL

    ; 用 (AL + 16) / 32 计算 0..8 档位下标（满量程 255 -> 8）。
    XOR AH, AH
    ADD AX, 16
    MOV CL, 32
    DIV CL
    CMP AL, 8
    JBE DO_BAR
    MOV AL, 8
DO_BAR:
    XOR BX, BX
    MOV BL, AL
    MOV AL, BAR_TABLE[BX]
    MOV DX, 0642H
    OUT DX, AL
    JMP MAIN_LOOP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
VALUE     DB 0
BAR_TABLE DB 00H, 01H, 03H, 07H, 0FH, 1FH, 3FH, 7FH, 0FFH
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
