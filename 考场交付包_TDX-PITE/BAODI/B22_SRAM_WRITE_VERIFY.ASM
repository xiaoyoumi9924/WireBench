; B22_SRAM_WRITE_VERIFY  SRAM 6264 写入 16 字节并自动回读校验（印 OK/ER）。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    ; 外扩 SRAM 的段地址是 8000H，用 ES 配合偏移访问。
    MOV AX, 8000H
    MOV ES, AX
    XOR SI, SI
    MOV CX, 16
    XOR AL, AL
WR_LP:
    MOV ES:[SI], AL
    INC SI
    INC AL
    LOOP WR_LP

    XOR SI, SI
    MOV CX, 16
    XOR AL, AL
RD_LP:
    CMP ES:[SI], AL
    JNE FAIL_OUT
    INC SI
    INC AL
    LOOP RD_LP

    MOV DL, 'O'
    MOV AH, 02H
    INT 21H
    MOV DL, 'K'
    INT 21H
    JMP EXIT_DOS
FAIL_OUT:
    MOV DL, 'E'
    MOV AH, 02H
    INT 21H
    MOV DL, 'R'
    INT 21H
EXIT_DOS:
    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START