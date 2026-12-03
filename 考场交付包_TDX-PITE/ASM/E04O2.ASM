;====================================================
; E04O2  实验四选做二：ADC0809查询EOC等待 + 8位LED显示
; 接线：ADC CS->IOY0，EOC->8255 PC0，8255 CS->IOY1，PB->D0~D7
;====================================================

PUBLIC VALUE

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX

    ; 一、初始化8255：99H=10011001B（PA/PC输入，PB输出；PC0必须为输入）
    MOV DX, 0646H
    MOV AL, 99H
    OUT DX, AL

    ; 二、启动转换 -> 查询EOC先低后高 -> 读值显示
SAMPLE:
    MOV DX, 0600H
    XOR AL, AL
    OUT DX, AL             ; 启动ADC转换

    MOV DX, 0644H

WAIT_EOC_LOW:              ; 等EOC拉低（确认已进入转换过程）
    IN  AL, DX
    TEST AL, 01H           ; ★ 改编点：EOC改接PC1~PC7时改掩码（PC1=02H, PC2=04H, PC7=80H）
    JNZ WAIT_EOC_LOW

WAIT_EOC_HIGH:             ; 等EOC恢复高电平（转换完成）
    IN  AL, DX
    TEST AL, 01H           ; ★ 改编点：与上面WAIT_EOC_LOW的掩码保持一致
    JZ  WAIT_EOC_HIGH

    MOV DX, 0600H
    IN  AL, DX             ; 读取转换结果
    MOV VALUE, AL

    MOV DX, 0642H
    OUT DX, AL             ; 输出到8位LED

    JMP SAMPLE

CODE ENDS

DATA_SEG SEGMENT WORD PUBLIC 'DATA'
VALUE DB 0
DATA_SEG ENDS

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
