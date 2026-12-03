; M70  读取 8255 A 口八位开关，按位取反后输出到 B 口八位 LED。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。配置 8255 为 A 口输入、B 口输出。
START:
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL

; 大模块：主循环。读取开关并执行 NOT AL 取反后送 LED。
MAIN_LOOP:
    MOV DX, 0640H
    IN  AL, DX
    NOT AL
    MOV DX, 0642H
    OUT DX, AL
    JMP MAIN_LOOP

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
