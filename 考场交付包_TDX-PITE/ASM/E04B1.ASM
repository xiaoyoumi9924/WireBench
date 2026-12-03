;====================================================
; E04B1  实验四基础题：ADC0809软件延时采样，结果存VALUE
; 接线：ADC0809 CS->IOY0，IN0<-0~5V电位器，A/B/C接地
; 调试：在调试器变量监视窗口观察 VALUE（00H~FFH）
;====================================================

PUBLIC VALUE               ; 公开符号，方便调试器监视

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 一、循环采样：启动转换 -> 软件延时 -> 读取结果
SAMPLE:
    MOV DX, 0600H
    XOR AL, AL
    OUT DX, AL             ; 写ADC端口产生START脉冲，启动一次A/D转换

    MOV CX, 2000           ; ★ 改编点：转换等待延时（改大等更久，一般2000已足够覆盖约100us转换）

WAIT_CONVERSION:
    LOOP WAIT_CONVERSION

    IN  AL, DX             ; 读取8位转换结果（00H=0V，FFH≈5V）
    MOV VALUE, AL          ; 存入变量VALUE供观察
    JMP SAMPLE

CODE ENDS

DATA_SEG SEGMENT WORD PUBLIC 'DATA'
VALUE DB 0
DATA_SEG ENDS

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
