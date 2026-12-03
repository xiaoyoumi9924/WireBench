; E02O1  从 8000:0001 开始，每次把 AX 的一个字写入 SRAM，SI 加 2。

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 外扩 SRAM 的段地址是 8000H，用 DS 配合偏移访问。
    MOV AX, 8000H
    MOV DS, AX
    MOV SI, 1
    XOR AX, AX
    MOV CX, 16

WRITE_WORD:
    MOV [SI], AX
    ADD SI, 2
    INC AX
    LOOP WRITE_WORD

    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
