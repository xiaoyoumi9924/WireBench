; C0207CHK  外扩 SRAM 串口回环 16 字节并核对收发累加校验和，屏幕输出 OK 或 ER。
; 接线提示：TXD 接 RXD。

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。配置 8254 CH2、8251 并预填 SRAM 源区。
START:
    MOV AX, DGROUP
    MOV DS, AX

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
    MOV AL, 40H
    OUT DX, AL
    MOV AL, 4EH
    OUT DX, AL
    MOV AL, 37H
    OUT DX, AL

    ; 外扩 SRAM 的段地址是 8000H，写入 41H..50H 并累计发送校验和。
    MOV AX, 8000H
    MOV ES, AX
    XOR SI, SI
    MOV AL, 41H
    XOR BL, BL
    MOV CX, 16
FILL_SRC:
    MOV ES:[SI], AL
    ADD BL, AL
    INC AL
    INC SI
    LOOP FILL_SRC
    MOV ES:[10H], BL
    MOV TX_SUM, BL

    ; 逐字节回环收发并累计接收校验和。
    XOR SI, SI
    MOV DI, 0100H
    XOR BL, BL
    MOV CX, 16
XFER_LOOP:
    MOV DX, 0602H
WAIT_TX:
    IN  AL, DX
    TEST AL, 01H
    JZ  WAIT_TX
    MOV AL, ES:[SI]
    MOV DX, 0600H
    OUT DX, AL

    MOV DX, 0602H
WAIT_RX:
    IN  AL, DX
    TEST AL, 02H
    JZ  WAIT_RX
    MOV DX, 0600H
    IN  AL, DX
    MOV ES:[DI], AL
    ADD BL, AL
    INC SI
    INC DI
    LOOP XFER_LOOP

    MOV ES:[0110H], BL
    CMP BL, TX_SUM
    JNE PRINT_ER

    MOV AL, 'O'
    MOV AH, 01H
    INT 10H
    MOV AL, 'K'
    MOV AH, 01H
    INT 10H
    JMP EXIT_PROG

PRINT_ER:
    MOV AL, 'E'
    MOV AH, 01H
    INT 10H
    MOV AL, 'R'
    MOV AH, 01H
    INT 10H

EXIT_PROG:
    MOV AX, 4C00H
    INT 21H

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
TX_SUM DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
