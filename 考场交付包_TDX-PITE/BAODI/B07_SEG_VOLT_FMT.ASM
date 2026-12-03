; B07_SEG_VOLT_FMT  数码管带小数点与报警字样显示（如 3.25-H）。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

START:
    ; 先把数据段组的段址装入 DS，后续才能访问程序变量。
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。
    MOV DX, 0606H
    MOV AL, 80H
    OUT DX, AL

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LP:
    XOR SI, SI
SCAN_LP:
    MOV DX, 0600H
    MOV AL, 0FFH
    OUT DX, AL
    MOV DX, 0602H
    MOV AL, DISP_BUF[SI]
    OUT DX, AL
    MOV DX, 0600H
    MOV AL, BIT_MASK[SI]
    OUT DX, AL
    MOV CX, 180H
D1: LOOP D1
    INC SI
    CMP SI, 6
    JB  SCAN_LP
    JMP MAIN_LP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
DISP_BUF DB 0CFH, 5BH, 6DH, 00H, 76H, 06H
BIT_MASK DB 0FEH, 0FDH, 0FBH, 0F7H, 0EFH, 0DFH
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START