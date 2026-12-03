;====================================================
; E01O3  实验一选做三：K1K0四状态查表控制LED
; 现象：00全灭 / 01低4位亮 / 10高4位亮 / 11全亮
; 接线：8255 CS->IOY1，PA0~PA1<-K0~K1，PB0~PB7->D0~D7
;====================================================

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 一、初始化8255：90H（PA输入，PB输出）
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL
    MOV BX, OFFSET LED_CODES ; BX指向4项灯码表首地址，供XLAT查表

    ; 二、读取K1K0并查表输出
READ_SWITCHES:
    MOV DX, 0640H
    IN  AL, DX
    AND AL, 03H            ; ★ 改编点：改用K3K2时改为 AND AL,0CH 后加 MOV CL,2 / SHR AL,CL
    XLAT                   ; 查表：AL = DS:[BX + AL]
    MOV DX, 0642H
    OUT DX, AL
    JMP READ_SWITCHES

CODE ENDS

DATA_SEG SEGMENT WORD PUBLIC 'DATA'
; ★ 改编点：按状态 00 / 01 / 10 / 11 顺序修改4种花样灯码（如55H/0AAH/0FH/0FFH）
LED_CODES DB 00H, 0FH, 0F0H, 0FFH
DATA_SEG ENDS

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
