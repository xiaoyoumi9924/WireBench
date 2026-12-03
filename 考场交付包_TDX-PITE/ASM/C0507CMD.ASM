; C0507CMD  PC 控制台输入 '1'..'4' 经 8251（9600/8N1）回环控制 DAC 切换锯齿/方波/三角/正弦。
; 接线提示：TXD 接 RXD。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX

    ; 设置 8254：通道 2 设为方式 3，初值按低、高字节顺序写入。
    MOV DX, 0646H
    MOV AL, 0B6H
    OUT DX, AL
    MOV DX, 0644H
    MOV AX, 12
    OUT DX, AL
    MOV AL, AH
    OUT DX, AL

    MOV DX, 0602H
    XOR AL, AL
    OUT DX, AL
    OUT DX, AL
    OUT DX, AL
    ; 配置 8251：软件复位后写方式字和命令字，再进行串口收发。
    MOV AL, 40H
    OUT DX, AL
    MOV AL, 4EH
    OUT DX, AL
    MOV AL, 37H
    OUT DX, AL

; 大模块：主循环。完成一轮处理后返回本标号，持续执行实验功能。
MAIN_LOOP:
    MOV AL, PHASE
    MOV BL, WAVE_SEL
    CMP BL, 1
    JE  W_SAW
    CMP BL, 2
    JE  W_SQR
    CMP BL, 3
    JE  W_TRI
    XOR BX, BX
    MOV BL, AL
    MOV AL, SINE_TAB[BX]
    JMP DO_DAC
W_SAW:
    SHL AL, 1
    SHL AL, 1
    JMP DO_DAC
W_SQR:
    CMP AL, 32
    JB  W_LO
    MOV AL, 0FFH
    JMP DO_DAC
W_LO:
    XOR AL, AL
    JMP DO_DAC
W_TRI:
    CMP AL, 32
    JB  W_UP
    MOV AH, 63
    SUB AH, AL
    MOV AL, AH
W_UP:
    SHL AL, 1
    SHL AL, 1
    SHL AL, 1
DO_DAC:
    MOV DX, 0680H
    OUT DX, AL
    INC PHASE
    AND PHASE, 3FH

    MOV CX, 1200
HOLD_S:
    LOOP HOLD_S

    MOV AH, 01H
    INT 16H
    JZ  CHECK_RX
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JE  QUIT
    MOV BL, AL
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 01H
    JZ  CHECK_RX
    MOV AL, BL
    MOV DX, 0600H
    OUT DX, AL

CHECK_RX:
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 02H
    JZ  BACK_MAIN
    MOV DX, 0600H
    IN  AL, DX
    SUB AL, '0'
    CMP AL, 1
    JB  BACK_MAIN
    CMP AL, 4
    JA  BACK_MAIN
    MOV WAVE_SEL, AL
    MOV PHASE, 0
BACK_MAIN:
    JMP MAIN_LOOP

; 退出路径：结束当前实验并返回运行环境。
QUIT:
    MOV AX, 4C00H
    INT 21H

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
SINE_TAB DB 128,140,152,165,176,188,199,209,218,226,234,240,245,250,253,254
         DB 255,254,253,250,245,240,234,226,218,209,199,188,176,165,152,140
         DB 128,115,103, 90, 79, 67, 56, 46, 37, 29, 21, 15, 10,  5,  2,  1
         DB   0,  1,  2,  5, 10, 15, 21, 29, 37, 46, 56, 67, 79, 90,103,115
WAVE_SEL DB 1
PHASE    DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
