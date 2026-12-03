;====================================================
; E06B2  实验六基础题二：8254两级级联方式3，输出1Hz(周期1秒)方波
; 计算：1MHz / 1000 / 1000 = 1Hz（周期1s，高0.5s低0.5s）
; 接线：8254 CS->IOY0，1MHz->CLK0，OUT0->CLK1，+5V->GATE0/GATE1，示波器接OUT1
;====================================================

                           ;   例：2Hz(0.5s)令CH0=1000,CH1=500；0.5Hz(2s)令CH0=1000,CH1=2000

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 一、配置通道1：方式3方波发生器（76H=01110110B，先低后高，二进制）
    MOV DX, 0606H
    MOV AL, 76H            ; ★ 改编点：改输出负脉冲(方式2)时把76H改74H
    OUT DX, AL
    MOV DX, 0602H
    MOV AX, 1000        ; ★ 改编点：若两级分频不同，直接改为 MOV AX, CH1初值
    OUT DX, AL             ; 先写低字节
    MOV AL, AH
    OUT DX, AL             ; 再写高字节

    ; 二、配置通道0：方式3方波发生器（36H=00110110B，先低后高，二进制）
    MOV DX, 0606H
    MOV AL, 36H
    OUT DX, AL
    MOV DX, 0600H
    MOV AX, 1000        ; ★ 改编点：若两级分频不同，直接改为 MOV AX, CH0初值
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    ; 三、硬件自动持续输出方波，CPU原地保持即可
KEEP_RUNNING:
    JMP KEEP_RUNNING

CODE ENDS

DGROUP GROUP STACK_SEG

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
