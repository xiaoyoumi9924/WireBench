; E01O3  把 A 口数据与 03H 相与，取 K1K0 作为四项灯码表的下标。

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
    MOV BX, OFFSET LED_CODES

; 采样开关状态，作为本轮处理的输入。
READ_SWITCHES:
    MOV DX, 0640H
    IN  AL, DX
    AND AL, 03H
    XLAT
    MOV DX, 0642H
    OUT DX, AL
    JMP READ_SWITCHES

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
LED_CODES DB 00H, 0FH, 0F0H, 0FFH
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
