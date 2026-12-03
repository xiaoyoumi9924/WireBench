; C0407ALM  ADC 越限串口告警上报：采样 >= 99H 时经 8251 回环发送并打印 H 与十六进制原码。
; 接线提示：ADJ 接 IN0，TXD 接 RXD。

PUBLIC VALUE

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。配置 8254 CH2（9600 波特）与 8251（8N1）。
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

; 大模块：主循环。采样判断越限，超限时通过串口回环发送告警记录。
MAIN_LOOP:
    MOV DX, 0680H
    XOR AL, AL
    OUT DX, AL
    MOV CX, 2000
WAIT_ADC:
    LOOP WAIT_ADC
    IN  AL, DX
    MOV VALUE, AL

    CMP AL, 99H
    JB  PAUSE_NEXT

    MOV AL, 'H'
    CALL SEND_RECV_PRINT
    MOV AL, ':'
    CALL SEND_RECV_PRINT

    MOV AL, VALUE
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    CALL NIBBLE_TO_ASCII
    CALL SEND_RECV_PRINT

    MOV AL, VALUE
    AND AL, 0FH
    CALL NIBBLE_TO_ASCII
    CALL SEND_RECV_PRINT

    MOV AL, ' '
    CALL SEND_RECV_PRINT

PAUSE_NEXT:
    MOV CX, 0FFFFH
WAIT_NEXT:
    LOOP WAIT_NEXT

    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

    MOV AX, 4C00H
    INT 21H

; 子程序：将低四位 0..15 转为 ASCII 字符 0..9/A..F。
NIBBLE_TO_ASCII PROC NEAR
    CMP AL, 10
    JB  NUM_DIGIT
    ADD AL, 7
NUM_DIGIT:
    ADD AL, '0'
    RET
NIBBLE_TO_ASCII ENDP

; 子程序：把 AL 经 8251 发送并回环接收，再打印到屏幕。
SEND_RECV_PRINT PROC NEAR
    MOV BL, AL
    MOV DX, 0602H
WAIT_TX:
    IN  AL, DX
    TEST AL, 01H
    JZ  WAIT_TX
    MOV AL, BL
    MOV DX, 0600H
    OUT DX, AL

    MOV DX, 0602H
WAIT_RX:
    IN  AL, DX
    TEST AL, 02H
    JZ  WAIT_RX
    MOV DX, 0600H
    IN  AL, DX
    MOV AH, 01H
    INT 10H
    RET
SEND_RECV_PRINT ENDP

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
VALUE DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
