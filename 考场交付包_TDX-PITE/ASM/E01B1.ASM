;====================================================
; E01B1  实验一基础题：8255 A口读拨码开关，B口原样输出LED
; 接线：8255 CS->IOY1，PA0~PA7<-K0~K7，PB0~PB7->D0~D7(L0~L7)
;====================================================

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 一、初始化8255：90H=10010000B（方式0，PA输入，PB/PC输出）
    MOV DX, 0646H
    MOV AL, 90H            ; ★ 改编点：若改为B口读开关、A口控灯，控制字改82H并互换PORT_A/PORT_B
    OUT DX, AL

    ; 二、主循环：持续读取K0~K7并送到D0~D7
MIRROR_SWITCHES:
    MOV DX, 0640H
    IN  AL, DX             ; 读入8位开关状态到AL
    MOV DX, 0642H         ; ★ 改编点：若要求反相显示(开关1灯灭)，输出前对AL按位取反即可
    OUT DX, AL             ; 输出到LED（高电平点亮）
    JMP MIRROR_SWITCHES

CODE ENDS

DGROUP GROUP STACK_SEG

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
