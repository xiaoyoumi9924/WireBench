; C0105LVL  用 8 位拨码开关直控 TLC7528 输出直流电压，并在 LED 上实时回显数字量。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。配置 8255 为 A 口输入、B 口输出。
START:
    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL

; 大模块：主循环。循环读取 8 位开关，同步写入 LED 和 TLC7528 DAC。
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
