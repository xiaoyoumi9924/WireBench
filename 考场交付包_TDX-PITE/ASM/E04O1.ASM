;====================================================
; E04O1  实验四选做一：ADC0809延时等待 + 8位LED显示
; 接线：ADC CS->IOY0，8255 CS->IOY1，PB0~PB7->D0~D7
;====================================================

PUBLIC VALUE

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX

    ; 一、初始化8255：99H=10011001B（方式0，PA/PC输入，PB输出）
    MOV DX, 0646H
    MOV AL, 99H
    OUT DX, AL

    ; 二、循环采样并直接输出到8位LED
SAMPLE:
    MOV DX, 0600H
    XOR AL, AL
    OUT DX, AL             ; 启动ADC0809转换

    MOV CX, 2000           ; ★ 改编点：修改采样等待延时调这里

WAIT_CONVERSION:
    LOOP WAIT_CONVERSION

    IN  AL, DX             ; 读8位转换结果
    MOV VALUE, AL

    MOV DX, 0642H         ; ★ 改编点：若要求大于阈值(如80H)才亮灯，在此前加 CMP AL,80H 分支
    OUT DX, AL             ; 结果送到D0~D7显示

    JMP SAMPLE

CODE ENDS

DATA_SEG SEGMENT WORD PUBLIC 'DATA'
VALUE DB 0
DATA_SEG ENDS

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
