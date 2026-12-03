; B05_SEG_ONE_DIGIT  单个数码管静态点亮（最简 1 位显示）。

CODE SEGMENT
ASSUME CS:CODE

START:
    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。
    MOV DX, 0606H
    MOV AL, 80H
    OUT DX, AL

    MOV DX, 0602H
    MOV AL, 7FH
    OUT DX, AL

    MOV DX, 0600H
    MOV AL, 0FEH
    OUT DX, AL
STOP_LP:
    JMP STOP_LP

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START