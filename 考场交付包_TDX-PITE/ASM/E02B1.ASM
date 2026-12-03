;====================================================
; E02B1  实验二基础题：按规则字向SRAM写入16个16位数据
; 范围：8000:0000H起，写入0000H~000FH（偶地址，步进+2）
; 接线：SRAM CS->MEMY0（物理地址80000H）
;====================================================

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 一、设置SRAM段地址及起始参数
    MOV AX, 8000H          ; ★ 改编点：若SRAM改接MEMY1等，改对应段地址
    MOV DS, AX
    XOR SI, SI             ; ★ 改编点：改起始偏移地址（如0020H）时改为 MOV SI, 0020H
    XOR AX, AX             ; ★ 改编点：改起始写入数据（如0005H）时改为 MOV AX, 0005H
    MOV CX, 16             ; ★ 改编点：改写入数据个数只改这里（如32个改32）

    ; 二、循环按规则字写入
WRITE_WORD:
    MOV [SI], AX           ; 向偶地址DS:SI写入1个16位字（低字节在SI，高字节在SI+1）
    ADD SI, 2              ; 1个字占2字节，地址+2
    INC AX                 ; ★ 改编点：改步长时换 ADD AX, 2（递减改 DEC AX）
    LOOP WRITE_WORD

    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
