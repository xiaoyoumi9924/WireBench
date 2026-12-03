; M61  延时确认 K0 上升沿，一个有效上升沿翻转一次 LED D0。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL
    XOR BX, BX
    MOV DX, 0642H
    XOR AL, AL
    OUT DX, AL
    MOV DX, 0640H
    IN AL, DX
    AND AL, 1
    MOV BL, AL

; 读取 K0 并与上次确认值比较，有变化才进行消抖。
POLL:
    MOV DX, 0640H
    IN AL, DX
    AND AL, 1
    CMP AL, BL
    JE POLL
    MOV AH, AL
    MOV CX, 0800H

; 等待触点稳定后重读，确认是同一次电平变化。
RECHECK_DELAY:
    LOOP RECHECK_DELAY
    IN AL, DX
    AND AL, 1
    CMP AL, AH
    JNE POLL
    MOV BL, AL
    TEST AL, 1
    JZ POLL
    XOR BH, 1
    MOV AL, BH
    MOV DX, 0642H
    OUT DX, AL
    JMP POLL

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
