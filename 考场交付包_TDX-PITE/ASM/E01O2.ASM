;====================================================
; E01O2  实验一选做二：K0控制LED高4位/低4位点亮
; 现象：K0=1 高4位(D7~D4)亮；K0=0 低4位(D3~D0)亮
; 接线：8255 CS->IOY1，PA0<-K0，PB0~PB7->D0~D7(L0~L7)
;====================================================

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 一、初始化8255：90H（方式0，PA输入，PB输出）
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL

    ; 二、读取并测试指定开关位
READ_SWITCH:
    MOV DX, 0640H
    IN  AL, DX
    TEST AL, 01H           ; ★ 改编点：换控制开关只改掩码（K0=01H, K1=02H, K2=04H, K7=80H）
    JZ  LIGHT_LOW          ; 为0走低4位分支；若要求逻辑反转，把JZ改为JNZ
    MOV AL, 0F0H           ; ★ 改编点：K0=1时的灯码（0F0H=高4位亮，奇数灯亮改0AAH）
    JMP WRITE_LED

LIGHT_LOW:
    MOV AL, 0FH            ; ★ 改编点：K0=0时的灯码（0FH=低4位亮，偶数灯亮改55H）
WRITE_LED:
    MOV DX, 0642H
    OUT DX, AL
    JMP READ_SWITCH

CODE ENDS

DGROUP GROUP STACK_SEG

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
