; P07SAFE  8251 串口回环 8 字节，发送和接收均有超时保护，STATUS 区分结果。

; 将需要在调试器中查看的变量设为公开符号。
PUBLIC STATUS, RECEIVED

CODE SEGMENT
ASSUME CS:CODE, DS:DGROUP, SS:DGROUP
DGROUP GROUP DATA_SEG, STACK_SEG

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
    MOV AX, DGROUP
    MOV DS, AX
    MOV STATUS, 0
    MOV RECEIVED, 0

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

    XOR AX, AX
    MOV ES, AX
    MOV SI, 3000H
    MOV DI, 4000H
    MOV CX, 8

; 等待串口可发送和可接收，完成一个字节的收发。
TRANSFER_BYTE:
    MOV DX, 0602H
    MOV BX, 0FFFFH

; 查询 TxRDY 位，发送端准备好后才写数据。
WAIT_TX:
    IN  AL, DX
    TEST AL, 01H
    JNZ READY_TO_SEND
    DEC BX
    JNZ WAIT_TX
    MOV STATUS, 1
    JMP FINISH
READY_TO_SEND:
    MOV AL, ES:[SI]
    MOV DX, 0600H
    OUT DX, AL

    MOV DX, 0602H
    MOV BX, 0FFFFH

; 查询 RxRDY 位，有数据可读后才读取串口。
WAIT_RX:
    IN  AL, DX
    TEST AL, 02H
    JNZ READY_TO_READ
    DEC BX
    JNZ WAIT_RX
    MOV STATUS, 2
    JMP FINISH
READY_TO_READ:
    MOV DX, 0600H
    IN  AL, DX
    MOV ES:[DI], AL
    INC SI
    INC DI
    INC RECEIVED
    LOOP TRANSFER_BYTE

FINISH:
    MOV AX, 4C00H
    INT 21H

CODE ENDS

; 数据段：保存运行状态、缓冲区和程序需要的查找表。
DATA_SEG SEGMENT WORD PUBLIC 'DATA'
STATUS   DB 0
RECEIVED DB 0
DATA_SEG ENDS

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
