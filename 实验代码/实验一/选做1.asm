; E01O1  先把 A 口读到的 K7~K0 原样送给 B 口，再判断是否为 FFH。

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL

; 循环读取 A 口开关，并将读到的字节原样输出。
MIRROR_SWITCHES:
    MOV DX, 0640H
    IN  AL, DX
    ; 输出到 B 口：换成 LED 端口地址，AL 中仍是刚读到的开关数据。
    MOV DX, 0642H
    OUT DX, AL
    CMP AL, 0FFH
    JNE MIRROR_SWITCHES

    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
