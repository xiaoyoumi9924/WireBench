; E02O2  从 8000:0000 开始，每次只写 AL，再把地址和 AL 各加 1。

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 外扩 SRAM 的段地址是 8000H，用 DS 配合偏移访问。
    MOV AX, 8000H
    MOV DS, AX
    XOR SI, SI
    XOR AL, AL
    MOV CX, 16

WRITE_BYTE:
    MOV [SI], AL
    INC SI
    INC AL
    LOOP WRITE_BYTE

    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
