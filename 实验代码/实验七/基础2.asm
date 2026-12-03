; E07B2  配置 8251 为 9600、8N1。每次等 TxRDY 后发送源字节，等 RxRDY 后读回。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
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
    ; 即使上一次停在同步模式，也先进入命令状态。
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
    MOV CX, 10

; 等待串口可发送和可接收，完成一个字节的收发。
TRANSFER_BYTE:
    MOV DX, 0602H

; 查询 TxRDY 位，发送端准备好后才写数据。
WAIT_TX:
    IN  AL, DX
    TEST AL, 01H
    JZ  WAIT_TX
    MOV AL, ES:[SI]
    MOV DX, 0600H
    OUT DX, AL

    MOV DX, 0602H

; 查询 RxRDY 位，有数据可读后才读取串口。
WAIT_RX:
    IN  AL, DX
    TEST AL, 02H
    JZ  WAIT_RX
    MOV DX, 0600H
    IN  AL, DX
    MOV ES:[DI], AL
    INC SI
    INC DI
    LOOP TRANSFER_BYTE

    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START
