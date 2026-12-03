; E06B2  8254 的计数器 0 和 1 均设为方式 3，初值分别为 1000。

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 设置 8254：通道 1 设为方式 3，初值按低、高字节顺序写入。
    MOV DX, 0606H
    MOV AL, 76H
    OUT DX, AL
    MOV DX, 0602H
    MOV AX, 1000
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    ; 设置 8254：通道 0 设为方式 3，初值按低、高字节顺序写入。
    MOV DX, 0606H
    MOV AL, 36H
    OUT DX, AL
    MOV DX, 0600H
    MOV AX, 1000
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

KEEP_RUNNING:
    JMP KEEP_RUNNING

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
