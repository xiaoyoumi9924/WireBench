; B21_8251_LOOP_CHAR  8251 串口 9600bps 自发自收并屏幕回显。

CODE SEGMENT
ASSUME CS:CODE

; 大模块：启动与初始化。先配置本实验所需的硬件，再进入主程序。
START:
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
    MOV AL, 27H
    OUT DX, AL

    MOV CX, 8
SEND_LP:

; 查询 TxRDY 位，发送端准备好后才写数据。
WAIT_TX:
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 01H
    JZ  WAIT_TX
    MOV DX, 0600H
    MOV AL, 'A'
    OUT DX, AL

; 查询 RxRDY 位，有数据可读后才读取串口。
WAIT_RX:
    MOV DX, 0602H
    IN  AL, DX
    TEST AL, 02H
    JZ  WAIT_RX
    MOV DX, 0600H
    IN  AL, DX
    MOV DL, AL
    MOV AH, 02H
    INT 21H
    LOOP SEND_LP

    MOV AX, 4C00H
    INT 21H

CODE ENDS

DGROUP GROUP STACK_SEG

; 堆栈段：预留 256 字节，供子程序调用或中断保存现场。
STACK_SEG SEGMENT PARA STACK 'STACK'
    DB 100H DUP (?)
STACK_SEG ENDS

END START