; B08_SEG_COUNT_00_99  纯软件 00~99 自动加 1 计数显示（免 8254/8259）。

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

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LP:
    MOV BX, 120
HOLD_LP:
    CALL DISP_2DIGIT
    DEC BX
    JNZ HOLD_LP
    INC CNT
    CMP CNT, 100
    JB  MAIN_LP
    MOV CNT, 0
    JMP MAIN_LP

DISP_2DIGIT PROC NEAR
    PUSH BX
    MOV AL, CNT
    XOR AH, AH
    MOV CL, 10
    DIV CL
    MOV CH, AH
    MOV BX, OFFSET SEG_TAB
    XLAT
    MOV CL, AL
    MOV DX, 0600H
    MOV AL, 0FFH
    OUT DX, AL
    MOV DX, 0602H
    MOV AL, CL
    OUT DX, AL
    MOV DX, 0600H
    MOV AL, 0FEH
    OUT DX, AL
    PUSH CX
    MOV CX, 200H
D1: LOOP D1
    POP CX
    MOV AL, CH
    XLAT
    MOV DX, 0600H
    MOV CL, AL
    MOV AL, 0FFH
    OUT DX, AL
    MOV DX, 0602H
    MOV AL, CL
    OUT DX, AL
    MOV DX, 0600H
    MOV AL, 0FDH
    OUT DX, AL
    MOV CX, 200H
D2: LOOP D2
    POP BX
    RET
DISP_2DIGIT ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
SEG_TAB DB 3FH,06H,5BH,4FH,66H,6DH,7DH,07H,7FH,6FH
CNT     DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START