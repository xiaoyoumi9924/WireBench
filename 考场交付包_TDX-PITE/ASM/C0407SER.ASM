; C0407SER  ADC0809 采样经 8251（9600/8N1）回环收发，并在屏幕上实时打印两位十六进制值，Esc 退出。
; 接线提示：TXD 接 RXD。

; 将需要在调试器中查看的变量设为公开符号。
PUBLIC VALUE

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
    ; 写 ADC0809 的 I/O 端口，启动一次转换。
    MOV DX, 0680H
    XOR AL, AL
    OUT DX, AL
    MOV CX, 2000
WAIT_ADC:
    LOOP WAIT_ADC
    IN  AL, DX
    MOV VALUE, AL

    MOV BL, AL
    MOV DX, 0602H
    MOV CX, 0FFFFH

; 查询 TxRDY 位，发送端准备好后才写数据。
WAIT_TX:
    IN  AL, DX
    TEST AL, 01H
    JNZ TX_OK
    LOOP WAIT_TX
    JMP CHECK_ESC
TX_OK:
    MOV AL, BL
    MOV DX, 0600H
    OUT DX, AL

    MOV DX, 0602H
    MOV CX, 0FFFFH

; 查询 RxRDY 位，有数据可读后才读取串口。
WAIT_RX:
    IN  AL, DX
    TEST AL, 02H
    JNZ RX_OK
    LOOP WAIT_RX
    JMP CHECK_ESC
RX_OK:
    MOV DX, 0600H
    IN  AL, DX

    CALL PRINT_HEX_BYTE
    MOV AH, 01H
    MOV AL, ' '
    INT 10H

    MOV BX, 30
GAP_OUTER:
    MOV CX, 30000
GAP_INNER:
    LOOP GAP_INNER
    DEC BX
    JNZ GAP_OUTER

; 检查是否按下 Esc，决定继续运行还是退出。
CHECK_ESC:
    MOV AH, 01H
    INT 16H
    JZ  MAIN_LOOP
    XOR AH, AH
    INT 16H
    CMP AL, 1BH
    JNE MAIN_LOOP

    MOV AX, 4C00H
    INT 21H

; 子程序：先输出高四位，再输出低四位，屏幕显示两位十六进制。
PRINT_HEX_BYTE PROC NEAR
    PUSH AX
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    SHR AL, 1
    CALL PRINT_NIB
    POP AX
    AND AL, 0FH
    CALL PRINT_NIB
    RET
PRINT_HEX_BYTE ENDP

    ; 子程序：将当前字符或转换后的数值送到屏幕。
PRINT_NIB PROC NEAR
    ADD AL, '0'
    CMP AL, '9'
    JBE PN_OUT
    ADD AL, 7
PN_OUT:
    MOV AH, 01H
    INT 10H
    RET
PRINT_NIB ENDP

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
