; E01B1  把 8255 设置为方式 0，A 口接收 K7~K0，B 口驱动 D7~D0。

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 初始化 8255：向控制口写入 90H，方式 0，A 口输入、B 和 C 口输出。
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL

; 读开关：从 8255 A 口读取 8 位开关状态，存入 AL。
MIRROR_SWITCHES:
    MOV DX, 0640H
    IN  AL, DX
    ; 输出到 B 口：换成 LED 端口地址，AL 中仍是刚读到的开关数据。
    MOV DX, 0642H
    OUT DX, AL
    ; 跳回读开关的位置，8255 只在启动时初始化一次。
    JMP MIRROR_SWITCHES

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
