;====================================================
; E07B1  实验七基础题一：8251异步串口循环发送55H（1200bps, 8N1）
; 接线：8251 CS->IOY0，8254 CS->IOY1，1.8432MHz->CLK2，OUT2->TXC/RXC
; 调试：示波器接8251 TXD观察1200bps下01010101B(55H)方波帧
;====================================================

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 一、初始化8254通道2产生16倍波特率时钟（1.8432MHz / (16 * 1200) = 96）
    MOV DX, 0646H
    MOV AL, 0B6H           ; 0B6H=10110110B：通道2，先低后高，方式3方波
    OUT DX, AL
    MOV DX, 0644H
    MOV AX, 96             ; ★ 改编点：改波特率只改初值（9600->12，4800->24，2400->48，1200->96）
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    ; 二、8251软复位序列（写3次00H + 40H复位，再写方式字和命令字）
    ; ★ 改编点：方式字 4EH=01001110B（1停止位,无校验,8数据位,x16）
    ;   改偶校验8E1用7EH，奇校验8O1用5EH，2停止位8N2用0CEH；命令字33H允许发送
    MOV DX, 0602H
    XOR AL, AL
    OUT DX, AL
    OUT DX, AL
    OUT DX, AL
    MOV AL, 40H
    OUT DX, AL
    MOV AL, 4EH
    OUT DX, AL
    MOV AL, 33H
    OUT DX, AL

    ; 三、主循环：查询TxRDY就绪后连续发送固定字节
WAIT_TX:
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 01H
    JZ  WAIT_TX
    MOV DX, 0600H
    MOV AL, 55H            ; ★ 改编点：改发送字节只改这里（如0AAH或字符'A'）
    OUT DX, AL
    JMP WAIT_TX

CODE ENDS

DGROUP GROUP STACK_SEG

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
