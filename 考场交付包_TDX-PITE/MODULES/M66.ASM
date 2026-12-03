; M66  将字节的高、低四位显示成 X1、X2 上的两位十六进制。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX
    ; 初始化 8255：向控制口写入 80H，方式 0，A、B、C 口均输出。
    MOV DX, 0606H
    MOV AL, 80H
    OUT DX, AL
    MOV BX, OFFSET SEG_CODES

; 先查高四位的段码送 X1，再查低四位送 X2，持续刷新。
REFRESH:
    MOV AL, HEX_VALUE
    MOV CL, 4
    SHR AL, CL
    XLAT
    MOV AH, 0FEH
    CALL SHOW_DIGIT
    MOV AL, HEX_VALUE
    AND AL, 0FH
    XLAT
    MOV AH, 0FDH
    CALL SHOW_DIGIT
    JMP REFRESH

; 子程序：换位前先关显示，再送段码和位选，避免换位时串亮。
SHOW_DIGIT PROC NEAR
    PUSH AX
    MOV DX, 0600H
    MOV AL, 0FFH
    OUT DX, AL
    POP AX
    MOV DX, 0602H
    OUT DX, AL
    MOV AL, AH
    MOV DX, 0600H
    OUT DX, AL
    MOV CX, 0200H
HOLD_DIGIT:
    LOOP HOLD_DIGIT
    RET
SHOW_DIGIT ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
HEX_VALUE DB 0A5H
SEG_CODES DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H
          DB 7FH, 6FH, 77H, 7CH, 39H, 5EH, 79H, 71H
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
