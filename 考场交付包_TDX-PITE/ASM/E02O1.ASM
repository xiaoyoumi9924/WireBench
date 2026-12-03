;====================================================
; E02O1  实验二选做一：按非规则字（奇地址）写入16个字
; 范围：8000:0001H起，写入0000H~000FH（奇地址，步进+2）
; 接线：SRAM CS->MEMY0（物理地址80000H）
;====================================================

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 一、设置SRAM段地址及奇地址起点
    MOV AX, 8000H
    MOV DS, AX
    MOV SI, 1              ; ★ 改编点：奇地址起点（如0011H只改这里；改回0则为规则字）
    XOR AX, AX             ; ★ 改编点：改起始写入值时改为 MOV AX, 初值
    MOV CX, 16             ; ★ 改编点：改写入字数只改CX

    ; 二、循环按非规则字写入（每次写跨偶/奇两个存储体）
WRITE_WORD:
    MOV [SI], AX           ; 写入16位字到奇偏移DS:SI
    ADD SI, 2              ; 下一个非规则字仍为奇地址（+2）
    INC AX                 ; ★ 改编点：改数据增量可换 ADD AX, 步长 或 DEC AX
    LOOP WRITE_WORD

    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
