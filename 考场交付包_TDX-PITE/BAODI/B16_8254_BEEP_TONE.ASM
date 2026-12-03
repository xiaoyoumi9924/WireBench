; B16_8254_BEEP_TONE  8254 方式 3 产生音频方波（电子琴/报警发声保底）。

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 设置 8254：通道 0 设为方式 3，初值按低、高字节顺序写入。
    MOV DX, 0606H
    MOV AL, 36H
    OUT DX, AL
    MOV DX, 0600H
    MOV AX, 2273
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL
HOLD:
    JMP HOLD

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START