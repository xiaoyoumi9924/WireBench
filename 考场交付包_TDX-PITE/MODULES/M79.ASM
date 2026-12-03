; M79  读取 8255 A 口八位拨码开关，直接输出到 TLC7528 DAC 设定直流电压并同步回显 LED。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。配置 8255 为 A 口输入、B 口输出。
START:
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL

; 大模块：主循环。循环读取拨码并写给 LED 与 DAC。
MAIN_LOOP:
    MOV DX, 0640H
    IN  AL, DX
    MOV DX, 0642H
    OUT DX, AL
    MOV DX, 0600H
    OUT DX, AL
    JMP MAIN_LOOP

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
