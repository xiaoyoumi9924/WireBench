;====================================================
; E02O2  实验二选做二：按字节方式向SRAM写入16个字节
; 范围：8000:0000H起，写入00H~0FH（每次地址+1）
; 接线：SRAM CS->MEMY0（物理地址80000H）
;====================================================

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 一、设置SRAM段地址及字节写入初值
    MOV AX, 8000H
    MOV DS, AX
    XOR SI, SI             ; ★ 改编点：改起始偏移地址时改为 MOV SI, 偏移值
    XOR AL, AL             ; ★ 改编点：改起始字节（如30H或'A'）时改为 MOV AL, 初值
    MOV CX, 16             ; ★ 改编点：改写入字节数只改CX（如26个字母改26）

    ; 二、循环逐字节写入
WRITE_BYTE:
    MOV [SI], AL           ; 写入8位数据AL到DS:SI
    INC SI                 ; 字节方式地址每次+1
    INC AL                 ; ★ 改编点：改递减用 DEC AL，改步进用 ADD AL, 步长
    LOOP WRITE_BYTE

    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
