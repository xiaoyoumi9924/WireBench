;====================================================
; E01O1  实验一选做一：开关控制LED，全高电平(FFH)时退出
; 接线：8255 CS->IOY1，PA0~PA7<-K0~K7，PB0~PB7->D0~D7(L0~L7)
;====================================================

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 一、初始化8255：90H=10010000B（方式0，PA输入，PB/PC输出）
    MOV DX, 0646H
    MOV AL, 90H
    OUT DX, AL

    ; 二、循环读开关、输出LED并判断退出条件
MIRROR_SWITCHES:
    MOV DX, 0640H
    IN  AL, DX             ; 读取K0~K7状态
    MOV DX, 0642H
    OUT DX, AL             ; 先同步显示到LED
    CMP AL, 0FFH           ; ★ 改编点：改退出条件只改这里（全低电平退出改00H，指定值如AAH改0AAH）
    JNE MIRROR_SWITCHES    ; 未满足退出条件则继续循环

    ; 满足条件，返回系统
    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
